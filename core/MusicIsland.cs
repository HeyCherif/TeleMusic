using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;
using System.Windows.Forms;

partial class MusicWindow {
    MusicIsland island;
    void ToggleIsland() {
        if (island != null && !island.IsDisposed) { island.Close(); return; }
        var w = new MusicIsland(Screen.FromControl(this), command => {
            if (command == "restore") { RestoreWindow(); return; }
            if (command.StartsWith("seek:")) { Post("media:" + command); return; }
            if (command == "toggle" || command == "prev" || command == "next") Post("media:" + command);
        });
        island = w;
        w.FormClosed += (s, e) => { if (island == w) island = null; Post("island:off"); };
        w.Show();
        Post("island:on");
    }
    void CloseIsland() { if (island != null && !island.IsDisposed) island.Close(); }
    void IslandState(string raw) {
        if (island == null || island.IsDisposed || raw.Length > 180000) return;
        try {
            var d = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(raw);
            string title = Convert.ToString(d["title"]), artist = Convert.ToString(d["artist"]);
            title = title.Substring(0, Math.Min(180, title.Length));
            artist = artist.Substring(0, Math.Min(180, artist.Length));
            island.UpdateState(title, artist, Convert.ToBoolean(d["playing"]), Convert.ToDouble(d["position"]), Convert.ToDouble(d["duration"]));
        } catch { }
    }
    void IslandArt(string raw) { if (island == null || island.IsDisposed || raw.Length > 100000) return; island.SetArtwork(raw); }
}

sealed class MusicIsland : Form {
    readonly Action<string> action;
    readonly Screen screen;
    readonly Timer motion = new Timer { Interval = 15 };
    readonly Timer guard = new Timer { Interval = 250 };
    readonly Timer hoverTimer = new Timer { Interval = 90 };
    readonly Timer leaveTimer = new Timer { Interval = 340 };
    readonly System.Diagnostics.Stopwatch clock = System.Diagnostics.Stopwatch.StartNew();

    readonly Font titleCompactFont = new Font("Segoe UI", 12.5f, FontStyle.Bold, GraphicsUnit.Pixel);
    readonly Font titleExpFont = new Font("Segoe UI", 14.5f, FontStyle.Bold, GraphicsUnit.Pixel);
    readonly Font artistFont = new Font("Segoe UI", 12f, FontStyle.Regular, GraphicsUnit.Pixel);
    readonly Font timeFont = new Font("Segoe UI", 10.5f, FontStyle.Regular, GraphicsUnit.Pixel);

    Image artwork;
    string title = "TeleMusic", artist = "Sound in Glass";
    bool expanded, playing, preview, hidden, notchMode = true, pointerInside;
    double position, duration, w = 180, h = 30, toW = 228, toH = 32, previewUntil, lastState;
    double velocityW, velocityH, lastFrame;
    float[] spectrum = new float[5], targetSpectrum = new float[5];
    bool dragging;
    int hover; // 0=none, 1=prev, 2=play, 3=next, 4=restore, 5=modeToggle, 6=scrub
    Color tint = Color.FromArgb(236, 142, 106);

    int S(double n) { return (int)Math.Round(n * DeviceDpi / 96.0); }
    int PadX { get { return S(18); } }
    int PadTop { get { return notchMode ? 0 : S(8); } }
    int PadBottom { get { return S(22); } }
    int Ear { get { return notchMode ? 11 : 0; } }

    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT rect);
    [DllImport("user32.dll", SetLastError = true)] static extern bool UpdateLayeredWindow(IntPtr hwnd, IntPtr hdcDst, ref POINT pptDst, ref SIZE psize, IntPtr hdcSrc, ref POINT pptSrc, int crKey, ref BLENDFUNCTION pblend, int dwFlags);
    [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr hWnd);
    [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr hWnd, IntPtr hDC);
    [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr hDC);
    [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr hdc);
    [DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr hDC, IntPtr hObject);
    [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr hObject);

    [StructLayout(LayoutKind.Sequential)] struct RECT { public int Left, Top, Right, Bottom; }
    [StructLayout(LayoutKind.Sequential)] struct POINT { public int X, Y; }
    [StructLayout(LayoutKind.Sequential)] struct SIZE { public int Width, Height; }
    [StructLayout(LayoutKind.Sequential, Pack = 1)] struct BLENDFUNCTION { public byte BlendOp, BlendFlags, SourceConstantAlpha, AlphaFormat; }

    protected override bool ShowWithoutActivation { get { return true; } }
    protected override CreateParams CreateParams {
        get {
            var p = base.CreateParams;
            p.ExStyle |= 0x00080000 | 0x08000000 | 0x00000080; // WS_EX_LAYERED | WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW
            return p;
        }
    }

    public MusicIsland(Screen monitor, Action<string> command) {
        screen = monitor;
        action = command;
        AutoScaleMode = AutoScaleMode.None;
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        TopMost = true;
        StartPosition = FormStartPosition.Manual;
        Text = "TeleMusic Dynamic Island";
        AccessibleName = Text;
        Cursor = Cursors.Hand;

        Shown += (s, e) => {
            Animate(228, 32);
            RenderLayered();
            motion.Start();
            guard.Start();
        };
        motion.Tick += (s, e) => Frame();
        guard.Tick += (s, e) => CheckFullscreen();
        hoverTimer.Tick += (s, e) => {
            hoverTimer.Stop();
            if (pointerInside && !expanded) SetExpanded(true);
        };
        leaveTimer.Tick += (s, e) => {
            leaveTimer.Stop();
            if (!pointerInside && !dragging && expanded && !Bounds.Contains(Cursor.Position)) SetExpanded(false);
        };
    }

    void SetExpanded(bool open) {
        if (expanded == open) return;
        expanded = open;
        preview = false;
        Animate(expanded ? 376 : 228, expanded ? 152 : 32);
    }

    void Animate(double width, double height) {
        toW = width;
        toH = height;
        if (!motion.Enabled) lastFrame = clock.Elapsed.TotalMilliseconds;
        motion.Start();
    }

    void Frame() {
        double now = clock.Elapsed.TotalMilliseconds;
        if (preview && now >= previewUntil) {
            preview = false;
            if (!expanded) Animate(228, 32);
        }
        double dt = Math.Min(.05, Math.Max(.001, (now - lastFrame) / 1000));
        lastFrame = now;
        int steps = (int)Math.Ceiling(dt / .004);
        double step = dt / steps;
        for (int i = 0; i < steps; i++) {
            velocityW += (520 * (toW - w) - 38 * velocityW) / .85 * step;
            velocityH += (520 * (toH - h) - 38 * velocityH) / .85 * step;
            w += velocityW * step;
            h += velocityH * step;
        }
        bool settled = Math.Abs(w - toW) < .1 && Math.Abs(h - toH) < .1 && Math.Abs(velocityW) < 1 && Math.Abs(velocityH) < 1;
        if (settled) { w = toW; h = toH; velocityW = velocityH = 0; }
        for (int i = 0; i < 5; i++) spectrum[i] += (targetSpectrum[i] - spectrum[i]) * .32f;
        if (Visible) RenderLayered();
        if (settled && !playing && !preview) motion.Stop();
    }

    void ToggleMode() {
        notchMode = !notchMode;
        if (!expanded) Animate(preview ? 290 : 228, 32);
        else RenderLayered();
    }

    PointF LogicalPoint(MouseEventArgs e) {
        float px = (float)(e.X * 96.0 / DeviceDpi);
        float py = (float)(e.Y * 96.0 / DeviceDpi);
        float ox = (float)(PadX * 96.0 / DeviceDpi) + Ear;
        float oy = (float)(PadTop * 96.0 / DeviceDpi);
        return new PointF(px - ox, py - oy);
    }

    protected override void OnMouseEnter(EventArgs e) {
        base.OnMouseEnter(e);
        pointerInside = true;
        leaveTimer.Stop();
        if (!expanded) {
            hoverTimer.Stop();
            hoverTimer.Start();
        }
    }

    protected override void OnMouseLeave(EventArgs e) {
        base.OnMouseLeave(e);
        pointerInside = false;
        hoverTimer.Stop();
        if (hover != 0) { hover = 0; if (Visible) RenderLayered(); }
        if (expanded && !dragging) {
            leaveTimer.Stop();
            leaveTimer.Start();
        }
    }

    protected override void OnMouseDown(MouseEventArgs e) {
        base.OnMouseDown(e);
        if (e.Button == MouseButtons.Right) { action("restore"); return; }
        if (e.Button != MouseButtons.Left) return;
        var pt = LogicalPoint(e);
        if (pt.X < 0 || pt.X > w || pt.Y < 0 || pt.Y > h) return;

        if (expanded && h > 130) {
            // Artwork click -> restore main window
            if (pt.X >= 14 && pt.X <= 74 && pt.Y >= 12 && pt.Y <= 72) {
                action("restore");
                return;
            }
            // Scrub bar (y around h - 54)
            if (Math.Abs(pt.Y - (h - 54)) < 12 && pt.X >= 18 && pt.X <= w - 18) {
                dragging = true;
                Capture = true;
                SeekAt(pt.X, false);
                return;
            }
            // Bottom row actions
            if (pt.Y > h - 42) {
                double delta = pt.X - w / 2;
                if (Math.Abs(delta) < 22) action("toggle");
                else if (delta >= -70 && delta <= -22) action("prev");
                else if (delta >= 22 && delta <= 70) action("next");
                else if (pt.X < 46) ToggleMode();
                else if (pt.X > w - 46) action("restore");
                return;
            }
        } else {
            SetExpanded(true);
        }
    }

    void SeekAt(double x, bool commit) {
        if (duration <= 0) return;
        position = Math.Max(0, Math.Min(1, (x - 20) / (w - 40))) * duration;
        lastState = clock.Elapsed.TotalMilliseconds;
        if (Visible) RenderLayered();
        if (commit) action("seek:" + position.ToString(System.Globalization.CultureInfo.InvariantCulture));
    }

    protected override void OnMouseMove(MouseEventArgs e) {
        base.OnMouseMove(e);
        var pt = LogicalPoint(e);
        if (dragging) SeekAt(pt.X, false);
        int next = 0;
        if (expanded && h > 130) {
            if (Math.Abs(pt.Y - (h - 54)) < 12 && pt.X >= 18 && pt.X <= w - 18) next = 6;
            else if (pt.Y > h - 42) {
                double delta = pt.X - w / 2;
                if (Math.Abs(delta) < 22) next = 2;
                else if (delta >= -70 && delta <= -22) next = 1;
                else if (delta >= 22 && delta <= 70) next = 3;
                else if (pt.X < 46) next = 5;
                else if (pt.X > w - 46) next = 4;
            }
        }
        if (next != hover) { hover = next; if (Visible) RenderLayered(); }
    }

    protected override void OnMouseUp(MouseEventArgs e) {
        base.OnMouseUp(e);
        if (dragging) {
            dragging = false;
            Capture = false;
            SeekAt(LogicalPoint(e).X, true);
            if (!pointerInside && !Bounds.Contains(Cursor.Position)) {
                leaveTimer.Stop();
                leaveTimer.Start();
            }
        }
    }

    public void SetSpectrum(string raw) {
        if (raw.Length > 32) return;
        var parts = raw.Split(',');
        if (parts.Length != 5) return;
        for (int i = 0; i < 5; i++) {
            int n;
            if (!Int32.TryParse(parts[i], out n)) return;
            targetSpectrum[i] = Math.Max(0, Math.Min(255, n)) / 255f;
        }
    }

    void CheckFullscreen() {
        var fg = GetForegroundWindow();
        if (fg == Handle || fg == IntPtr.Zero) return;
        RECT r;
        if (!GetWindowRect(fg, out r)) return;
        var b = screen.Bounds;
        bool full = r.Left <= b.Left + 2 && r.Top <= b.Top + 2 && r.Right >= b.Right - 2 && r.Bottom >= b.Bottom - 2;
        if (full && !hidden) { hidden = true; Hide(); }
        else if (!full && hidden) { hidden = false; Show(); RenderLayered(); motion.Start(); }
        if (expanded && !dragging && !Bounds.Contains(Cursor.Position)) {
            if (!leaveTimer.Enabled) leaveTimer.Start();
        }
    }

    public void UpdateState(string name, string by, bool active, double pos, double len) {
        string next = String.IsNullOrWhiteSpace(name) ? "TeleMusic" : name;
        string nextArtist = String.IsNullOrWhiteSpace(by) ? "Sound in Glass" : by;
        bool changed = next != title || artist != nextArtist;
        title = next;
        artist = nextArtist;
        playing = active;
        duration = Double.IsNaN(len) || Double.IsInfinity(len) ? 0 : Math.Max(0, len);
        if (!dragging) position = Double.IsNaN(pos) || Double.IsInfinity(pos) ? 0 : Math.Max(0, Math.Min(pos, duration));
        lastState = clock.Elapsed.TotalMilliseconds;
        if (changed && !expanded) {
            preview = true;
            previewUntil = lastState + 2600;
            Animate(290, 32);
        }
        motion.Start();
        if (Visible) RenderLayered();
    }

    public void SetArtwork(string data) {
        Image nextImage = null;
        try {
            if (!String.IsNullOrEmpty(data)) {
                if (!data.StartsWith("data:image/jpeg;base64,", StringComparison.Ordinal)) return;
                var bytes = Convert.FromBase64String(data.Substring(23));
                using (var ms = new MemoryStream(bytes))
                using (var img = Image.FromStream(ms, true, true)) {
                    if (img.Width > 128 || img.Height > 128 || img.Width < 1 || img.Height < 1) return;
                    nextImage = new Bitmap(img);
                }
            }
        } catch { return; }
        var old = artwork;
        artwork = nextImage;
        if (old != null) old.Dispose();
        if (artwork != null) {
            using (var sample = new Bitmap(artwork, 12, 12)) {
                double rr = 0, gg = 0, bb = 0, total = 0;
                for (int y = 0; y < 12; y++)
                    for (int x = 0; x < 12; x++) {
                        var c = sample.GetPixel(x, y);
                        double weight = .14 + c.GetSaturation() * c.GetBrightness();
                        rr += c.R * weight; gg += c.G * weight; bb += c.B * weight; total += weight;
                    }
                tint = Color.FromArgb(
                    Math.Min(255, (int)(rr / total * .72 + 78)),
                    Math.Min(255, (int)(gg / total * .72 + 78)),
                    Math.Min(255, (int)(bb / total * .72 + 78)));
            }
        }
        if (Visible) RenderLayered();
    }

    static Color Ink(int alpha, int value) {
        return Color.FromArgb(Math.Max(0, Math.Min(255, alpha)), value, value, value);
    }

    static GraphicsPath BuildNotchPath(float x, float y, float width, float height, float bottomRadius, float ear) {
        var p = new GraphicsPath();
        float r = Math.Max(4f, Math.Min(Math.Min(width / 2f - 1f, height - 2f), bottomRadius));
        if (ear > 1f) {
            p.AddArc(x - ear * 2f, y, ear * 2f, ear * 2f, 270, 90);
            p.AddLine(x, y + ear, x, y + height - r);
            p.AddArc(x, y + height - r * 2f, r * 2f, r * 2f, 180, -90);
            p.AddLine(x + r, y + height, x + width - r, y + height);
            p.AddArc(x + width - r * 2f, y + height - r * 2f, r * 2f, r * 2f, 90, -90);
            p.AddLine(x + width, y + height - r, x + width, y + ear);
            p.AddArc(x + width, y, ear * 2f, ear * 2f, 180, 90);
            p.CloseFigure();
        } else {
            float d = Math.Min(Math.Min(width, height), r * 2f);
            p.AddArc(x, y, d, d, 180, 90);
            p.AddArc(x + width - d, y, d, d, 270, 90);
            p.AddArc(x + width - d, y + height - d, d, d, 0, 90);
            p.AddArc(x, y + height - d, d, d, 90, 90);
            p.CloseFigure();
        }
        return p;
    }

    static GraphicsPath RoundedRect(RectangleF r, float radius) {
        float d = Math.Max(2f, Math.Min(Math.Min(r.Width, r.Height), radius * 2f));
        var p = new GraphicsPath();
        p.AddArc(r.X, r.Y, d, d, 180, 90);
        p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
        p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
        p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
        p.CloseFigure();
        return p;
    }

    void TextAt(Graphics g, string value, Font font, RectangleF rect, Color color) {
        using (var brush = new SolidBrush(color))
        using (var fmt = new StringFormat { Trimming = StringTrimming.EllipsisCharacter, FormatFlags = StringFormatFlags.NoWrap, LineAlignment = StringAlignment.Center })
            g.DrawString(value, font, brush, rect, fmt);
    }

    void RenderLayered() {
        if (IsDisposed || !IsHandleCreated) return;
        float dpiScale = DeviceDpi / 96f;
        float padX = (float)(PadX / dpiScale) + Ear;
        float padTop = (float)(PadTop / dpiScale);
        float width = (float)w, height = (float)h;
        int bmpW = Math.Max(16, (int)Math.Ceiling((width + padX * 2f) * dpiScale));
        int bmpH = Math.Max(16, (int)Math.Ceiling((height + padTop + PadBottom / dpiScale) * dpiScale));

        var bounds = screen.Bounds;
        int winX = bounds.Left + (bounds.Width - bmpW) / 2;
        int winY = notchMode ? bounds.Top : screen.WorkingArea.Top + S(8) - PadTop;

        using (var bmp = new Bitmap(bmpW, bmpH, PixelFormat.Format32bppPArgb))
        using (var g = Graphics.FromImage(bmp)) {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
            g.Clear(Color.Transparent);
            g.ScaleTransform(dpiScale, dpiScale);
            g.TranslateTransform(padX, padTop);

            float amount = Math.Max(0f, Math.Min(1f, (height - 32f) / 120f));
            float radius = notchMode ? (14f + amount * 10f) : Math.Min(height / 2f, 24f);

            // Soft outer drop shadow (only visible when expanded or in island mode)
            if (!notchMode || amount > 0.04f) {
                float shadowScale = notchMode ? amount : 1f;
                for (int s = 4; s >= 1; s--) {
                    float spread = s * 2.5f;
                    int alpha = (int)((16 + amount * 16) * shadowScale * (5 - s) / 4f);
                    using (var sp = BuildNotchPath(-spread * 0.4f, notchMode ? 0f : spread * 0.5f, width + spread * 0.8f, height + spread * 0.65f, radius + spread * 0.35f, Ear))
                    using (var sb = new SolidBrush(Color.FromArgb(alpha, 0, 0, 0)))
                        g.FillPath(sb, sp);
                }
            }

            // Pure obsidian Notch / Island body (zero bleed-through)
            using (var path = BuildNotchPath(0, 0, width, height, radius, Ear)) {
                using (var fill = new LinearGradientBrush(
                    new RectangleF(0, 0, width, height),
                    Color.FromArgb(254, 4, 5, 8),
                    Color.FromArgb(252, 12, 14, 20),
                    90f))
                    g.FillPath(fill, path);

                var state = g.Save();
                g.SetClip(path);

                // Subtle colored ambient bloom behind artwork when expanded
                if (amount > 0.05f) {
                    using (var glowPath = new GraphicsPath()) {
                        glowPath.AddEllipse(-20f, -15f, width * 0.72f, height * 0.95f);
                        using (var glow = new PathGradientBrush(glowPath)) {
                            glow.CenterColor = Color.FromArgb((int)(42 * amount), tint);
                            glow.SurroundColors = new[] { Color.FromArgb(0, tint) };
                            g.FillPath(glow, glowPath);
                        }
                    }
                }

                g.Restore(state);

                // Hairline inner rim: fades from 0 at top bezel to subtle glass sheen at bottom
                if (notchMode) {
                    using (var rimBrush = new LinearGradientBrush(
                        new RectangleF(0, 0, width, height),
                        Color.FromArgb(0, 255, 255, 255),
                        Color.FromArgb((int)(34 + amount * 24), 255, 255, 255),
                        90f))
                    using (var edge = new Pen(rimBrush, 1f))
                        g.DrawPath(edge, path);
                } else {
                    using (var edge = new Pen(Color.FromArgb((int)(48 + amount * 24), 255, 255, 255), 1f))
                        g.DrawPath(edge, path);
                }
            }

            // Artwork
            float artSize = 20f + amount * 34f;
            float artX = 12f + amount * 6f;
            float artY = (notchMode ? 6f : 6f) + amount * 9f;
            var artRect = new RectangleF(artX, artY, artSize, artSize);
            using (var artPath = RoundedRect(artRect, 6f + amount * 7f)) {
                if (artwork != null) {
                    var state = g.Save();
                    g.SetClip(artPath);
                    g.DrawImage(artwork, artRect);
                    g.Restore(state);
                } else {
                    using (var b = new SolidBrush(Color.FromArgb(90, tint))) g.FillPath(b, artPath);
                }
                using (var rim = new Pen(Color.FromArgb(55, 255, 255, 255), .75f)) g.DrawPath(rim, artPath);
            }

            // Title & Artist
            float tx = artRect.Right + (expanded ? 12f : 9f);
            float textW = Math.Max(1f, width - tx - (expanded ? 54f : 42f));
            if (amount > .28f) {
                float ty = 17f;
                TextAt(g, title, titleExpFont, new RectangleF(tx, ty, textW, 21f), Color.White);
                TextAt(g, artist, artistFont, new RectangleF(tx, ty + 21f, textW, 17f), Color.FromArgb(168, 174, 188));
            } else {
                TextAt(g, title, titleCompactFont, new RectangleF(tx, (height - 17f) / 2f, textW, 17f), Color.FromArgb(242, 244, 248));
            }

            // 5-bar Live Colored Visualizer
            using (var pen = new Pen(tint, 2.3f)) {
                pen.StartCap = pen.EndCap = LineCap.Round;
                float specX = width - (expanded ? 42f : 34f);
                float specY = expanded ? 34f : height / 2f;
                for (int i = 0; i < 5; i++) {
                    float bar = playing ? 3.5f + 12f * spectrum[i] : 3.5f;
                    g.DrawLine(pen, specX + i * 5f, specY - bar / 2f, specX + i * 5f, specY + bar / 2f);
                }
            }

            double elapsed = playing ? Math.Max(0, clock.Elapsed.TotalMilliseconds - lastState) / 1000 : 0;
            double current = Math.Min(duration, position + elapsed);
            double progress = duration > 0 ? current / duration : 0;

            // Expanded sleek progress bar & transport controls
            if (amount > .12f) {
                int a = (int)(255 * Math.Min(1f, (amount - .1f) * 1.15f));

                // Sleek glowing progress capsule
                float py = height - 54f, left = 20f, right = width - 20f, trackW = right - left;
                float barH = hover == 6 || dragging ? 5f : 3.5f;
                using (var bgBrush = new SolidBrush(Ink((int)(a * .18f), 255)))
                using (var bgPath = RoundedRect(new RectangleF(left, py - barH / 2f, trackW, barH), barH / 2f))
                    g.FillPath(bgBrush, bgPath);

                float fillW = Math.Max(barH, trackW * (float)progress);
                using (var fgBrush = new SolidBrush(Color.FromArgb(a, tint)))
                using (var fgPath = RoundedRect(new RectangleF(left, py - barH / 2f, fillW, barH), barH / 2f))
                    g.FillPath(fgBrush, fgPath);

                if (hover == 6 || dragging) {
                    float kx = left + trackW * (float)progress;
                    using (var kb = new SolidBrush(Color.FromArgb(a, Color.White)))
                        g.FillEllipse(kb, kx - 5f, py - 5f, 10f, 10f);
                }

                TextAt(g, FormatTime(current), timeFont, new RectangleF(left, py + 8f, 52f, 14f), Ink((int)(a * .62f), 255));
                using (var brush = new SolidBrush(Ink((int)(a * .62f), 255)))
                using (var fmt = new StringFormat { Alignment = StringAlignment.Far, LineAlignment = StringAlignment.Center })
                    g.DrawString("-" + FormatTime(Math.Max(0, duration - current)), timeFont, brush, new RectangleF(right - 52f, py + 8f, 52f, 14f), fmt);

                // Bottom row: Notch/Island toggle (left) | Prev Play Next (center) | Open App (right)
                float cy = height - 22f, cx = width / 2f;

                // Mode toggle (left)
                if (hover == 5) {
                    using (var hb = new SolidBrush(Ink((int)(a * .14f), 255))) g.FillEllipse(hb, 17f, cy - 13f, 26f, 26f);
                }
                using (var mp = new Pen(Ink((int)(a * .65f), 255), 1.3f)) {
                    if (notchMode) {
                        g.DrawLine(mp, 24f, cy - 3f, 36f, cy - 3f);
                        g.DrawRectangle(mp, 25f, cy, 10f, 5f);
                    } else {
                        g.DrawRectangle(mp, 24f, cy - 3f, 12f, 6f);
                    }
                }

                // Transport buttons (center)
                if (hover == 1 || hover == 3) {
                    using (var hb = new SolidBrush(Ink((int)(a * .14f), 255)))
                        g.FillEllipse(hb, cx + (hover == 1 ? -46f : 46f) - 16f, cy - 16f, 32f, 32f);
                }
                if (hover == 2) {
                    using (var hb = new SolidBrush(Ink((int)(a * .18f), 255)))
                        g.FillEllipse(hb, cx - 18f, cy - 18f, 36f, 36f);
                }
                DrawIcon(g, cx - 46f, cy, "prev", a);
                DrawIcon(g, cx, cy, playing ? "pause" : "play", a);
                DrawIcon(g, cx + 46f, cy, "next", a);

                // Restore main window (right)
                if (hover == 4) {
                    using (var hb = new SolidBrush(Ink((int)(a * .14f), 255))) g.FillEllipse(hb, width - 43f, cy - 13f, 26f, 26f);
                }
                using (var p = new Pen(Ink((int)(a * .68f), 255), 1.5f)) {
                    p.StartCap = p.EndCap = LineCap.Round;
                    g.DrawLine(p, width - 34f, cy + 4f, width - 26f, cy - 4f);
                    g.DrawLine(p, width - 31f, cy - 4f, width - 26f, cy - 4f);
                    g.DrawLine(p, width - 26f, cy - 4f, width - 26f, cy + 1f);
                }
            }

            // Atomic Win32 per-pixel alpha update
            IntPtr screenDc = GetDC(IntPtr.Zero);
            IntPtr memDc = CreateCompatibleDC(screenDc);
            IntPtr hBitmap = bmp.GetHbitmap(Color.FromArgb(0));
            IntPtr oldBitmap = SelectObject(memDc, hBitmap);
            try {
                var size = new SIZE { Width = bmpW, Height = bmpH };
                var srcPt = new POINT { X = 0, Y = 0 };
                var dstPt = new POINT { X = winX, Y = winY };
                var blend = new BLENDFUNCTION { BlendOp = 0, BlendFlags = 0, SourceConstantAlpha = 255, AlphaFormat = 1 };
                UpdateLayeredWindow(Handle, screenDc, ref dstPt, ref size, memDc, ref srcPt, 0, ref blend, 2);
            } finally {
                SelectObject(memDc, oldBitmap);
                DeleteObject(hBitmap);
                DeleteDC(memDc);
                ReleaseDC(IntPtr.Zero, screenDc);
            }
        }
    }

    static string FormatTime(double seconds) {
        var t = TimeSpan.FromSeconds(Math.Min(359999, Math.Max(0, seconds)));
        return t.TotalHours >= 1 ? ((int)t.TotalHours) + ":" + t.Minutes.ToString("00") + ":" + t.Seconds.ToString("00") : t.Minutes + ":" + t.Seconds.ToString("00");
    }

    static void DrawIcon(Graphics g, float x, float y, string type, int alpha) {
        float size = type == "play" || type == "pause" ? 8.5f : 6.5f;
        using (var b = new SolidBrush(Ink(alpha, 250))) {
            if (type == "pause") {
                using (var l = RoundedRect(new RectangleF(x - 5.5f, y - 7.5f, 4f, 15f), 2f)) g.FillPath(b, l);
                using (var r = RoundedRect(new RectangleF(x + 1.5f, y - 7.5f, 4f, 15f), 2f)) g.FillPath(b, r);
                return;
            }
            int d = type == "prev" ? -1 : 1;
            float offset = type == "play" ? 1.5f : 0f;
            g.FillPolygon(b, new PointF[] {
                new PointF(x - size * d + offset, y - size),
                new PointF(x - size * d + offset, y + size),
                new PointF(x + (size + 2f) * d + offset, y)
            });
            if (type != "play") g.FillRectangle(b, x + 8f * d - 1f, y - 6.5f, 2f, 13f);
        }
    }

    protected override void Dispose(bool disposing) {
        if (disposing) {
            motion.Dispose();
            guard.Dispose();
            hoverTimer.Dispose();
            leaveTimer.Dispose();
            if (artwork != null) artwork.Dispose();
            titleCompactFont.Dispose();
            titleExpFont.Dispose();
            artistFont.Dispose();
            timeFont.Dispose();
        }
        base.Dispose(disposing);
    }
}

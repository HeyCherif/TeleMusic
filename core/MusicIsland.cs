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
            if (d.ContainsKey("waveform")) island.SetWaveform(d["waveform"] as System.Collections.IEnumerable);
            island.UpdateState(title, artist, Convert.ToBoolean(d["playing"]), Convert.ToDouble(d["position"]), Convert.ToDouble(d["duration"]));
        } catch { }
    }
    void IslandArt(string raw) { if (island == null || island.IsDisposed || raw.Length > 100000) return; island.SetArtwork(raw); }
}

sealed class MusicIsland : Form {
    readonly Action<string> action;
    readonly Screen screen;
    readonly Timer motion = new Timer { Interval = 16 }, guard = new Timer { Interval = 320 };
    readonly System.Diagnostics.Stopwatch clock = System.Diagnostics.Stopwatch.StartNew();
    readonly Font titleFont = new Font("Segoe UI", 13.5f, FontStyle.Bold, GraphicsUnit.Pixel);
    readonly Font titleExpFont = new Font("Segoe UI", 15f, FontStyle.Bold, GraphicsUnit.Pixel);
    readonly Font artistFont = new Font("Segoe UI", 11.5f, FontStyle.Regular, GraphicsUnit.Pixel);
    readonly Font timeFont = new Font("Segoe UI", 10.5f, FontStyle.Regular, GraphicsUnit.Pixel);

    Image artwork;
    string title = "TeleMusic", artist = "Sound in Glass";
    bool expanded, playing, preview, hidden, notchMode = true;
    double position, duration, w = 140, h = 32, toW = 264, toH = 36, previewUntil, lastState;
    double velocityW, velocityH, lastFrame;
    float[] spectrum = new float[5], targetSpectrum = new float[5], waveform = new float[0];
    bool dragging;
    int hover; // 0=none, 1=prev, 2=play, 3=next, 4=restore, 5=modeToggle
    Color tint = Color.FromArgb(236, 142, 106);

    int S(double n) { return (int)Math.Round(n * DeviceDpi / 96.0); }
    int PadX { get { return S(18); } }
    int PadTop { get { return notchMode ? 0 : S(10); } }
    int PadBottom { get { return S(20); } }
    int Ear { get { return notchMode ? 12 : 0; } }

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
            Animate(264, 36);
            RenderLayered();
            motion.Start();
            guard.Start();
        };
        motion.Tick += (s, e) => Frame();
        guard.Tick += (s, e) => CheckFullscreen();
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
            if (!expanded) Animate(264, 36);
        }
        double dt = Math.Min(.05, Math.Max(.001, (now - lastFrame) / 1000));
        lastFrame = now;
        int steps = (int)Math.Ceiling(dt / .004);
        double step = dt / steps;
        for (int i = 0; i < steps; i++) {
            velocityW += (460 * (toW - w) - 34 * velocityW) / .86 * step;
            velocityH += (460 * (toH - h) - 34 * velocityH) / .86 * step;
            w += velocityW * step;
            h += velocityH * step;
        }
        bool settled = Math.Abs(w - toW) < .1 && Math.Abs(h - toH) < .1 && Math.Abs(velocityW) < 1 && Math.Abs(velocityH) < 1;
        if (settled) { w = toW; h = toH; velocityW = velocityH = 0; }
        for (int i = 0; i < 5; i++) spectrum[i] += (targetSpectrum[i] - spectrum[i]) * .30f;
        if (Visible) RenderLayered();
        if (settled && !playing && !preview) motion.Stop();
    }

    void Toggle() {
        expanded = !expanded;
        preview = false;
        Animate(expanded ? 396 : 264, expanded ? 196 : 36);
    }

    void ToggleMode() {
        notchMode = !notchMode;
        if (!expanded) Animate(preview ? 304 : 264, 36);
        else RenderLayered();
    }

    PointF LogicalPoint(MouseEventArgs e) {
        float px = (float)(e.X * 96.0 / DeviceDpi);
        float py = (float)(e.Y * 96.0 / DeviceDpi);
        float ox = (float)(PadX * 96.0 / DeviceDpi) + Ear;
        float oy = (float)(PadTop * 96.0 / DeviceDpi);
        return new PointF(px - ox, py - oy);
    }

    protected override void OnMouseDown(MouseEventArgs e) {
        base.OnMouseDown(e);
        if (e.Button == MouseButtons.Right) { action("restore"); return; }
        if (e.Button != MouseButtons.Left) return;
        var pt = LogicalPoint(e);
        if (pt.X < 0 || pt.X > w || pt.Y < 0 || pt.Y > h) return;
        if (expanded && h > 170) {
            if (Math.Abs(pt.Y - (h - 90)) < 15 && pt.X >= 18 && pt.X <= w - 18) {
                dragging = true;
                Capture = true;
                SeekAt(pt.X, false);
                return;
            }
            if (pt.Y >= 14 && pt.Y <= 44 && pt.X >= w - 42 && pt.X <= w - 12) {
                ToggleMode();
                return;
            }
            if (pt.Y > 134) {
                double delta = pt.X - w / 2;
                if (Math.Abs(delta) < 26) action("toggle");
                else if (delta >= -86 && delta <= -26) action("prev");
                else if (delta >= 26 && delta <= 86) action("next");
                else if (pt.X > w - 48) action("restore");
                else Toggle();
                return;
            }
        }
        Toggle();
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
        if (expanded && h > 170) {
            if (pt.Y >= 14 && pt.Y <= 44 && pt.X >= w - 42 && pt.X <= w - 12) next = 5;
            else if (pt.Y > 134) {
                if (Math.Abs(pt.X - w / 2) < 26) next = 2;
                else if (pt.X > w / 2 - 86 && pt.X < w / 2 - 26) next = 1;
                else if (pt.X > w / 2 + 26 && pt.X < w / 2 + 86) next = 3;
                else if (pt.X > w - 48) next = 4;
            }
        }
        if (next != hover) { hover = next; if (Visible) RenderLayered(); }
    }

    protected override void OnMouseLeave(EventArgs e) {
        base.OnMouseLeave(e);
        if (hover != 0) { hover = 0; if (Visible) RenderLayered(); }
    }

    protected override void OnMouseUp(MouseEventArgs e) {
        base.OnMouseUp(e);
        if (dragging) {
            dragging = false;
            Capture = false;
            SeekAt(LogicalPoint(e).X, true);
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

    public void SetWaveform(System.Collections.IEnumerable data) {
        if (data == null) return;
        var list = new List<float>();
        foreach (var item in data) {
            if (list.Count >= 96) break;
            double v = Convert.ToDouble(item);
            if (Double.IsNaN(v) || Double.IsInfinity(v)) v = 0;
            list.Add((float)Math.Max(0, Math.Min(1, v)));
        }
        waveform = list.ToArray();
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
        if (expanded && !Bounds.Contains(Cursor.Position) && (MouseButtons & MouseButtons.Left) != 0) {
            expanded = false;
            Animate(264, 36);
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
            previewUntil = lastState + 2800;
            Animate(304, 36);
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
                        double weight = .12 + c.GetSaturation() * c.GetBrightness();
                        rr += c.R * weight; gg += c.G * weight; bb += c.B * weight; total += weight;
                    }
                tint = Color.FromArgb(
                    Math.Min(255, (int)(rr / total * .68 + 82)),
                    Math.Min(255, (int)(gg / total * .68 + 82)),
                    Math.Min(255, (int)(bb / total * .68 + 82)));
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
        int winY = notchMode ? bounds.Top : screen.WorkingArea.Top + S(6) - PadTop;

        using (var bmp = new Bitmap(bmpW, bmpH, PixelFormat.Format32bppPArgb))
        using (var g = Graphics.FromImage(bmp)) {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
            g.Clear(Color.Transparent);
            g.ScaleTransform(dpiScale, dpiScale);
            g.TranslateTransform(padX, padTop);

            float amount = Math.Max(0f, Math.Min(1f, (height - 36f) / 160f));
            float radius = notchMode ? (16f + amount * 12f) : Math.Min(height / 2f, 28f);

            // Soft multi-layered drop shadow
            for (int s = 4; s >= 1; s--) {
                float spread = s * 2.4f;
                int alpha = (int)((18 + amount * 14) * (5 - s) / 4f);
                using (var sp = BuildNotchPath(-spread * 0.45f, notchMode ? 0f : spread * 0.55f, width + spread * 0.9f, height + spread * 0.7f, radius + spread * 0.4f, Ear))
                using (var sb = new SolidBrush(Color.FromArgb(alpha, 0, 0, 0)))
                    g.FillPath(sb, sp);
            }

            // Main sculpted Liquid Glass body
            using (var path = BuildNotchPath(0, 0, width, height, radius, Ear)) {
                using (var fill = new LinearGradientBrush(
                    new RectangleF(0, 0, width, height),
                    Color.FromArgb(242, 22, 24, 32),
                    Color.FromArgb(246, 10, 11, 16),
                    90f))
                    g.FillPath(fill, path);

                var state = g.Save();
                g.SetClip(path);

                // Adaptive cover aura
                using (var glowPath = new GraphicsPath()) {
                    glowPath.AddEllipse(-width * 0.15f, -height * 0.45f, width * 1.3f, height * 1.35f);
                    using (var glow = new PathGradientBrush(glowPath)) {
                        glow.CenterColor = Color.FromArgb((int)(46 + amount * 34), tint);
                        glow.SurroundColors = new[] { Color.FromArgb(0, tint) };
                        g.FillPath(glow, glowPath);
                    }
                }

                // Specular top glass sheen (island mode) or inner edge highlight
                if (!notchMode) {
                    using (var sheen = new LinearGradientBrush(new RectangleF(0, 0, width, height * 0.45f), Color.FromArgb(34, 255, 255, 255), Color.FromArgb(0, 255, 255, 255), 90f))
                        g.FillRectangle(sheen, 0, 0, width, height * 0.45f);
                }

                g.Restore(state);

                // Crisp specular border
                using (var edge = new Pen(Color.FromArgb((int)(52 + amount * 28), 255, 255, 255), 1f))
                    g.DrawPath(edge, path);
            }

            // Artwork
            float artSize = 22f + amount * 34f;
            float artX = 11f + amount * 7f;
            float artY = (notchMode ? 6f : 7f) + amount * 10f;
            var artRect = new RectangleF(artX, artY, artSize, artSize);
            using (var artPath = RoundedRect(artRect, 7f + amount * 7f)) {
                if (artwork != null) {
                    var state = g.Save();
                    g.SetClip(artPath);
                    g.DrawImage(artwork, artRect);
                    g.Restore(state);
                } else {
                    using (var b = new SolidBrush(Color.FromArgb(80, tint))) g.FillPath(b, artPath);
                }
                using (var rim = new Pen(Color.FromArgb(65, 255, 255, 255), .8f)) g.DrawPath(rim, artPath);
            }

            // Title & Artist
            float tx = artRect.Right + 10f;
            float ty = (notchMode ? 4f : 4f) + amount * 14f;
            float textW = Math.Max(1f, width - tx - (expanded ? 74f : 46f));
            if (amount > .25f) {
                TextAt(g, title, titleExpFont, new RectangleF(tx, ty, textW, 22f), Color.White);
                TextAt(g, artist, artistFont, new RectangleF(tx, ty + 21f, textW, 16f), Color.FromArgb(185, 192, 206));
            } else {
                TextAt(g, title, titleFont, new RectangleF(tx, (height - 18f) / 2f - 0.5f, textW, 18f), Color.White);
            }

            // 5-bar Live Spectrum
            using (var pen = new Pen(tint, 2.4f)) {
                pen.StartCap = pen.EndCap = LineCap.Round;
                float specX = width - (expanded ? 68f : 35f);
                float specY = expanded ? 34f : height / 2f;
                for (int i = 0; i < 5; i++) {
                    float bar = playing ? 3.5f + 12f * spectrum[i] : 3.5f;
                    g.DrawLine(pen, specX + i * 5f, specY - bar / 2f, specX + i * 5f, specY + bar / 2f);
                }
            }

            double elapsed = playing ? Math.Max(0, clock.Elapsed.TotalMilliseconds - lastState) / 1000 : 0;
            double current = Math.Min(duration, position + elapsed);
            double progress = duration > 0 ? current / duration : 0;

            // Compact bottom progress hairline
            if (amount < .85f && duration > 0) {
                int a = (int)(220 * (1f - amount));
                using (var p = new Pen(Color.FromArgb(a, tint), 1.8f)) {
                    p.StartCap = p.EndCap = LineCap.Round;
                    float lineY = height - 2.2f;
                    float padLine = 16f;
                    g.DrawLine(p, padLine, lineY, padLine + (width - padLine * 2f) * (float)progress, lineY);
                }
            }

            // Expanded Live Activity Card controls
            if (amount > .08f) {
                int a = (int)(255 * Math.Min(1f, amount * 1.25f));

                // Notch / Island mode toggle pill button (top right)
                var modeRect = new RectangleF(width - 38f, 20f, 22f, 22f);
                using (var mp = RoundedRect(modeRect, 11f))
                using (var mb = new SolidBrush(Ink(hover == 5 ? (int)(a * .22f) : (int)(a * .1f), 255))) {
                    g.FillPath(mb, mp);
                    using (var pen = new Pen(Ink((int)(a * .75f), 255), 1.3f)) {
                        if (notchMode) {
                            g.DrawLine(pen, modeRect.X + 6, modeRect.Y + 8, modeRect.Right - 6, modeRect.Y + 8);
                            g.DrawRectangle(pen, modeRect.X + 7, modeRect.Y + 11, 8, 4);
                        } else {
                            g.DrawRectangle(pen, modeRect.X + 6, modeRect.Y + 8, 10, 6);
                        }
                    }
                }

                // Waveform scrub bar
                float wy = height - 90f, left = 20f, right = width - 20f;
                if (waveform.Length > 0) {
                    float gap = (right - left) / waveform.Length;
                    float penW = Math.Max(1.2f, gap * .58f);
                    using (var activePen = new Pen(Color.FromArgb(a, tint), penW))
                    using (var idlePen = new Pen(Ink(a, 68), penW)) {
                        activePen.StartCap = activePen.EndCap = LineCap.Round;
                        idlePen.StartCap = idlePen.EndCap = LineCap.Round;
                        for (int i = 0; i < waveform.Length; i++) {
                            float x = left + (i + .5f) * gap;
                            float bar = 3f + waveform[i] * 21f;
                            g.DrawLine(i / (float)waveform.Length <= progress ? activePen : idlePen, x, wy - bar / 2f, x, wy + bar / 2f);
                        }
                    }
                } else {
                    using (var bg = new Pen(Ink(a, 62), 3f)) { bg.StartCap = bg.EndCap = LineCap.Round; g.DrawLine(bg, left, wy, right, wy); }
                    using (var fg = new Pen(Color.FromArgb(a, tint), 3f)) { fg.StartCap = fg.EndCap = LineCap.Round; g.DrawLine(fg, left, wy, left + (right - left) * (float)progress, wy); }
                }

                TextAt(g, FormatTime(current), timeFont, new RectangleF(left - 2f, wy + 13f, 60f, 15f), Ink(a, 175));
                using (var brush = new SolidBrush(Ink(a, 175)))
                using (var fmt = new StringFormat { Alignment = StringAlignment.Far, LineAlignment = StringAlignment.Center })
                    g.DrawString("-" + FormatTime(Math.Max(0, duration - current)), timeFont, brush, new RectangleF(right - 60f, wy + 13f, 60f, 15f), fmt);

                // Transport buttons
                float cy = height - 34f, cx = width / 2f;
                if (hover == 1 || hover == 3) {
                    using (var hb = new SolidBrush(Ink(a, 42)))
                        g.FillEllipse(hb, cx + (hover == 1 ? -60f : 60f) - 19f, cy - 19f, 38f, 38f);
                }
                using (var pb = new SolidBrush(Ink(a, hover == 2 ? 220 : 248)))
                    g.FillEllipse(pb, cx - 22f, cy - 22f, 44f, 44f);
                DrawIcon(g, cx - 60f, cy, "prev", a);
                DrawIcon(g, cx, cy, playing ? "pause" : "play", a);
                DrawIcon(g, cx + 60f, cy, "next", a);

                // Restore main window icon (bottom right)
                if (hover == 4) {
                    using (var hb = new SolidBrush(Ink(a, 38))) g.FillEllipse(hb, width - 41f, cy - 15f, 30f, 30f);
                }
                using (var p = new Pen(Ink(a, 175), 1.6f)) {
                    p.StartCap = p.EndCap = LineCap.Round;
                    g.DrawLine(p, width - 31f, cy + 5f, width - 22f, cy - 4f);
                    g.DrawLine(p, width - 28f, cy - 4f, width - 22f, cy - 4f);
                    g.DrawLine(p, width - 22f, cy - 4f, width - 22f, cy + 2f);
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
        float size = type == "play" || type == "pause" ? 10f : 7.5f;
        using (var b = new SolidBrush(Ink(alpha, type == "play" || type == "pause" ? 18 : 245))) {
            if (type == "pause") {
                using (var l = RoundedRect(new RectangleF(x - 7f, y - 9f, 5f, 18f), 2.5f)) g.FillPath(b, l);
                using (var r = RoundedRect(new RectangleF(x + 2f, y - 9f, 5f, 18f), 2.5f)) g.FillPath(b, r);
                return;
            }
            int d = type == "prev" ? -1 : 1;
            float offset = type == "play" ? 1.5f : 0f;
            g.FillPolygon(b, new PointF[] {
                new PointF(x - size * d + offset, y - size),
                new PointF(x - size * d + offset, y + size),
                new PointF(x + (size + 2f) * d + offset, y)
            });
            if (type != "play") g.FillRectangle(b, x + 9.5f * d - 1f, y - 7.5f, 2.3f, 15f);
        }
    }

    protected override void Dispose(bool disposing) {
        if (disposing) {
            motion.Dispose();
            guard.Dispose();
            if (artwork != null) artwork.Dispose();
            titleFont.Dispose();
            titleExpFont.Dispose();
            artistFont.Dispose();
            timeFont.Dispose();
        }
        base.Dispose(disposing);
    }
}

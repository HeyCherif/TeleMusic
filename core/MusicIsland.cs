using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Globalization;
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
            if (command == "immersive") { RestoreWindow(); Post("media:immersive"); return; }
            if (command == "queue") { RestoreWindow(); Post("media:queue"); return; }
            if (command == "favorite") { Post("media:favorite"); return; }
            if (command.StartsWith("volume:")) { Post("media:" + command); return; }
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
        if (island == null || island.IsDisposed || raw.Length > 240000) return;
        try {
            var d = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(raw);
            string title = d.ContainsKey("title") ? Convert.ToString(d["title"]) : "";
            string artist = d.ContainsKey("artist") ? Convert.ToString(d["artist"]) : "";
            string album = d.ContainsKey("album") ? Convert.ToString(d["album"]) : "";
            string lyric = d.ContainsKey("lyric") ? Convert.ToString(d["lyric"]) : "";
            bool fav = d.ContainsKey("favorite") && Convert.ToBoolean(d["favorite"]);
            int vol = d.ContainsKey("volume") ? Convert.ToInt32(d["volume"]) : 78;
            string pHex = d.ContainsKey("primaryHex") ? Convert.ToString(d["primaryHex"]) : "";
            string cHex = d.ContainsKey("coolHex") ? Convert.ToString(d["coolHex"]) : "";
            title = title.Substring(0, Math.Min(180, title.Length));
            artist = artist.Substring(0, Math.Min(180, artist.Length));
            album = album.Substring(0, Math.Min(180, album.Length));
            lyric = lyric.Substring(0, Math.Min(200, lyric.Length));
            if (d.ContainsKey("waveform")) island.SetWaveform(d["waveform"] as System.Collections.IEnumerable);
            island.UpdatePalette(pHex, cHex);
            island.UpdateExtras(album, lyric, fav, vol);
            island.UpdateState(title, artist, Convert.ToBoolean(d["playing"]), Convert.ToDouble(d["position"]), Convert.ToDouble(d["duration"]));
        } catch { }
    }
    void IslandArt(string raw) { if (island == null || island.IsDisposed || raw.Length > 320000) return; island.SetArtwork(raw); }
}

sealed class MusicIsland : Form {
    const double CompactW = 296.0, CompactH = 38.0;
    const double ExpandedW = 392.0, ExpandedH = 178.0;

    readonly Action<string> action;
    readonly Screen screen;
    readonly Timer motion = new Timer { Interval = 15 };
    readonly Timer guard = new Timer { Interval = 260 };
    readonly Timer hoverTimer = new Timer { Interval = 80 };
    readonly Timer leaveTimer = new Timer { Interval = 340 };
    readonly System.Diagnostics.Stopwatch clock = System.Diagnostics.Stopwatch.StartNew();

    readonly Font compactBoldFont = new Font("Segoe UI", 12.2f, FontStyle.Bold, GraphicsUnit.Pixel);
    readonly Font compactRegFont = new Font("Segoe UI", 12.2f, FontStyle.Regular, GraphicsUnit.Pixel);
    readonly Font expTitleFont = new Font("Segoe UI", 14.5f, FontStyle.Bold, GraphicsUnit.Pixel);
    readonly Font expArtistFont = new Font("Segoe UI", 14.2f, FontStyle.Regular, GraphicsUnit.Pixel);
    readonly Font lyricFont = new Font("Segoe UI", 12.0f, FontStyle.Regular, GraphicsUnit.Pixel);
    readonly Font volFont = new Font("Segoe UI", 11.0f, FontStyle.Bold, GraphicsUnit.Pixel);

    Bitmap rawArtwork;
    string title = "TeleMusic", artist = "Sound in Glass", album = "", lyric = "";
    bool expanded, playing, hidden, pointerInside, favorite;
    int volumePct = 78;
    double volumeOverlayUntil;
    double position, duration, w = 220, h = 34, toW = CompactW, toH = CompactH, lastState;
    double velocityW, velocityH, lastFrame;
    float[] spectrum = new float[5], targetSpectrum = new float[5];
    float[] waveform = new float[0];
    bool dragging;
    int hover; // 0=none, 1=prev, 2=play, 3=next, 4=expand, 5=fav, 6=queue, 7=scrub
    Color tintPrimary = Color.FromArgb(242, 134, 118); // Coral
    Color tintCool = Color.FromArgb(148, 108, 232);    // Violet

    int S(double n) { return (int)Math.Round(n * DeviceDpi / 96.0); }
    int PadX { get { return S(20); } }
    int PadBottom { get { return S(24); } }
    const float Ear = 13f;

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
        Text = "TeleMusic Liquid Glass Notch";
        AccessibleName = Text;
        Cursor = Cursors.Hand;

        Shown += (s, e) => {
            Animate(CompactW, CompactH);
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
        Animate(expanded ? ExpandedW : CompactW, expanded ? ExpandedH : CompactH);
    }

    void Animate(double width, double height) {
        toW = width;
        toH = height;
        if (!motion.Enabled) lastFrame = clock.Elapsed.TotalMilliseconds;
        motion.Start();
    }

    void Frame() {
        double now = clock.Elapsed.TotalMilliseconds;
        double dt = Math.Min(.05, Math.Max(.001, (now - lastFrame) / 1000));
        lastFrame = now;
        int steps = (int)Math.Ceiling(dt / .004);
        double step = dt / steps;
        for (int i = 0; i < steps; i++) {
            velocityW += (490 * (toW - w) - 37 * velocityW) / .86 * step;
            velocityH += (490 * (toH - h) - 37 * velocityH) / .86 * step;
            w += velocityW * step;
            h += velocityH * step;
        }
        bool settled = Math.Abs(w - toW) < .1 && Math.Abs(h - toH) < .1 && Math.Abs(velocityW) < .8 && Math.Abs(velocityH) < .8;
        if (settled) { w = toW; h = toH; velocityW = velocityH = 0; }
        for (int i = 0; i < 5; i++) spectrum[i] += (targetSpectrum[i] - spectrum[i]) * .32f;
        if (Visible) RenderLayered();
        bool volActive = now < volumeOverlayUntil;
        if (settled && !playing && !volActive) motion.Stop();
    }

    PointF LogicalPoint(MouseEventArgs e) {
        float px = (float)(e.X * 96.0 / DeviceDpi);
        float py = (float)(e.Y * 96.0 / DeviceDpi);
        float ox = (float)(PadX * 96.0 / DeviceDpi) + Ear;
        return new PointF(px - ox, py);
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

    protected override void OnMouseWheel(MouseEventArgs e) {
        base.OnMouseWheel(e);
        if (e.Delta == 0) return;
        double delta = e.Delta > 0 ? 0.05 : -0.05;
        volumePct = Math.Max(0, Math.Min(100, volumePct + (e.Delta > 0 ? 5 : -5)));
        volumeOverlayUntil = clock.Elapsed.TotalMilliseconds + 1250;
        action("volume:" + delta.ToString(CultureInfo.InvariantCulture));
        if (!motion.Enabled) lastFrame = clock.Elapsed.TotalMilliseconds;
        motion.Start();
        if (Visible) RenderLayered();
    }

    protected override void OnMouseDown(MouseEventArgs e) {
        base.OnMouseDown(e);
        if (e.Button == MouseButtons.Right) { action("restore"); return; }
        if (e.Button != MouseButtons.Left) return;
        var pt = LogicalPoint(e);
        if (pt.X < 0 || pt.X > w || pt.Y < 0 || pt.Y > h) return;

        if (expanded && h > 150) {
            // Artwork click -> restore main window
            if (pt.X >= 16 && pt.X <= 76 && pt.Y >= 14 && pt.Y <= 74) {
                action("restore");
                return;
            }
            // SoundGlass Waveform Scrubber (y around 98)
            if (Math.Abs(pt.Y - 98f) <= 18f && pt.X >= 18f && pt.X <= w - 18f) {
                dragging = true;
                Capture = true;
                SeekAt(pt.X, false);
                return;
            }
            // Frosted Control Cluster (y around h - 30)
            float cy = (float)h - 30f, cx = (float)w / 2f;
            if (Math.Abs(pt.Y - cy) <= 24f) {
                if (Dist(pt.X, pt.Y, 36f, cy) <= 18f) { favorite = !favorite; if (Visible) RenderLayered(); action("favorite"); return; }
                if (Dist(pt.X, pt.Y, 76f, cy) <= 18f) { action("queue"); return; }
                if (Dist(pt.X, pt.Y, cx - 50f, cy) <= 19f) { action("prev"); return; }
                if (Dist(pt.X, pt.Y, cx, cy) <= 23f) { action("toggle"); return; }
                if (Dist(pt.X, pt.Y, cx + 50f, cy) <= 19f) { action("next"); return; }
                if (Dist(pt.X, pt.Y, (float)w - 36f, cy) <= 18f) { action("immersive"); return; }
            }
        } else {
            SetExpanded(true);
        }
    }

    static float Dist(float x1, float y1, float x2, float y2) {
        float dx = x1 - x2, dy = y1 - y2;
        return (float)Math.Sqrt(dx * dx + dy * dy);
    }

    void SeekAt(double x, bool commit) {
        if (duration <= 0) return;
        position = Math.Max(0, Math.Min(1, (x - 22.0) / (w - 44.0))) * duration;
        lastState = clock.Elapsed.TotalMilliseconds;
        if (Visible) RenderLayered();
        if (commit) action("seek:" + position.ToString(CultureInfo.InvariantCulture));
    }

    protected override void OnMouseMove(MouseEventArgs e) {
        base.OnMouseMove(e);
        var pt = LogicalPoint(e);
        if (dragging) SeekAt(pt.X, false);
        int next = 0;
        if (expanded && h > 150) {
            float cy = (float)h - 30f, cx = (float)w / 2f;
            if (Math.Abs(pt.Y - 98f) <= 18f && pt.X >= 18f && pt.X <= w - 18f) next = 7;
            else if (Math.Abs(pt.Y - cy) <= 24f) {
                if (Dist(pt.X, pt.Y, cx, cy) <= 23f) next = 2;
                else if (Dist(pt.X, pt.Y, cx - 50f, cy) <= 19f) next = 1;
                else if (Dist(pt.X, pt.Y, cx + 50f, cy) <= 19f) next = 3;
                else if (Dist(pt.X, pt.Y, 36f, cy) <= 18f) next = 5;
                else if (Dist(pt.X, pt.Y, 76f, cy) <= 18f) next = 6;
                else if (Dist(pt.X, pt.Y, (float)w - 36f, cy) <= 18f) next = 4;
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

    public void SetWaveform(System.Collections.IEnumerable data) {
        if (data == null) return;
        var list = new List<float>();
        foreach (var item in data) {
            if (list.Count >= 64) break;
            double v = Convert.ToDouble(item);
            if (Double.IsNaN(v) || Double.IsInfinity(v)) v = 0;
            list.Add((float)Math.Max(0.12, Math.Min(1.0, v)));
        }
        waveform = list.ToArray();
    }

    public void UpdatePalette(string primaryHex, string coolHex) {
        Color p, c;
        if (TryHex(primaryHex, out p)) tintPrimary = BoostLuminance(p);
        if (TryHex(coolHex, out c)) tintCool = BoostLuminance(c);
    }

    static bool TryHex(string hex, out Color color) {
        color = Color.Empty;
        if (String.IsNullOrEmpty(hex) || hex.Length != 6) return false;
        int rgb;
        if (!Int32.TryParse(hex, NumberStyles.HexNumber, CultureInfo.InvariantCulture, out rgb)) return false;
        color = Color.FromArgb((rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255);
        return true;
    }

    static Color BoostLuminance(Color c) {
        return Color.FromArgb(
            Math.Min(255, (int)(c.R * .78 + 56)),
            Math.Min(255, (int)(c.G * .78 + 52)),
            Math.Min(255, (int)(c.B * .78 + 58)));
    }

    public void UpdateExtras(string trackAlbum, string activeLyric, bool isFav, int vol) {
        album = trackAlbum ?? "";
        lyric = activeLyric ?? "";
        favorite = isFav;
        volumePct = Math.Max(0, Math.Min(100, vol));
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
        title = String.IsNullOrWhiteSpace(name) ? "TeleMusic" : name;
        artist = String.IsNullOrWhiteSpace(by) ? "Sound in Glass" : by;
        playing = active;
        duration = Double.IsNaN(len) || Double.IsInfinity(len) ? 0 : Math.Max(0, len);
        if (!dragging) position = Double.IsNaN(pos) || Double.IsInfinity(pos) ? 0 : Math.Max(0, Math.Min(pos, duration));
        lastState = clock.Elapsed.TotalMilliseconds;
        motion.Start();
        if (Visible) RenderLayered();
    }

    public void SetArtwork(string data) {
        Bitmap nextImage = null;
        try {
            if (!String.IsNullOrEmpty(data)) {
                int comma = data.IndexOf(',');
                if ((data.StartsWith("data:image/png;base64,", StringComparison.Ordinal) ||
                     data.StartsWith("data:image/jpeg;base64,", StringComparison.Ordinal)) && comma > 0) {
                    var bytes = Convert.FromBase64String(data.Substring(comma + 1));
                    using (var ms = new MemoryStream(bytes))
                    using (var img = Image.FromStream(ms, true, true)) {
                        if (img.Width >= 1 && img.Height >= 1 && img.Width <= 256 && img.Height <= 256)
                            nextImage = new Bitmap(img);
                    }
                }
            }
        } catch { return; }
        var old = rawArtwork;
        rawArtwork = nextImage;
        if (old != null) old.Dispose();

        if (rawArtwork != null) {
            using (var sample = new Bitmap(rawArtwork, 12, 12)) {
                double rr = 0, gg = 0, bb = 0, total = 0;
                for (int y = 0; y < 12; y++)
                    for (int x = 0; x < 12; x++) {
                        var c = sample.GetPixel(x, y);
                        double weight = .14 + c.GetSaturation() * c.GetBrightness();
                        rr += c.R * weight; gg += c.G * weight; bb += c.B * weight; total += weight;
                    }
                tintPrimary = BoostLuminance(Color.FromArgb((int)(rr / total), (int)(gg / total), (int)(bb / total)));
                // Complementary cool violet-indigo shift if theme cool wasn't explicit
                tintCool = Color.FromArgb(
                    Math.Min(255, (int)(tintPrimary.B * .55 + 95)),
                    Math.Min(255, (int)(tintPrimary.G * .48 + 75)),
                    Math.Min(255, (int)(tintPrimary.R * .55 + 135)));
            }
        }
        if (Visible) RenderLayered();
    }

    static Color LerpColor(Color a, Color b, float t) {
        t = Math.Max(0f, Math.Min(1f, t));
        return Color.FromArgb(
            (int)(a.A + (b.A - a.A) * t),
            (int)(a.R + (b.R - a.R) * t),
            (int)(a.G + (b.G - a.G) * t),
            (int)(a.B + (b.B - a.B) * t));
    }

    static Color WithAlpha(int alpha, Color c) {
        return Color.FromArgb(Math.Max(0, Math.Min(255, alpha)), c.R, c.G, c.B);
    }

    static Color Ink(int alpha, int value) {
        return Color.FromArgb(Math.Max(0, Math.Min(255, alpha)), value, value, value);
    }

    static float SmoothStep(float edge0, float edge1, float x) {
        float t = Math.Max(0f, Math.Min(1f, (x - edge0) / Math.Max(0.0001f, edge1 - edge0)));
        return t * t * (3f - 2f * t);
    }

    static GraphicsPath BuildNotchPath(float x, float y, float width, float height, float bottomRadius, float ear) {
        var p = new GraphicsPath();
        float r = Math.Max(4f, Math.Min(Math.Min(width / 2f - 1f, height - 2f), bottomRadius));
        p.AddArc(x - ear * 2f, y, ear * 2f, ear * 2f, 270, 90);
        p.AddLine(x, y + ear, x, y + height - r);
        p.AddArc(x, y + height - r * 2f, r * 2f, r * 2f, 180, -90);
        p.AddLine(x + r, y + height, x + width - r, y + height);
        p.AddArc(x + width - r * 2f, y + height - r * 2f, r * 2f, r * 2f, 90, -90);
        p.AddLine(x + width, y + height - r, x + width, y + ear);
        p.AddArc(x + width, y, ear * 2f, ear * 2f, 180, 90);
        p.CloseFigure();
        return p;
    }

    static GraphicsPath RoundedRect(RectangleF r, float radius) {
        float d = Math.Max(1.5f, Math.Min(Math.Min(r.Width, r.Height), radius * 2f));
        var p = new GraphicsPath();
        p.AddArc(r.X, r.Y, d, d, 180, 90);
        p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
        p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
        p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
        p.CloseFigure();
        return p;
    }

    // Anti-aliased TextureBrush artwork fill (zero SetClip jagged stair-stepping)
    void DrawSmoothArtwork(Graphics g, RectangleF dest, float radius) {
        using (var path = RoundedRect(dest, radius)) {
            if (rawArtwork != null) {
                using (var tb = new TextureBrush(rawArtwork, WrapMode.Clamp)) {
                    var m = new Matrix();
                    m.Translate(dest.X, dest.Y);
                    m.Scale(dest.Width / rawArtwork.Width, dest.Height / rawArtwork.Height);
                    tb.Transform = m;
                    g.FillPath(tb, path);
                }
            } else {
                using (var lg = new LinearGradientBrush(dest, WithAlpha(180, tintPrimary), WithAlpha(180, tintCool), 135f))
                    g.FillPath(lg, path);
            }
            using (var rim = new Pen(Color.FromArgb(68, 255, 255, 255), .9f))
                g.DrawPath(rim, path);
        }
    }

    static void DrawFrostedPillButton(Graphics g, float cx, float cy, float radius, int alpha, bool hovered, bool activeAccent, Color accent) {
        var rect = new RectangleF(cx - radius, cy - radius, radius * 2f, radius * 2f);
        int topA = (int)(alpha * (hovered ? .26f : activeAccent ? .22f : .13f));
        int botA = (int)(alpha * (hovered ? .14f : activeAccent ? .10f : .05f));
        Color topCol = activeAccent ? WithAlpha(topA, accent) : Ink(topA, 255);
        Color botCol = activeAccent ? WithAlpha(botA, accent) : Ink(botA, 230);
        using (var fill = new LinearGradientBrush(rect, topCol, botCol, 90f))
            g.FillEllipse(fill, rect);
        using (var specPen = new LinearGradientBrush(rect, Ink((int)(alpha * (hovered ? .48f : .30f)), 255), Ink((int)(alpha * .08f), 255), 90f))
        using (var pen = new Pen(specPen, 1f))
            g.DrawEllipse(pen, rect.X + .5f, rect.Y + .5f, rect.Width - 1f, rect.Height - 1f);
    }

    static void DrawInlineTitleArtist(Graphics g, string t, string a, Font boldF, Font regF, RectangleF bounds, int alpha, bool center) {
        string cleanTitle = t ?? "";
        string sep = String.IsNullOrEmpty(a) ? "" : " — ";
        string cleanArtist = a ?? "";
        var fmt = new StringFormat(StringFormat.GenericTypographic) {
            FormatFlags = StringFormatFlags.NoWrap | StringFormatFlags.MeasureTrailingSpaces,
            Trimming = StringTrimming.EllipsisCharacter
        };
        float titleW = g.MeasureString(cleanTitle, boldF, 1000, fmt).Width;
        float sepW = g.MeasureString(sep, regF, 1000, fmt).Width;
        float artistW = g.MeasureString(cleanArtist, regF, 1000, fmt).Width;
        float totalW = titleW + sepW + artistW;

        float startX = bounds.X;
        if (center && totalW < bounds.Width) startX = bounds.X + (bounds.Width - totalW) * 0.5f;
        float y = bounds.Y + (bounds.Height - boldF.GetHeight(g)) * 0.5f;

        if (titleW >= bounds.Width - 12f) {
            using (var b = new SolidBrush(Ink(alpha, 252)))
                g.DrawString(cleanTitle, boldF, b, new RectangleF(bounds.X, y, bounds.Width, bounds.Height), fmt);
            return;
        }
        using (var bTitle = new SolidBrush(Ink(alpha, 252)))
            g.DrawString(cleanTitle, boldF, bTitle, new RectangleF(startX, y, titleW + 4f, bounds.Height), fmt);

        float remW = bounds.Right - (startX + titleW);
        if (remW > 14f && !String.IsNullOrEmpty(cleanArtist)) {
            using (var bArt = new SolidBrush(Color.FromArgb((int)(alpha * .68f), 218, 224, 238)))
                g.DrawString(sep + cleanArtist, regF, bArt, new RectangleF(startX + titleW, y, remW, bounds.Height), fmt);
        }
    }

    void RenderLayered() {
        if (IsDisposed || !IsHandleCreated) return;
        float dpiScale = DeviceDpi / 96f;
        float padX = (float)(PadX / dpiScale) + Ear;
        float width = (float)w, height = (float)h;
        int bmpW = Math.Max(16, (int)Math.Ceiling((width + padX * 2f) * dpiScale));
        int bmpH = Math.Max(16, (int)Math.Ceiling((height + PadBottom / dpiScale) * dpiScale));

        var bounds = screen.Bounds;
        int winX = bounds.Left + (bounds.Width - bmpW) / 2;
        int winY = bounds.Top;

        using (var bmp = new Bitmap(bmpW, bmpH, PixelFormat.Format32bppPArgb))
        using (var g = Graphics.FromImage(bmp)) {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
            g.Clear(Color.Transparent);
            g.ScaleTransform(dpiScale, dpiScale);
            g.TranslateTransform(padX, 0f);

            float amount = Math.Max(0f, Math.Min(1f, (float)((height - CompactH) / (ExpandedH - CompactH))));
            float compactAlpha = 1f - SmoothStep(0.0f, 0.35f, amount);
            float expandAlpha = SmoothStep(0.22f, 0.88f, amount);
            float radius = 17f + amount * 11f;

            // 1. Multi-layer soft drop shadow
            for (int s = 4; s >= 1; s--) {
                float spread = s * 2.6f;
                int sAlpha = (int)((16 + amount * 18) * (5 - s) / 4f);
                using (var sp = BuildNotchPath(-spread * 0.42f, 0f, width + spread * 0.84f, height + spread * 0.72f, radius + spread * 0.4f, Ear))
                using (var sb = new SolidBrush(Color.FromArgb(sAlpha, 0, 0, 0)))
                    g.FillPath(sb, sp);
            }

            // 2. Smoked Obsidian Liquid Glass Prism Shell
            using (var path = BuildNotchPath(0, 0, width, height, radius, Ear)) {
                using (var fill = new LinearGradientBrush(
                    new RectangleF(0, -1f, width, height + 2f),
                    Color.FromArgb(248, 22, 24, 34),
                    Color.FromArgb(252, 12, 14, 21),
                    90f))
                    g.FillPath(fill, path);

                var clipState = g.Save();
                g.SetClip(path);

                // Left Coral-Primary optical refraction aura
                using (var pGlow = new GraphicsPath()) {
                    pGlow.AddEllipse(-width * 0.12f, -height * 0.25f, width * 0.82f, height * 1.15f);
                    using (var pgb = new PathGradientBrush(pGlow)) {
                        pgb.CenterColor = WithAlpha((int)(36 + amount * 28), tintPrimary);
                        pgb.SurroundColors = new[] { WithAlpha(0, tintPrimary) };
                        g.FillPath(pgb, pGlow);
                    }
                }

                // Right Cool-Violet optical refraction aura
                using (var cGlow = new GraphicsPath()) {
                    cGlow.AddEllipse(width * 0.30f, -height * 0.15f, width * 0.85f, height * 1.15f);
                    using (var pgb = new PathGradientBrush(cGlow)) {
                        pgb.CenterColor = WithAlpha((int)(32 + amount * 26), tintCool);
                        pgb.SurroundColors = new[] { WithAlpha(0, tintCool) };
                        g.FillPath(pgb, cGlow);
                    }
                }

                // Subtle recessed top hardware notch capsule silhouette (Concept B detail)
                if (expandAlpha > 0.05f) {
                    int capA = (int)(135 * expandAlpha);
                    using (var capPath = RoundedRect(new RectangleF(width * 0.5f - 40f, -6f, 80f, 15f), 6f))
                    using (var capBrush = new SolidBrush(Color.FromArgb(capA, 2, 3, 5)))
                        g.FillPath(capBrush, capPath);
                }

                g.Restore(clipState);

                // 1px Specular Glass Edge (0 alpha at top bezel -> crisp frosted bevel around bottom)
                using (var edgeGrad = new LinearGradientBrush(
                    new RectangleF(0, 0, width, height + 1f),
                    Color.FromArgb(0, 255, 255, 255),
                    Color.FromArgb((int)(56 + amount * 24), 255, 255, 255),
                    90f)) {
                    var cb = new ColorBlend(3) {
                        Colors = new[] {
                            Color.FromArgb(0, 255, 255, 255),
                            Color.FromArgb((int)(34 + amount * 14), 240, 244, 255),
                            Color.FromArgb((int)(68 + amount * 22), 255, 255, 255)
                        },
                        Positions = new[] { 0f, 0.25f, 1f }
                    };
                    edgeGrad.InterpolationColors = cb;
                    using (var edgePen = new Pen(edgeGrad, 1.05f))
                        g.DrawPath(edgePen, path);
                }
            }

            // 3. Continuous Morphing HD Artwork (22px circle in Resting -> 54px rounded-2xl in Expanded)
            float artSize = 22f + amount * 32f;
            float artX = 14f + amount * 6f;
            float artY = 6.5f + amount * 11.5f;
            float artRadius = (1f - amount) * 11f + amount * 13f;
            var artRect = new RectangleF(artX, artY, artSize, artSize);
            if (amount > 0.1f) {
                using (var shPath = RoundedRect(new RectangleF(artX, artY + 3f, artSize, artSize), artRadius))
                using (var shBrush = new SolidBrush(Color.FromArgb((int)(75 * amount), 0, 0, 0)))
                    g.FillPath(shBrush, shPath);
            }
            DrawSmoothArtwork(g, artRect, artRadius);

            double elapsed = playing ? Math.Max(0, clock.Elapsed.TotalMilliseconds - lastState) / 1000 : 0;
            double current = Math.Min(duration, position + elapsed);
            float progress = duration > 0 ? (float)Math.Max(0, Math.Min(1, current / duration)) : 0f;

            // 4. RESTING COMPACT LAYER (Concept B top half)
            if (compactAlpha > 0.01f) {
                int ca = (int)(255 * compactAlpha);
                var titleBounds = new RectangleF(artRect.Right + 10f, 5f, Math.Max(10f, width - artRect.Right - 54f), 24f);
                DrawInlineTitleArtist(g, title, artist, compactBoldFont, compactRegFont, titleBounds, ca, true);

                // 5-bar Coral-to-Violet Spectrum Visualizer
                float specX = width - 36f, specY = 17.5f;
                for (int i = 0; i < 5; i++) {
                    Color barCol = WithAlpha(ca, LerpColor(tintPrimary, tintCool, i / 4f));
                    using (var pen = new Pen(barCol, 2.3f)) {
                        pen.StartCap = pen.EndCap = LineCap.Round;
                        float bar = playing ? 3.5f + 11.5f * spectrum[i] : 3.5f;
                        g.DrawLine(pen, specX + i * 4.8f, specY - bar * 0.5f, specX + i * 4.8f, specY + bar * 0.5f);
                    }
                }

                // 2px Gradient Progress Hairline along bottom contour
                float lineY = height - 4.5f, lineLeft = 18f, lineRight = width - 18f, lineW = lineRight - lineLeft;
                using (var trackPen = new Pen(Ink((int)(ca * .16f), 255), 2f)) {
                    trackPen.StartCap = trackPen.EndCap = LineCap.Round;
                    g.DrawLine(trackPen, lineLeft, lineY, lineRight, lineY);
                }
                if (progress > 0.005f) {
                    float fillEnd = lineLeft + Math.Max(3f, lineW * progress);
                    using (var progGrad = new LinearGradientBrush(new PointF(lineLeft - 1f, lineY), new PointF(lineRight + 1f, lineY), WithAlpha(ca, tintCool), WithAlpha(ca, tintPrimary)))
                    using (var progPen = new Pen(progGrad, 2.1f)) {
                        progPen.StartCap = progPen.EndCap = LineCap.Round;
                        g.DrawLine(progPen, lineLeft, lineY, fillEnd, lineY);
                    }
                }
            }

            // 5. HOVER-EXPANDED LIQUID GLASS CARD LAYER (Concept B bottom half)
            if (expandAlpha > 0.01f) {
                int ea = (int)(255 * expandAlpha);
                float metaX = artRect.Right + 13f;
                float metaW = Math.Max(20f, width - metaX - 20f);

                // Row 1: Title — Artist + Live Synced Lyric line
                DrawInlineTitleArtist(g, title, artist, expTitleFont, expArtistFont, new RectangleF(metaX, 22f, metaW, 22f), ea, false);

                string subLine = !String.IsNullOrWhiteSpace(lyric) ? lyric : (!String.IsNullOrWhiteSpace(album) ? album : "Sound in Glass");
                Color subColor = !String.IsNullOrWhiteSpace(lyric)
                    ? Color.FromArgb((int)(ea * .84f), 220, 225, 242)
                    : Color.FromArgb((int)(ea * .55f), 190, 198, 216);
                using (var lb = new SolidBrush(subColor))
                using (var lfmt = new StringFormat(StringFormat.GenericTypographic) { Trimming = StringTrimming.EllipsisCharacter, FormatFlags = StringFormatFlags.NoWrap })
                    g.DrawString(subLine, lyricFont, lb, new RectangleF(metaX, 45f, metaW, 18f), lfmt);

                // Row 2: SoundGlass Symmetric Waveform Scrubber + Glowing Vertical Playhead Needle
                float wy = 98f, wLeft = 22f, wRight = width - 22f, wSpan = wRight - wLeft;
                int bars = 58;
                float gap = wSpan / bars;
                float barW = Math.Max(1.8f, gap * 0.46f);
                float playX = wLeft + wSpan * progress;

                using (var activeGrad = new LinearGradientBrush(new PointF(wLeft - 1f, wy), new PointF(wRight + 1f, wy), WithAlpha(ea, tintCool), WithAlpha(ea, tintPrimary)))
                using (var activePen = new Pen(activeGrad, barW))
                using (var idlePen = new Pen(Ink((int)(ea * .22f), 240), barW)) {
                    activePen.StartCap = activePen.EndCap = LineCap.Round;
                    idlePen.StartCap = idlePen.EndCap = LineCap.Round;
                    for (int i = 0; i < bars; i++) {
                        float t = i / (float)(bars - 1);
                        float x = wLeft + (i + 0.5f) * gap;
                        float amp;
                        if (waveform.Length > 0) {
                            int idx = Math.Min(waveform.Length - 1, (int)(t * waveform.Length));
                            amp = waveform[idx];
                        } else {
                            amp = 0.25f + 0.55f * (float)Math.Abs(Math.Sin(i * 0.42 + 0.8) * Math.Cos(i * 0.17));
                        }
                        if (playing) {
                            int sIdx = Math.Min(4, (int)(t * 5));
                            amp = Math.Min(1f, amp * 0.78f + spectrum[sIdx] * 0.30f);
                        }
                        float barH = 4f + amp * 23f;
                        g.DrawLine(x <= playX ? activePen : idlePen, x, wy - barH * 0.5f, x, wy + barH * 0.5f);
                    }
                }

                // Glowing Playhead Needle
                using (var needleGlow = new GraphicsPath()) {
                    needleGlow.AddEllipse(playX - 11f, wy - 17f, 22f, 34f);
                    using (var ngb = new PathGradientBrush(needleGlow)) {
                        ngb.CenterColor = WithAlpha((int)(ea * (hover == 7 || dragging ? .62f : .44f)), tintPrimary);
                        ngb.SurroundColors = new[] { WithAlpha(0, tintPrimary) };
                        g.FillPath(ngb, needleGlow);
                    }
                }
                using (var needlePen = new Pen(Ink(ea, 255), hover == 7 || dragging ? 2.4f : 1.9f)) {
                    needlePen.StartCap = needlePen.EndCap = LineCap.Round;
                    g.DrawLine(needlePen, playX, wy - 15f, playX, wy + 15f);
                }

                // Row 3: Frosted Control Cluster (Heart, Queue | Prev, Glowing Play/Pause, Next | Expand)
                float cy = height - 30f, cx = width * 0.5f;

                // Heart (Favorite)
                DrawFrostedPillButton(g, 36f, cy, 15.5f, ea, hover == 5, favorite, tintPrimary);
                DrawHeartGlyph(g, 36f, cy, 6.8f, ea, favorite, tintPrimary);

                // Queue / List
                DrawFrostedPillButton(g, 76f, cy, 15.5f, ea, hover == 6, false, tintPrimary);
                DrawQueueGlyph(g, 76f, cy, ea);

                // Prev
                DrawFrostedPillButton(g, cx - 50f, cy, 17f, ea, hover == 1, false, tintPrimary);
                DrawSkipGlyph(g, cx - 50f, cy, -1, ea);

                // Glowing White Play/Pause Circle
                for (int ring = 3; ring >= 1; ring--) {
                    float rr = 21f + ring * 3.2f;
                    int ga = (int)(ea * (hover == 2 ? .14f : .09f) * (4 - ring) / 3f);
                    using (var gb = new SolidBrush(Ink(ga, 255)))
                        g.FillEllipse(gb, cx - rr, cy - rr, rr * 2f, rr * 2f);
                }
                var playRect = new RectangleF(cx - 21f, cy - 21f, 42f, 42f);
                using (var playFill = new LinearGradientBrush(playRect, Ink(ea, 255), Color.FromArgb(ea, 232, 236, 246), 90f))
                    g.FillEllipse(playFill, playRect);
                DrawCenterPlayPauseGlyph(g, cx, cy, playing, ea);

                // Next
                DrawFrostedPillButton(g, cx + 50f, cy, 17f, ea, hover == 3, false, tintPrimary);
                DrawSkipGlyph(g, cx + 50f, cy, 1, ea);

                // Expand to Immersive Player
                DrawFrostedPillButton(g, width - 36f, cy, 15.5f, ea, hover == 4, false, tintPrimary);
                DrawExpandGlyph(g, width - 36f, cy, ea);
            }

            // 6. Transient Mouse-Wheel Volume Pill HUD
            double nowMs = clock.Elapsed.TotalMilliseconds;
            if (nowMs < volumeOverlayUntil) {
                float vFade = (float)Math.Min(1.0, (volumeOverlayUntil - nowMs) / 260.0);
                int va = (int)(245 * vFade);
                float vw = 132f, vh = 24f, vx = (width - vw) * 0.5f, vy = expanded ? 6f : (height - vh) * 0.5f;
                using (var vp = RoundedRect(new RectangleF(vx, vy, vw, vh), 12f)) {
                    using (var vb = new SolidBrush(Color.FromArgb(va, 14, 16, 24))) g.FillPath(vb, vp);
                    using (var vr = new Pen(Ink((int)(va * .35f), 255), 1f)) g.DrawPath(vr, vp);
                }
                float bx = vx + 12f, by = vy + vh * 0.5f, bw = vw - 48f;
                using (var bgP = new Pen(Ink((int)(va * .22f), 255), 3f)) { bgP.StartCap = bgP.EndCap = LineCap.Round; g.DrawLine(bgP, bx, by, bx + bw, by); }
                if (volumePct > 0) {
                    using (var fgP = new Pen(WithAlpha(va, tintPrimary), 3f)) { fgP.StartCap = fgP.EndCap = LineCap.Round; g.DrawLine(fgP, bx, by, bx + Math.Max(3f, bw * volumePct / 100f), by); }
                }
                using (var tb = new SolidBrush(Ink(va, 245)))
                using (var tf = new StringFormat { Alignment = StringAlignment.Far, LineAlignment = StringAlignment.Center })
                    g.DrawString(volumePct + "%", volFont, tb, new RectangleF(vx + vw - 40f, vy, 30f, vh), tf);
            }

            // 7. Atomic Win32 Per-Pixel Alpha Commit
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

    static void DrawCenterPlayPauseGlyph(Graphics g, float cx, float cy, bool isPlaying, int alpha) {
        using (var b = new SolidBrush(Color.FromArgb(alpha, 16, 18, 26))) {
            if (isPlaying) {
                using (var l = RoundedRect(new RectangleF(cx - 6.2f, cy - 7.5f, 4.2f, 15f), 2f)) g.FillPath(b, l);
                using (var r = RoundedRect(new RectangleF(cx + 2.0f, cy - 7.5f, 4.2f, 15f), 2f)) g.FillPath(b, r);
            } else {
                var pts = new[] {
                    new PointF(cx - 4.2f, cy - 7.5f),
                    new PointF(cx - 4.2f, cy + 7.5f),
                    new PointF(cx + 7.4f, cy)
                };
                using (var p = new GraphicsPath()) {
                    p.AddPolygon(pts);
                    g.FillPath(b, p);
                    using (var pen = new Pen(Color.FromArgb(alpha, 16, 18, 26), 1.6f) { LineJoin = LineJoin.Round })
                        g.DrawPath(pen, p);
                }
            }
        }
    }

    static void DrawSkipGlyph(Graphics g, float cx, float cy, int dir, int alpha) {
        Color col = Ink((int)(alpha * .92f), 246);
        using (var b = new SolidBrush(col))
        using (var pen = new Pen(col, 1.3f) { LineJoin = LineJoin.Round, StartCap = LineCap.Round, EndCap = LineCap.Round }) {
            float s = 5.4f;
            float offset = -dir * 1.2f;
            var pts = new[] {
                new PointF(cx - s * dir + offset, cy - s),
                new PointF(cx - s * dir + offset, cy + s),
                new PointF(cx + s * dir + offset, cy)
            };
            using (var p = new GraphicsPath()) {
                p.AddPolygon(pts);
                g.FillPath(b, p);
                g.DrawPath(pen, p);
            }
            float barX = cx + (s + 2.2f) * dir + offset;
            using (var barPen = new Pen(col, 2.0f) { StartCap = LineCap.Round, EndCap = LineCap.Round })
                g.DrawLine(barPen, barX, cy - s, barX, cy + s);
        }
    }

    static void DrawHeartGlyph(Graphics g, float cx, float cy, float s, int alpha, bool filled, Color accent) {
        using (var p = new GraphicsPath()) {
            float topY = cy - s * 0.32f;
            float botY = cy + s * 0.88f;
            p.StartFigure();
            p.AddBezier(cx, botY, cx - s * 1.35f, cy + s * 0.15f, cx - s * 1.15f, cy - s * 0.95f, cx, topY);
            p.AddBezier(cx, topY, cx + s * 1.15f, cy - s * 0.95f, cx + s * 1.35f, cy + s * 0.15f, cx, botY);
            p.CloseFigure();
            if (filled) {
                using (var b = new SolidBrush(WithAlpha(alpha, accent))) g.FillPath(b, p);
            } else {
                using (var pen = new Pen(Ink((int)(alpha * .82f), 240), 1.45f) { LineJoin = LineJoin.Round })
                    g.DrawPath(pen, p);
            }
        }
    }

    static void DrawQueueGlyph(Graphics g, float cx, float cy, int alpha) {
        Color col = Ink((int)(alpha * .84f), 242);
        using (var pen = new Pen(col, 1.55f) { StartCap = LineCap.Round, EndCap = LineCap.Round })
        using (var b = new SolidBrush(col)) {
            for (int i = -1; i <= 1; i++) {
                float y = cy + i * 4.2f;
                g.FillEllipse(b, cx - 6.8f, y - 1.1f, 2.2f, 2.2f);
                g.DrawLine(pen, cx - 2.6f, y, cx + 6.4f, y);
            }
        }
    }

    static void DrawExpandGlyph(Graphics g, float cx, float cy, int alpha) {
        using (var pen = new Pen(Ink((int)(alpha * .84f), 242), 1.5f) { StartCap = LineCap.Round, EndCap = LineCap.Round, LineJoin = LineJoin.Round }) {
            // Top-right arrow
            g.DrawLine(pen, cx + 1.2f, cy - 1.2f, cx + 5.6f, cy - 5.6f);
            g.DrawLine(pen, cx + 2.0f, cy - 5.6f, cx + 5.6f, cy - 5.6f);
            g.DrawLine(pen, cx + 5.6f, cy - 5.6f, cx + 5.6f, cy - 2.0f);
            // Bottom-left arrow
            g.DrawLine(pen, cx - 1.2f, cy + 1.2f, cx - 5.6f, cy + 5.6f);
            g.DrawLine(pen, cx - 2.0f, cy + 5.6f, cx - 5.6f, cy + 5.6f);
            g.DrawLine(pen, cx - 5.6f, cy + 5.6f, cx - 5.6f, cy + 2.0f);
        }
    }

    protected override void Dispose(bool disposing) {
        if (disposing) {
            motion.Dispose();
            guard.Dispose();
            hoverTimer.Dispose();
            leaveTimer.Dispose();
            if (rawArtwork != null) rawArtwork.Dispose();
            compactBoldFont.Dispose();
            compactRegFont.Dispose();
            expTitleFont.Dispose();
            expArtistFont.Dispose();
            lyricFont.Dispose();
            volFont.Dispose();
        }
        base.Dispose(disposing);
    }
}

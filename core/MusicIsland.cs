using System;
using System.Drawing;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

partial class MusicWindow {
    MusicIsland island;
    void ToggleIsland() {
        if (island != null && !island.IsDisposed) { island.Close(); return; }
        if (web.CoreWebView2 == null) return;
        var w = new MusicIsland(web.CoreWebView2.Environment, Screen.FromControl(this), command => {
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
        island.SendState(raw);
    }
    void IslandArt(string raw) {
        if (island == null || island.IsDisposed || raw.Length > 350000) return;
        island.SendArt(raw);
    }
}

sealed class MusicIsland : Form {
    // Generous shadow-safe logical canvas so drop-shadows decay to 0% alpha with zero clipping
    const int LogicalFullW = 560, LogicalFullH = 264;
    const int LogicalCompactW = 428, LogicalCompactH = 76;

    readonly CoreWebView2Environment env;
    readonly Screen screen;
    readonly Action<string> action;
    readonly WebView2 wv = new WebView2();
    readonly Timer guard = new Timer { Interval = 85 };
    readonly Timer shrinkTimer = new Timer { Interval = 380 };

    bool ready, boxExpanded, cardExpanded, dragging, hidden, closing;
    string pendingState, pendingArt, pendingSpectrum;

    [StructLayout(LayoutKind.Sequential)] struct MARGINS { public int cxLeftWidth, cxRightWidth, cyTopHeight, cyBottomHeight; }
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int Left, Top, Right, Bottom; }
    [DllImport("dwmapi.dll")] static extern int DwmExtendFrameIntoClientArea(IntPtr hwnd, ref MARGINS margins);
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref uint attrValue, int attrSize);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT rect);

    int S(double n) { return (int)Math.Round(n * DeviceDpi / 96.0); }

    protected override bool ShowWithoutActivation { get { return true; } }
    protected override CreateParams CreateParams {
        get {
            var p = base.CreateParams;
            p.ExStyle |= 0x08000000 | 0x00000080; // WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW
            return p;
        }
    }

    protected override void OnPaintBackground(PaintEventArgs e) {
        e.Graphics.Clear(Color.Black);
    }

    public MusicIsland(CoreWebView2Environment sharedEnv, Screen monitor, Action<string> command) {
        env = sharedEnv;
        screen = monitor;
        action = command;
        AutoScaleMode = AutoScaleMode.None;
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        TopMost = true;
        StartPosition = FormStartPosition.Manual;
        BackColor = Color.Black;
        Text = "TeleMusic Liquid Glass Notch";
        AccessibleName = Text;

        wv.DefaultBackgroundColor = Color.Transparent;
        Controls.Add(wv);
        ApplyHitBox(false);

        shrinkTimer.Tick += (s, e) => {
            shrinkTimer.Stop();
            if (!cardExpanded && !dragging) ApplyHitBox(false);
        };
        guard.Tick += (s, e) => TickGuard();

        Load += async (s, e) => {
            try {
                uint colorNone = 0xFFFFFFFE; // DWMWA_COLOR_NONE
                DwmSetWindowAttribute(Handle, 34, ref colorNone, 4);
                uint ncrpDisabled = 1;
                DwmSetWindowAttribute(Handle, 2, ref ncrpDisabled, 4);
                uint doNotRound = 1;
                DwmSetWindowAttribute(Handle, 33, ref doNotRound, 4);
                var m = new MARGINS { cxLeftWidth = -1, cxRightWidth = -1, cyTopHeight = -1, cyBottomHeight = -1 };
                DwmExtendFrameIntoClientArea(Handle, ref m);

                await wv.EnsureCoreWebView2Async(env);
                if (closing || IsDisposed) return;
                wv.ZoomFactor = 1.0;
                wv.CoreWebView2.Settings.IsZoomControlEnabled = false;
                wv.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
                wv.CoreWebView2.Settings.AreDevToolsEnabled = false;
                wv.CoreWebView2.Settings.IsStatusBarEnabled = false;

                wv.CoreWebView2.WebMessageReceived += (ws, we) => {
                    string msg;
                    try { msg = we.TryGetWebMessageAsString(); } catch { return; }
                    if (String.IsNullOrEmpty(msg)) return;
                    if (msg == "ui:expand") {
                        cardExpanded = true;
                        shrinkTimer.Stop();
                        ApplyHitBox(true);
                        return;
                    }
                    if (msg == "ui:collapse") {
                        cardExpanded = false;
                        shrinkTimer.Stop();
                        shrinkTimer.Start();
                        return;
                    }
                    if (msg == "ui:drag:start") { dragging = true; return; }
                    if (msg == "ui:drag:end") {
                        dragging = false;
                        if (!cardExpanded) { shrinkTimer.Stop(); shrinkTimer.Start(); }
                        return;
                    }
                    if (msg.StartsWith("cmd:")) {
                        action(msg.Substring(4));
                    }
                };

                wv.CoreWebView2.NavigationCompleted += (ns, ne) => {
                    ready = true;
                    if (pendingState != null) PostToIsland("state:" + pendingState);
                    if (pendingArt != null) PostToIsland("art:" + pendingArt);
                    if (pendingSpectrum != null) PostToIsland("spectrum:" + pendingSpectrum);
                };

                wv.NavigateToString(BuildNotchHtml());
                guard.Start();
            } catch { }
        };
    }

    void ApplyHitBox(bool full) {
        if (IsDisposed) return;
        boxExpanded = full;
        var b = screen.Bounds;
        int fullW = S(LogicalFullW), fullH = S(LogicalFullH);
        int curW = full ? fullW : S(LogicalCompactW);
        int curH = full ? fullH : S(LogicalCompactH);
        int fullLeft = b.Left + (b.Width - fullW) / 2;
        int curLeft = b.Left + (b.Width - curW) / 2;

        SuspendLayout();
        SetBounds(curLeft, b.Top, curW, curH);
        wv.SetBounds(fullLeft - curLeft, 0, fullW, fullH);
        ResumeLayout(false);
    }

    void TickGuard() {
        if (IsDisposed) return;
        var fg = GetForegroundWindow();
        if (fg != Handle && fg != IntPtr.Zero) {
            RECT r;
            if (GetWindowRect(fg, out r)) {
                var b = screen.Bounds;
                bool full = r.Left <= b.Left + 2 && r.Top <= b.Top + 2 && r.Right >= b.Right - 2 && r.Bottom >= b.Bottom - 2;
                if (full && !hidden) { hidden = true; Hide(); return; }
                if (!full && hidden) { hidden = false; Show(); }
            }
        }
        if (hidden) return;

        var cur = Cursor.Position;
        var sb = screen.Bounds;
        int cx = sb.Left + sb.Width / 2;
        if (!boxExpanded) {
            int halfW = S(166), trigH = S(44);
            if (Math.Abs(cur.X - cx) <= halfW && cur.Y >= sb.Top && cur.Y <= sb.Top + trigH) {
                ApplyHitBox(true);
                PostToIsland("host:hover:in");
            }
        } else if (cardExpanded && !dragging) {
            int halfW = S(218), maxH = S(204);
            if (Math.Abs(cur.X - cx) > halfW || cur.Y > sb.Top + maxH) {
                PostToIsland("host:hover:out");
            }
        }
    }

    void PostToIsland(string msg) {
        if (!ready || closing || IsDisposed || wv.CoreWebView2 == null) return;
        try { wv.CoreWebView2.PostWebMessageAsString(msg); } catch { }
    }

    public void SendState(string json) {
        pendingState = json;
        PostToIsland("state:" + json);
    }

    public void SendArt(string dataUrl) {
        pendingArt = dataUrl;
        PostToIsland("art:" + dataUrl);
    }

    public void SetSpectrum(string raw) {
        pendingSpectrum = raw;
        PostToIsland("spectrum:" + raw);
    }

    protected override void Dispose(bool disposing) {
        closing = true;
        if (disposing) {
            guard.Dispose();
            shrinkTimer.Dispose();
            wv.Dispose();
        }
        base.Dispose(disposing);
    }

    static string BuildNotchHtml() {
        return @"<!DOCTYPE html>
<html lang='fr'>
<head>
<meta charset='utf-8'>
<style>
  :root {
    --p-rgb: 244, 134, 118;
    --c-rgb: 148, 108, 236;
    --m-rgb: 214, 118, 178;
    --ease-spring: cubic-bezier(0.22, 1.04, 0.32, 1);
    --ease-smooth: cubic-bezier(0.22, 1, 0.36, 1);
  }
  * { box-sizing: border-box; user-select: none; -webkit-user-select: none; }
  html, body {
    margin: 0; padding: 0; width: 100%; height: 100%;
    background: transparent !important;
    overflow: hidden;
    font-family: 'Segoe UI Variable Display', 'Segoe UI Variable Text', 'Inter', 'Segoe UI', system-ui, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .stage {
    width: 100%;
    display: flex;
    justify-content: center;
    align-items: flex-start;
    padding-top: 0;
  }

  /* Outer drop-shadow wrapper (plenty of room inside 560x264 canvas -> zero shadow clipping) */
  .notch-shadow {
    position: relative;
    display: flex;
    justify-content: center;
    filter:
      drop-shadow(0 12px 18px rgba(0, 0, 0, 0.62))
      drop-shadow(0 3px 7px rgba(0, 0, 0, 0.44));
  }

  /* Unified Sculpted Notch Surface (Width includes 16px left + 16px right concave ears!) */
  .notch {
    position: relative;
    width: 344px;   /* 312px inner body + 2*16px sculpted concave top ears */
    height: 42px;
    background:
      linear-gradient(176deg, rgba(28, 31, 43, 0.985) 0%, rgba(18, 20, 30, 0.99) 55%, rgba(12, 14, 21, 0.995) 100%);
    clip-path: url(#notchClip);
    overflow: hidden;
    cursor: pointer;
    transition:
      width 380ms var(--ease-spring),
      height 380ms var(--ease-spring);
  }
  .notch.expanded {
    width: 438px;   /* 406px inner body + 2*16px sculpted concave top ears */
    height: 188px;
    cursor: default;
  }

  /* Continuous Specular SVG Rim Overlay */
  .rim-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 7;
  }

  /* iOS 26 Chromatic Optical Refraction Orbs (flow seamlessly into ears!) */
  .refract-left, .refract-right {
    position: absolute;
    pointer-events: none;
    border-radius: 50%;
    filter: blur(28px);
    transition: opacity 420ms ease, transform 500ms ease;
    z-index: 0;
  }
  .refract-left {
    width: 225px; height: 155px;
    left: -22px; top: -28px;
    background: radial-gradient(circle, rgba(var(--p-rgb), 0.34) 0%, rgba(var(--m-rgb), 0.13) 56%, transparent 76%);
    opacity: 0.72;
  }
  .refract-right {
    width: 230px; height: 165px;
    right: -28px; bottom: -38px;
    background: radial-gradient(circle, rgba(var(--c-rgb), 0.32) 0%, rgba(var(--m-rgb), 0.12) 56%, transparent 76%);
    opacity: 0.68;
  }
  .notch.expanded .refract-left { opacity: 0.94; transform: translate(10px, 10px) scale(1.06); }
  .notch.expanded .refract-right { opacity: 0.92; transform: translate(-10px, -6px) scale(1.08); }

  /* Subtle Recessed Top Hardware Lens Silhouette (Concept B detail) */
  .sensor-pill {
    position: absolute;
    top: 0;
    left: 50%;
    transform: translateX(-50%);
    width: 82px;
    height: 9px;
    border-radius: 0 0 6px 6px;
    background: rgba(4, 5, 9, 0.62);
    box-shadow: inset 0 -1px 0 rgba(255, 255, 255, 0.06);
    opacity: 0;
    transition: opacity 260ms ease;
    pointer-events: none;
    z-index: 4;
  }
  .notch.expanded .sensor-pill { opacity: 1; }

  /* Shared Morphing HD Artwork (offset +16px horizontally for left concave ear) */
  .artwork-box {
    position: absolute;
    left: 30px; /* 16px ear + 14px inner padding */
    top: 7px;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    overflow: hidden;
    z-index: 4;
    background: linear-gradient(135deg, rgb(var(--c-rgb)), rgb(var(--p-rgb)));
    box-shadow:
      0 2px 8px rgba(0, 0, 0, 0.52),
      0 0 14px rgba(var(--p-rgb), 0.32),
      inset 0 0 0 1px rgba(255, 255, 255, 0.25);
    cursor: pointer;
    transition:
      left 380ms var(--ease-spring),
      top 380ms var(--ease-spring),
      width 380ms var(--ease-spring),
      height 380ms var(--ease-spring),
      border-radius 380ms var(--ease-smooth),
      box-shadow 380ms ease,
      transform 180ms ease;
  }
  .notch.expanded .artwork-box {
    left: 36px; /* 16px ear + 20px inner padding */
    top: 20px;
    width: 56px;
    height: 56px;
    border-radius: 14px;
    box-shadow:
      0 10px 24px -4px rgba(0, 0, 0, 0.7),
      0 0 24px -4px rgba(var(--p-rgb), 0.44),
      inset 0 0 0 1px rgba(255, 255, 255, 0.28);
  }
  .notch.expanded .artwork-box:hover { transform: scale(1.04); }
  .artwork-box img {
    width: 100%; height: 100%; object-fit: cover; display: block;
    opacity: 0; transition: opacity 220ms ease;
  }
  .artwork-box img.loaded { opacity: 1; }

  /* ================= 01. RESTING COMPACT LAYER ================= */
  .compact-layer {
    position: relative;
    z-index: 3;
    width: 100%;
    height: 42px;
    display: flex;
    align-items: center;
    padding: 0 31px 3px 64px; /* +16px left & right ear offset */
    opacity: 1;
    transform: translateY(0) scale(1);
    transition: opacity 170ms ease, transform 230ms var(--ease-smooth);
  }
  .notch.expanded .compact-layer {
    opacity: 0;
    pointer-events: none;
    transform: translateY(-4px) scale(0.97);
  }
  .compact-meta {
    flex: 1;
    min-width: 0;
    text-align: center;
    padding: 0 8px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 12.5px;
    letter-spacing: -0.01em;
    color: rgba(226, 231, 244, 0.74);
  }
  .compact-meta strong { font-weight: 650; color: #FFFFFF; }
  .compact-meta .sep { margin: 0 4px; color: rgba(255, 255, 255, 0.44); }

  .mini-spectrum {
    display: flex;
    align-items: center;
    gap: 2.6px;
    height: 18px;
    flex-shrink: 0;
  }
  .mini-spectrum span {
    display: block;
    width: 2.5px;
    height: 4px;
    border-radius: 999px;
    transition: height 85ms linear;
  }
  .mini-spectrum span:nth-child(1) { background: rgb(var(--p-rgb)); }
  .mini-spectrum span:nth-child(2) { background: color-mix(in srgb, rgb(var(--p-rgb)) 72%, rgb(var(--c-rgb))); }
  .mini-spectrum span:nth-child(3) { background: color-mix(in srgb, rgb(var(--p-rgb)) 48%, rgb(var(--c-rgb))); }
  .mini-spectrum span:nth-child(4) { background: color-mix(in srgb, rgb(var(--p-rgb)) 24%, rgb(var(--c-rgb))); }
  .mini-spectrum span:nth-child(5) { background: rgb(var(--c-rgb)); }

  .compact-progress-track {
    position: absolute;
    left: 36px;  /* 16px ear + 20px */
    right: 36px;
    bottom: 4.8px;
    height: 2.2px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.14);
    overflow: hidden;
  }
  .compact-progress-fill {
    height: 100%;
    width: 0%;
    border-radius: 999px;
    background: linear-gradient(90deg, rgb(var(--c-rgb)) 0%, rgb(var(--m-rgb)) 52%, rgb(var(--p-rgb)) 100%);
    box-shadow: 0 0 8px rgba(var(--p-rgb), 0.72);
    transition: width 180ms linear;
  }

  /* ================= 02. HOVER-EXPANDED LIQUID GLASS CARD LAYER ================= */
  .expanded-layer {
    position: absolute;
    inset: 0;
    z-index: 3;
    padding: 20px 36px 15px 36px; /* 16px ear + 20px inner padding on left & right */
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    opacity: 0;
    pointer-events: none;
    transform: translateY(6px) scale(0.975);
    transition:
      opacity 220ms ease 40ms,
      transform 330ms var(--ease-spring) 20ms;
  }
  .notch.expanded .expanded-layer {
    opacity: 1;
    pointer-events: auto;
    transform: translateY(0) scale(1);
  }

  .exp-header {
    padding-left: 69px;
    min-height: 56px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 3px;
  }
  .exp-title-line {
    font-size: 15.5px;
    line-height: 1.2;
    letter-spacing: -0.02em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: rgba(232, 236, 248, 0.80);
  }
  .exp-title-line strong { font-weight: 700; color: #FFFFFF; }
  .exp-title-line .sep { margin: 0 5px; font-weight: 300; color: rgba(255, 255, 255, 0.46); }
  .exp-lyric-line {
    font-size: 12.2px;
    line-height: 1.3;
    font-weight: 450;
    color: rgba(208, 214, 232, 0.78);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .waveform-wrap {
    position: relative;
    width: 100%;
    height: 40px;
    display: flex;
    align-items: center;
    cursor: ew-resize;
  }
  #waveCanvas { width: 100%; height: 40px; display: block; }

  .controls-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: 1px;
  }
  .cluster-left, .cluster-center, .cluster-right { display: flex; align-items: center; }
  .cluster-left { gap: 9px; width: 78px; }
  .cluster-center { gap: 12px; justify-content: center; }
  .cluster-right { gap: 9px; width: 78px; justify-content: flex-end; }

  .frosted-btn {
    appearance: none;
    border: none;
    outline: none;
    width: 33px;
    height: 33px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    color: rgba(242, 245, 255, 0.88);
    background: linear-gradient(180deg, rgba(255, 255, 255, 0.14) 0%, rgba(255, 255, 255, 0.05) 100%);
    box-shadow:
      inset 0 1px 0.5px rgba(255, 255, 255, 0.32),
      inset 0 0 0 1px rgba(255, 255, 255, 0.16),
      0 4px 10px rgba(0, 0, 0, 0.3);
    transition: transform 150ms var(--ease-smooth), background 150ms ease, box-shadow 150ms ease, color 150ms ease;
  }
  .frosted-btn.transport-side { width: 36px; height: 36px; }
  .frosted-btn:hover {
    color: #FFFFFF;
    background: linear-gradient(180deg, rgba(255, 255, 255, 0.23) 0%, rgba(255, 255, 255, 0.10) 100%);
    box-shadow:
      inset 0 1px 0.5px rgba(255, 255, 255, 0.45),
      inset 0 0 0 1px rgba(255, 255, 255, 0.26),
      0 6px 14px rgba(0, 0, 0, 0.38);
    transform: translateY(-0.5px) scale(1.04);
  }
  .frosted-btn:active { transform: scale(0.92); }
  .frosted-btn.fav-active {
    color: rgb(var(--p-rgb));
    background: linear-gradient(180deg, rgba(var(--p-rgb), 0.26) 0%, rgba(var(--p-rgb), 0.11) 100%);
    box-shadow:
      inset 0 1px 0.5px rgba(255, 255, 255, 0.34),
      inset 0 0 0 1px rgba(var(--p-rgb), 0.46),
      0 0 14px rgba(var(--p-rgb), 0.3);
  }

  .play-btn {
    appearance: none;
    border: none;
    outline: none;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    color: #12141E;
    background: radial-gradient(circle at 50% 28%, #FFFFFF 0%, #EEF1F8 72%, #DCE2F0 100%);
    box-shadow:
      0 0 20px rgba(255, 255, 255, 0.46),
      0 0 36px rgba(var(--c-rgb), 0.30),
      0 6px 16px rgba(0, 0, 0, 0.46),
      inset 0 1.5px 1px #FFFFFF;
    transition: transform 160ms var(--ease-spring), box-shadow 180ms ease;
  }
  .play-btn:hover {
    transform: scale(1.06);
    box-shadow:
      0 0 26px rgba(255, 255, 255, 0.64),
      0 0 44px rgba(var(--p-rgb), 0.38),
      0 8px 20px rgba(0, 0, 0, 0.52),
      inset 0 1.5px 1px #FFFFFF;
  }
  .play-btn:active { transform: scale(0.92); }

  .vol-hud {
    position: absolute;
    top: 8px;
    right: 32px;
    z-index: 8;
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 4px 10px;
    border-radius: 999px;
    background: rgba(12, 14, 22, 0.90);
    border: 1px solid rgba(255, 255, 255, 0.22);
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.52);
    font-size: 11px;
    font-weight: 650;
    color: #FFFFFF;
    opacity: 0;
    transform: translateY(-4px) scale(0.95);
    pointer-events: none;
    transition: opacity 160ms ease, transform 180ms var(--ease-smooth);
  }
  .vol-hud.visible { opacity: 1; transform: translateY(0) scale(1); }
  .vol-bar { width: 54px; height: 3px; border-radius: 999px; background: rgba(255, 255, 255, 0.18); overflow: hidden; }
  .vol-bar-fill { height: 100%; width: 78%; border-radius: 999px; background: linear-gradient(90deg, rgb(var(--c-rgb)), rgb(var(--p-rgb))); }
</style>
</head>
<body>
  <!-- Dynamic Unified SVG ClipPath (zero seam between concave ears & glass prism body) -->
  <svg width='0' height='0' style='position:absolute'>
    <defs>
      <clipPath id='notchClip' clipPathUnits='userSpaceOnUse'>
        <path id='clipPathD' d='M0,0 L344,0 A16,16 0 0,0 328,16 L328,23 A19,19 0 0,1 309,42 L35,42 A19,19 0 0,1 16,23 L16,16 A16,16 0 0,0 0,0 Z'/>
      </clipPath>
    </defs>
  </svg>

  <div class='stage'>
    <div class='notch-shadow'>
      <div class='notch' id='notch'>
        <div class='refract-left'></div>
        <div class='refract-right'></div>
        <div class='sensor-pill'></div>

        <!-- Continuous Specular 1px Glass Bevel tracing concave ears + bottom curve (zero top border!) -->
        <svg class='rim-svg' id='rimSvg'>
          <defs>
            <linearGradient id='rimGrad' x1='0' y1='0' x2='0' y2='1'>
              <stop offset='0%' stop-color='#FFFFFF' stop-opacity='0'/>
              <stop offset='24%' stop-color='#F2F5FF' stop-opacity='0.18'/>
              <stop offset='82%' stop-color='#FFFFFF' stop-opacity='0.30'/>
              <stop offset='100%' stop-color='#FFFFFF' stop-opacity='0.40'/>
            </linearGradient>
          </defs>
          <path id='rimPathD' fill='none' stroke='url(#rimGrad)' stroke-width='1.15'/>
        </svg>

        <!-- Shared Morphing HD Artwork -->
        <div class='artwork-box' id='artBox' title='Ouvrir TeleMusic'>
          <img id='artImg' alt=''/>
        </div>

        <!-- Volume Wheel HUD -->
        <div class='vol-hud' id='volHud'>
          <div class='vol-bar'><div class='vol-bar-fill' id='volFill'></div></div>
          <span id='volText'>78%</span>
        </div>

        <!-- 01. Resting Glass Notch -->
        <div class='compact-layer' id='compactLayer'>
          <div class='compact-meta'>
            <strong id='cTitle'>TeleMusic</strong><span class='sep' id='cSep'>—</span><span id='cArtist'>Sound in Glass</span>
          </div>
          <div class='mini-spectrum' id='miniSpec'>
            <span></span><span></span><span></span><span></span><span></span>
          </div>
          <div class='compact-progress-track'>
            <div class='compact-progress-fill' id='cProg'></div>
          </div>
        </div>

        <!-- 02. Hover-Expanded Liquid Glass Card -->
        <div class='expanded-layer' id='expandedLayer'>
          <div class='exp-header'>
            <div class='exp-title-line'>
              <strong id='eTitle'>TeleMusic</strong><span class='sep' id='eSep'>—</span><span id='eArtist'>Sound in Glass</span>
            </div>
            <div class='exp-lyric-line' id='eLyric'>Sound in Glass</div>
          </div>

          <div class='waveform-wrap' id='waveWrap'>
            <canvas id='waveCanvas'></canvas>
          </div>

          <div class='controls-row'>
            <div class='cluster-left'>
              <button type='button' class='frosted-btn' id='btnFav' title='Favori'>
                <svg width='15' height='15' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2.1' stroke-linecap='round' stroke-linejoin='round'>
                  <path id='heartPath' d='M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z'/>
                </svg>
              </button>
              <button type='button' class='frosted-btn' id='btnQueue' title='Bibliothèque & File'>
                <svg width='15' height='15' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2.1' stroke-linecap='round' stroke-linejoin='round'>
                  <line x1='8' y1='6' x2='21' y2='6'/><line x1='8' y1='12' x2='21' y2='12'/><line x1='8' y1='18' x2='21' y2='18'/>
                  <line x1='3' y1='6' x2='3.01' y2='6'/><line x1='3' y1='12' x2='3.01' y2='12'/><line x1='3' y1='18' x2='3.01' y2='18'/>
                </svg>
              </button>
            </div>

            <div class='cluster-center'>
              <button type='button' class='frosted-btn transport-side' id='btnPrev' title='Précédent'>
                <svg width='15' height='15' viewBox='0 0 24 24' fill='currentColor' stroke='currentColor' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'>
                  <polygon points='19 20 9 12 19 4 19 20'/><line x1='5' y1='19' x2='5' y2='5' stroke-width='2.4'/>
                </svg>
              </button>
              <button type='button' class='play-btn' id='btnPlay' title='Lecture / Pause'>
                <svg id='iconPlay' width='17' height='17' viewBox='0 0 24 24' fill='currentColor' style='transform:translateX(1px)'>
                  <path d='M6 4.8C6 3.9 7 3.35 7.76 3.82L19.4 10.98C20.13 11.43 20.13 12.57 19.4 13.02L7.76 20.18C7 20.65 6 20.1 6 19.2V4.8Z'/>
                </svg>
                <svg id='iconPause' width='17' height='17' viewBox='0 0 24 24' fill='currentColor' style='display:none'>
                  <rect x='6' y='4.5' width='4.4' height='15' rx='2'/><rect x='13.6' y='4.5' width='4.4' height='15' rx='2'/>
                </svg>
              </button>
              <button type='button' class='frosted-btn transport-side' id='btnNext' title='Suivant'>
                <svg width='15' height='15' viewBox='0 0 24 24' fill='currentColor' stroke='currentColor' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'>
                  <polygon points='5 4 15 12 5 20 5 4'/><line x1='19' y1='5' x2='19' y2='19' stroke-width='2.4'/>
                </svg>
              </button>
            </div>

            <div class='cluster-right'>
              <button type='button' class='frosted-btn' id='btnExpand' title='Lecteur immersif'>
                <svg width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2.1' stroke-linecap='round' stroke-linejoin='round'>
                  <polyline points='15 3 21 3 21 9'/><polyline points='9 21 3 21 3 15'/>
                  <line x1='21' y1='3' x2='14' y2='10'/><line x1='3' y1='21' x2='10' y2='14'/>
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

<script>
(() => {
  const host = window.chrome && window.chrome.webview;
  const send = (m) => { if (host) host.postMessage(m); };

  const notch = document.getElementById('notch');
  const clipPathD = document.getElementById('clipPathD');
  const rimPathD = document.getElementById('rimPathD');
  const artBox = document.getElementById('artBox');
  const artImg = document.getElementById('artImg');
  const cTitle = document.getElementById('cTitle');
  const cArtist = document.getElementById('cArtist');
  const cSep = document.getElementById('cSep');
  const cProg = document.getElementById('cProg');
  const eTitle = document.getElementById('eTitle');
  const eArtist = document.getElementById('eArtist');
  const eSep = document.getElementById('eSep');
  const eLyric = document.getElementById('eLyric');
  const miniBars = [...document.querySelectorAll('#miniSpec span')];
  const btnFav = document.getElementById('btnFav');
  const heartPath = document.getElementById('heartPath');
  const btnPlay = document.getElementById('btnPlay');
  const iconPlay = document.getElementById('iconPlay');
  const iconPause = document.getElementById('iconPause');
  const waveWrap = document.getElementById('waveWrap');
  const canvas = document.getElementById('waveCanvas');
  const ctx = canvas.getContext('2d');
  const volHud = document.getElementById('volHud');
  const volFill = document.getElementById('volFill');
  const volText = document.getElementById('volText');

  let state = {
    title: 'TeleMusic',
    artist: 'Sound in Glass',
    album: '',
    lyric: '',
    favorite: false,
    volume: 78,
    playing: false,
    position: 0,
    duration: 0,
    waveform: [],
    pRgb: [244, 134, 118],
    cRgb: [148, 108, 236],
  };
  let lastSyncTs = performance.now();
  let specTarget = [0, 0, 0, 0, 0];
  let specSmooth = [0, 0, 0, 0, 0];
  let expanded = false;
  let scrubbing = false;
  let hoverTimer = 0;
  let leaveTimer = 0;
  let volTimer = 0;
  let lastW = 0, lastH = 0;

  function syncSculptedGeometry() {
    const rect = notch.getBoundingClientRect();
    const W = rect.width, H = rect.height;
    if (Math.abs(W - lastW) < 0.15 && Math.abs(H - lastH) < 0.15) return;
    lastW = W; lastH = H;
    const ear = 16;
    const t = Math.max(0, Math.min(1, (H - 42) / (188 - 42)));
    const r = Math.min(H - ear - 1, 18.5 + t * 9.5);

    const clip = `M 0,0 L ${W.toFixed(2)},0 A ${ear},${ear} 0 0,0 ${(W - ear).toFixed(2)},${ear} L ${(W - ear).toFixed(2)},${(H - r).toFixed(2)} A ${r.toFixed(2)},${r.toFixed(2)} 0 0,1 ${(W - ear - r).toFixed(2)},${H.toFixed(2)} L ${(ear + r).toFixed(2)},${H.toFixed(2)} A ${r.toFixed(2)},${r.toFixed(2)} 0 0,1 ${ear},${(H - r).toFixed(2)} L ${ear},${ear} A ${ear},${ear} 0 0,0 0,0 Z`;
    clipPathD.setAttribute('d', clip);

    // Inset 0.55px open contour (no top edge line at y=0!)
    const ins = 0.55;
    const ri = Math.max(2, r - ins);
    const rim = `M 0.5,0.2 A ${ear},${ear} 0 0,1 ${(ear + ins).toFixed(2)},${ear.toFixed(2)} L ${(ear + ins).toFixed(2)},${(H - r).toFixed(2)} A ${ri.toFixed(2)},${ri.toFixed(2)} 0 0,0 ${(ear + r).toFixed(2)},${(H - ins).toFixed(2)} L ${(W - ear - r).toFixed(2)},${(H - ins).toFixed(2)} A ${ri.toFixed(2)},${ri.toFixed(2)} 0 0,0 ${(W - ear - ins).toFixed(2)},${(H - r).toFixed(2)} L ${(W - ear - ins).toFixed(2)},${ear.toFixed(2)} A ${ear},${ear} 0 0,1 ${(W - 0.5).toFixed(2)},0.2`;
    rimPathD.setAttribute('d', rim);
  }

  function hexToRgb(hex, fallback) {
    if (!hex || hex.length !== 6) return fallback;
    const n = parseInt(hex, 16);
    if (Number.isNaN(n)) return fallback;
    const boost = (v, add) => Math.min(255, Math.round(v * 0.8 + add));
    return [boost((n >> 16) & 255, 52), boost((n >> 8) & 255, 46), boost(n & 255, 56)];
  }

  function applyPalette(pHex, cHex) {
    const p = hexToRgb(pHex, [244, 134, 118]);
    let c = hexToRgb(cHex, [148, 108, 236]);
    if (Math.abs(p[0] - c[0]) + Math.abs(p[2] - c[2]) < 65) {
      c = [Math.min(255, Math.round(p[2] * 0.55 + 96)), Math.min(255, Math.round(p[1] * 0.5 + 78)), Math.min(255, Math.round(p[0] * 0.58 + 138))];
    }
    state.pRgb = p;
    state.cRgb = c;
    const m = [Math.round((p[0] + c[0]) * 0.5), Math.round((p[1] + c[1]) * 0.46), Math.round((p[2] + c[2]) * 0.54)];
    const root = document.documentElement.style;
    root.setProperty('--p-rgb', p.join(', '));
    root.setProperty('--c-rgb', c.join(', '));
    root.setProperty('--m-rgb', m.join(', '));
  }

  function setExpanded(open) {
    if (expanded === open) return;
    expanded = open;
    notch.classList.toggle('expanded', expanded);
    send(expanded ? 'ui:expand' : 'ui:collapse');
  }

  notch.addEventListener('pointerenter', () => {
    clearTimeout(leaveTimer);
    if (!expanded) {
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => setExpanded(true), 60);
    }
  });

  notch.addEventListener('pointerleave', () => {
    clearTimeout(hoverTimer);
    if (expanded && !scrubbing) {
      clearTimeout(leaveTimer);
      leaveTimer = setTimeout(() => setExpanded(false), 290);
    }
  });

  notch.addEventListener('click', () => { if (!expanded) setExpanded(true); });

  artBox.addEventListener('click', (e) => {
    e.stopPropagation();
    if (expanded) send('cmd:restore');
    else setExpanded(true);
  });

  notch.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    send('cmd:restore');
  });

  notch.addEventListener('wheel', (e) => {
    e.preventDefault();
    const step = e.deltaY < 0 ? 5 : -5;
    state.volume = Math.max(0, Math.min(100, state.volume + step));
    volFill.style.width = state.volume + '%';
    volText.textContent = state.volume + '%';
    volHud.classList.add('visible');
    clearTimeout(volTimer);
    volTimer = setTimeout(() => volHud.classList.remove('visible'), 1150);
    send('cmd:volume:' + (step / 100).toFixed(2));
  }, { passive: false });

  document.getElementById('btnFav').addEventListener('click', (e) => {
    e.stopPropagation();
    state.favorite = !state.favorite;
    syncFavUI();
    send('cmd:favorite');
  });
  document.getElementById('btnQueue').addEventListener('click', (e) => { e.stopPropagation(); send('cmd:queue'); });
  document.getElementById('btnPrev').addEventListener('click', (e) => { e.stopPropagation(); send('cmd:prev'); });
  btnPlay.addEventListener('click', (e) => { e.stopPropagation(); send('cmd:toggle'); });
  document.getElementById('btnNext').addEventListener('click', (e) => { e.stopPropagation(); send('cmd:next'); });
  document.getElementById('btnExpand').addEventListener('click', (e) => { e.stopPropagation(); send('cmd:immersive'); });

  function scrubToEvent(e, commit) {
    if (state.duration <= 0) return;
    const r = waveWrap.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
    state.position = ratio * state.duration;
    lastSyncTs = performance.now();
    if (commit) send('cmd:seek:' + state.position.toFixed(3));
  }
  waveWrap.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    scrubbing = true;
    waveWrap.setPointerCapture(e.pointerId);
    send('ui:drag:start');
    scrubToEvent(e, false);
  });
  waveWrap.addEventListener('pointermove', (e) => { if (scrubbing) scrubToEvent(e, false); });
  const endScrub = (e) => {
    if (!scrubbing) return;
    scrubbing = false;
    scrubToEvent(e, true);
    send('ui:drag:end');
  };
  waveWrap.addEventListener('pointerup', endScrub);
  waveWrap.addEventListener('pointercancel', endScrub);

  function syncFavUI() {
    btnFav.classList.toggle('fav-active', state.favorite);
    heartPath.setAttribute('fill', state.favorite ? 'currentColor' : 'none');
  }

  function syncTextUI() {
    const t = state.title || 'TeleMusic';
    const a = state.artist || '';
    cTitle.textContent = t;
    cArtist.textContent = a;
    cSep.style.display = a ? 'inline' : 'none';
    eTitle.textContent = t;
    eArtist.textContent = a;
    eSep.style.display = a ? 'inline' : 'none';

    const sub = state.lyric || state.album || 'Sound in Glass';
    if (eLyric.textContent !== sub) eLyric.textContent = sub;

    iconPlay.style.display = state.playing ? 'none' : 'block';
    iconPause.style.display = state.playing ? 'block' : 'none';
    syncFavUI();
  }

  function liveProgress() {
    if (state.duration <= 0) return 0;
    const elapsed = state.playing && !scrubbing ? (performance.now() - lastSyncTs) / 1000 : 0;
    const cur = Math.max(0, Math.min(state.duration, state.position + elapsed));
    return cur / state.duration;
  }

  function tickFrame() {
    syncSculptedGeometry();

    const dpr = window.devicePixelRatio || 1;
    const w = 366, h = 40;
    const tw = Math.round(w * dpr), th = Math.round(h * dpr);
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const prog = liveProgress();
    cProg.style.width = (prog * 100).toFixed(2) + '%';

    for (let i = 0; i < 5; i++) {
      const target = state.playing ? specTarget[i] : 0;
      specSmooth[i] += (target - specSmooth[i]) * 0.28;
      miniBars[i].style.height = (3.5 + specSmooth[i] * 13).toFixed(1) + 'px';
    }

    if (expanded || lastH > 55) {
      const bars = 62;
      const pad = 4;
      const span = w - pad * 2;
      const step = span / bars;
      const barW = 2.2;
      const cy = h * 0.5;
      const playX = pad + span * prog;

      const [pr, pg, pb] = state.pRgb;
      const [cr, cg, cb] = state.cRgb;
      const grad = ctx.createLinearGradient(pad, cy, w - pad, cy);
      grad.addColorStop(0, `rgb(${cr},${cg},${cb})`);
      grad.addColorStop(0.52, `rgb(${Math.round((cr+pr)*0.52)},${Math.round((cg+pg)*0.45)},${Math.round((cb+pb)*0.55)})`);
      grad.addColorStop(1, `rgb(${pr},${pg},${pb})`);

      ctx.lineCap = 'round';
      ctx.lineWidth = barW;

      for (let i = 0; i < bars; i++) {
        const t = i / (bars - 1);
        const x = pad + (i + 0.5) * step;
        let amp;
        if (state.waveform && state.waveform.length > 0) {
          const idx = Math.min(state.waveform.length - 1, Math.floor(t * state.waveform.length));
          amp = Math.max(0.14, Math.min(1, Number(state.waveform[idx]) || 0.2));
        } else {
          amp = 0.22 + 0.62 * Math.abs(Math.sin(i * 0.38 + 0.7) * Math.cos(i * 0.16));
        }
        if (state.playing) {
          const sIdx = Math.min(4, Math.floor(t * 5));
          amp = Math.min(1, amp * 0.78 + specSmooth[sIdx] * 0.30);
        }
        const bh = 4 + amp * 24;
        ctx.strokeStyle = x <= playX ? grad : 'rgba(235, 240, 255, 0.22)';
        ctx.beginPath();
        ctx.moveTo(x, cy - bh * 0.5);
        ctx.lineTo(x, cy + bh * 0.5);
        ctx.stroke();
      }

      const glow = ctx.createRadialGradient(playX, cy, 0, playX, cy, 15);
      glow.addColorStop(0, `rgba(${pr},${pg},${pb},0.55)`);
      glow.addColorStop(1, `rgba(${pr},${pg},${pb},0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(playX, cy, 15, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.shadowColor = 'rgba(255, 230, 220, 0.92)';
      ctx.shadowBlur = 8;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = scrubbing ? 2.4 : 2.0;
      ctx.beginPath();
      ctx.moveTo(playX, cy - 16);
      ctx.lineTo(playX, cy + 16);
      ctx.stroke();
      ctx.restore();
    }

    requestAnimationFrame(tickFrame);
  }
  requestAnimationFrame(tickFrame);

  if (host) {
    host.addEventListener('message', (ev) => {
      const raw = ev.data;
      if (typeof raw !== 'string') return;
      if (raw === 'host:hover:in') { clearTimeout(leaveTimer); setExpanded(true); return; }
      if (raw === 'host:hover:out') { if (!scrubbing) setExpanded(false); return; }
      if (raw.startsWith('spectrum:')) {
        const parts = raw.slice(9).split(',');
        if (parts.length === 5) {
          for (let i = 0; i < 5; i++) specTarget[i] = Math.max(0, Math.min(1, (parseInt(parts[i], 10) || 0) / 255));
        }
        return;
      }
      if (raw.startsWith('art:')) {
        const url = raw.slice(4);
        if (!url) {
          artImg.classList.remove('loaded');
          artImg.removeAttribute('src');
        } else {
          artImg.onload = () => artImg.classList.add('loaded');
          artImg.src = url;
        }
        return;
      }
      if (raw.startsWith('state:')) {
        try {
          const d = JSON.parse(raw.slice(6));
          state.title = d.title || 'TeleMusic';
          state.artist = d.artist || 'Sound in Glass';
          state.album = d.album || '';
          state.lyric = d.lyric || '';
          state.favorite = Boolean(d.favorite);
          if (typeof d.volume === 'number') state.volume = d.volume;
          state.playing = Boolean(d.playing);
          if (!scrubbing && typeof d.position === 'number') {
            state.position = d.position;
            lastSyncTs = performance.now();
          }
          if (typeof d.duration === 'number') state.duration = d.duration;
          if (Array.isArray(d.waveform)) state.waveform = d.waveform;
          if (d.primaryHex || d.coolHex) applyPalette(d.primaryHex, d.coolHex);
          syncTextUI();
        } catch {}
      }
    });
  }
})();
</script>
</body>
</html>";
    }
}

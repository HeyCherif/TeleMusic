using System;
using System.IO;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Diagnostics;
using System.Net;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

static class Program {
    [STAThread] static void Main() {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        try {
            string data=PortablePaths.SelectData(Environment.GetCommandLineArgs());
            if(data==null)return;NativeLocale.Load(data,Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"..")));
            string key=PortablePaths.MutexKey(data);
            using(var mutex=new System.Threading.Mutex(false,key)){
                bool owned=false;try{try{owned=mutex.WaitOne(0);}catch(System.Threading.AbandonedMutexException){owned=true;}
                if(!owned){MessageBox.Show(NativeLocale.T("TeleMusic utilise déjà ce dossier."));return;}
                PortablePaths.Data=data;Application.Run(new MusicWindow());
                }finally{if(owned)mutex.ReleaseMutex();}
            }
        }catch(Exception ex){MessageBox.Show(ex.Message,"TeleMusic");}
    }
}
class Splash : Form {
    protected override bool ShowWithoutActivation {get{return true;}}
    protected override CreateParams CreateParams {
        get{var cp=base.CreateParams;cp.ExStyle|=0x08000000;return cp;}
    }
    readonly Timer timer = new Timer { Interval=24 };
    readonly Stopwatch clock = Stopwatch.StartNew();
    public string Message=NativeLocale.T("Initialisation de TeleMusic");
    bool paused=false;
    public void SetPaused(bool value){paused=value;if(value||!Visible)timer.Stop();else if(animate)timer.Start();}
    public void SetPhase(string value){Message=value;Invalidate();}
    public void SetError(string value){Message=value;timer.Stop();clock.Stop();Invalidate();}
    public Splash() {
        DoubleBuffered=true;ShowInTaskbar=false;FormBorderStyle=FormBorderStyle.None;
        AutoScaleMode=AutoScaleMode.None;StartPosition=FormStartPosition.Manual;
        BackColor=Color.FromArgb(22,24,37);
        // A layered, non-activating window keeps the compositor underneath painting.
        Opacity=.998;
        timer.Tick+=(s,e)=>Invalidate();
    }
    protected override void OnVisibleChanged(EventArgs e){base.OnVisibleChanged(e);if(Visible&&!paused&&animate)timer.Start();else timer.Stop();}
    Bitmap backdrop;
    float snapshotTime=-1;
    readonly bool animate=SystemInformation.IsMenuAnimationEnabled && !SystemInformation.HighContrast;
    protected override void Dispose(bool disposing) {
        if(disposing){timer.Dispose();if(backdrop!=null)backdrop.Dispose();}
        base.Dispose(disposing);
    }
    protected override void OnSizeChanged(EventArgs e){
        if(backdrop!=null){backdrop.Dispose();backdrop=null;}
        base.OnSizeChanged(e);
    }
    static void Glow(Graphics g,float x,float y,float w,float h,Color color){
        using(var shape=new GraphicsPath()){
            shape.AddEllipse(x-w/2,y-h/2,w,h);
            using(var brush=new PathGradientBrush(shape)){
                brush.CenterColor=color;
                brush.SurroundColors=new[]{Color.FromArgb(0,color)};
                brush.FocusScales=new PointF(.03f,.03f);
                g.FillPath(brush,shape);
            }
        }
    }
    readonly LaunchPalette palette=new LaunchPalette();
    Bitmap BackgroundFrame(){
        return backdrop??(backdrop=palette.Draw(Width,Height));
    }
    Color Tint(Color neutral,double strength){
        return LaunchPalette.Mix(neutral,palette.Accent,strength);
    }
    float ScaleFactor {get{return Math.Max(.1f,Math.Min(Math.Min(Width/850f,Height/620f),DeviceDpi/96f));}}
    void PaintMark(Graphics g,float t){
        g.SmoothingMode=SmoothingMode.AntiAlias;
        float p=animate?Math.Min(1,t/.52f):1;
        p=1-(float)Math.Pow(1-p,3);
        g.TranslateTransform(80,80);g.ScaleTransform(.82f+.18f*p,.82f+.18f*p);
        Glow(g,0,0,158,158,Color.FromArgb((int)(90*p),palette.Accent));
        var rect=new RectangleF(-46,-46,92,92);
        using(var path=Rounded(rect,27))
        using(var glass=new LinearGradientBrush(rect,Color.FromArgb(158,161,209),Color.FromArgb(43,42,69),64f))
        using(var edge=new LinearGradientBrush(rect,Color.FromArgb(230,248,255,255),Color.FromArgb(60,212,197,255),65f))
        using(var pen=new Pen(edge,1.3f)){
            glass.InterpolationColors=new ColorBlend{
                Colors=new[]{Tint(Color.White,.48),Tint(Color.FromArgb(50,50,53),.54),Tint(Color.FromArgb(18,19,23),.26),Tint(Color.FromArgb(39,40,45),.38)},
                Positions=new[]{0f,.32f,.78f,1f}};
            g.FillPath(glass,path);g.DrawPath(pen,path);
            var state=g.Save();g.SetClip(path);
            var band=new RectangleF(-185+((t*.35f)%1)*370,-80,96,160);
            using(var light=new LinearGradientBrush(band,Color.Transparent,Color.White,0f)){
                light.InterpolationColors=new ColorBlend{Colors=new[]{Color.Transparent,Color.FromArgb(29,250,250,255),Color.Transparent},Positions=new[]{0f,.5f,1f}};
                g.RotateTransform(24);g.FillRectangle(light,band);
            }
            g.Restore(state);
        }
        float[] bars={.35f,.66f,1,.66f,.35f};
        using(var pen=new Pen(Color.FromArgb((int)(255*p),248,245,255),5.3f)){
            pen.StartCap=pen.EndCap=LineCap.Round;
            for(int i=0;i<5;i++){
                float h=bars[i]*24*p*(1+.12f*(float)Math.Sin(t*4+i*.85f));
                g.DrawLine(pen,(i-2)*11,-h,(i-2)*11,h);
            }
        }
    }
    void PaintLabel(Graphics g,float t){
        g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
        float p=animate?Math.Min(1,Math.Max(0,(t-.10f)/.43f)):1;
        g.TranslateTransform(0,6*(1-p));
        using(var fmt=new StringFormat{Alignment=StringAlignment.Center,LineAlignment=StringAlignment.Center})
        using(var title=new Font("Segoe UI",34,FontStyle.Bold,GraphicsUnit.Pixel))
        using(var sub=new Font("Segoe UI",16,FontStyle.Regular,GraphicsUnit.Pixel))
        using(var status=new Font("Segoe UI",12,FontStyle.Regular,GraphicsUnit.Pixel))
        using(var white=new SolidBrush(Color.FromArgb((int)(255*p),250,249,255)))
        using(var silver=new SolidBrush(Color.FromArgb((int)(226*p),Tint(Color.White,.22)))){
            g.DrawString("TeleMusic",title,white,new RectangleF(0,0,540,50),fmt);
            g.DrawString("Sound in Glass",sub,silver,new RectangleF(0,50,540,28),fmt);
            g.DrawString(Message,status,silver,new RectangleF(0,128,540,42),fmt);
        }
        using(var line=new Pen(Color.FromArgb((int)(45*p),209,213,252),1.5f))g.DrawLine(line,187,113,353,113);
        float energy=1;
        float x=187+110*(.5f-.5f*(float)Math.Cos(t*2.15));
        // Keep the shimmer local during the handoff so it cannot jump across the rail.
        if(snapshotTime>=0){
            float origin=187+110*(.5f-.5f*(float)Math.Cos(snapshotTime*2.15));
            x=origin+Math.Max(-1,Math.Min(1,(x-origin)/10))*9;
            energy=.72f+.28f*(float)Math.Cos((t-snapshotTime)*7.5f);
        }
        var gleam=new RectangleF(x,112,56,2);
        using(var brush=new LinearGradientBrush(gleam,Color.Transparent,Color.White,0f)){
            brush.InterpolationColors=new ColorBlend{Colors=new[]{Color.Transparent,Color.FromArgb((int)(230*p*energy),Tint(Color.White,.34)),Color.Transparent},Positions=new[]{0f,.5f,1f}};
            g.FillRectangle(brush,gleam);
        }
    }
    static Bitmap Layer(int width,int height,float scale,float t,Action<Graphics,float> draw){
        var image=new Bitmap((int)Math.Ceiling(width*scale),(int)Math.Ceiling(height*scale));
        using(var g=Graphics.FromImage(image)){g.ScaleTransform(scale,scale);draw(g,t);}
        return image;
    }
    static string Png(Bitmap bitmap){
        using(var stream=new MemoryStream()){
            bitmap.Save(stream,System.Drawing.Imaging.ImageFormat.Png);
            return Convert.ToBase64String(stream.ToArray());
        }
    }
    string Render(Graphics g,bool export){
        float scale=ScaleFactor,t=animate&&clock.IsRunning?(float)clock.Elapsed.TotalSeconds:1;
        if(export)snapshotTime=t;
        if(snapshotTime>=0)t=snapshotTime;
        int x=Width/2,y=Height/2-(int)(74*scale);
        using(var mark=Layer(160,160,scale,snapshotTime<0?t:snapshotTime,PaintMark))
        using(var label=Layer(540,180,scale,t,PaintLabel)){
            int left=x-mark.Width/2,top=y-mark.Height/2,lx=x-label.Width/2,ly=y+(int)(62*scale);
            if(!export){
                g.DrawImageUnscaled(BackgroundFrame(),0,0);
                g.DrawImageUnscaled(mark,left,top);g.DrawImageUnscaled(label,lx,ly);
                return null;
            }
            var json=new System.Web.Script.Serialization.JavaScriptSerializer{MaxJsonLength=10000000};
            return json.Serialize(new {width=Width,height=Height,left,top,lx,ly,background=Png(BackgroundFrame()),mark=Png(mark),label=Png(label),animate});
        }
    }
    public string Snapshot(){
        // Freeze and repaint the exact native frame exported to WebView2.
        timer.Stop();
        string frame=Render(null,true);
        Refresh();
        return frame;
    }
    protected override void OnPaint(PaintEventArgs e){
        if(Width>0&&Height>0)Render(e.Graphics,false);
    }

    static GraphicsPath Rounded(RectangleF r,float radius) {float d=radius*2;var p=new GraphicsPath();p.AddArc(r.X,r.Y,d,d,180,90);p.AddArc(r.Right-d,r.Y,d,d,270,90);p.AddArc(r.Right-d,r.Bottom-d,d,d,0,90);p.AddArc(r.X,r.Bottom-d,d,d,90,90);p.CloseFigure();return p;}
}
partial class MusicWindow : Form {
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr hwnd,int attr,ref int value,int size);
    [DllImport("user32.dll")] static extern bool ReleaseCapture();
    [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr hwnd,int msg,IntPtr wparam,IntPtr lparam);
    [DllImport("user32.dll",SetLastError=true)] static extern bool RegisterHotKey(IntPtr hwnd,int id,uint modifiers,uint key);
    [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr hwnd,int id);
    bool fullScreen=false,fullWasMax=false,hotkeys=false; Rectangle fullBounds; ToolStripMenuItem hotkeyMenu;
    void ToggleFullScreen(){
        if(mini){miniFullScreen=false;ToggleMini();}
        if(!fullScreen){fullWasMax=WindowState==FormWindowState.Maximized;fullBounds=fullWasMax?RestoreBounds:Bounds;var screen=Screen.FromControl(this);WindowState=FormWindowState.Normal;fullScreen=true;Bounds=screen.Bounds;int corner=1;try{DwmSetWindowAttribute(Handle,33,ref corner,4);}catch{}}
        else{fullScreen=false;Bounds=fullBounds;if(fullWasMax)WindowState=FormWindowState.Maximized;int corner=2;try{DwmSetWindowAttribute(Handle,33,ref corner,4);}catch{}}
        PublishState();
    }
    void ToggleHotkeys(){
        if(hotkeys){ClearHotkeys();return;}
        uint[] keys={0x50,0x25,0x27};int count=0;
        for(int i=0;i<keys.Length;i++){if(!RegisterHotKey(Handle,0x5410+i,0x4003,keys[i]))break;count++;}
        if(count!=keys.Length){for(int i=0;i<count;i++)UnregisterHotKey(Handle,0x5410+i);MessageBox.Show(this,NativeLocale.T("Un raccourci est déjà utilisé. Aucun raccourci global activé."),"TeleMusic");return;}
        hotkeys=true;if(hotkeyMenu!=null)hotkeyMenu.Checked=true;
    }
    void ClearHotkeys(){if(hotkeys){for(int i=0;i<3;i++)UnregisterHotKey(Handle,0x5410+i);}hotkeys=false;if(hotkeyMenu!=null)hotkeyMenu.Checked=false;}
    readonly WebView2 web=new WebView2();
    readonly Splash splash=new Splash();
    readonly string root=Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,".."));
    readonly string cache=PortablePaths.Data;
    const string address="https://telemusic-core.local/index.html";
    bool closing=false,revealed=false;
    NotifyIcon tray; ContextMenuStrip trayMenu; ToolStripMenuItem trayPlay; bool mini=false; Rectangle normalBounds; bool wasMaximized=false;
    void Post(string value){try{if(web.CoreWebView2!=null)web.CoreWebView2.PostWebMessageAsString(value);}catch{}}
    void RestoreWindow(){Show();if(WindowState==FormWindowState.Minimized)WindowState=FormWindowState.Normal;Activate();PublishState();}
    void HideToTray(){Post("session:flush");Hide();PublishState();}
    // WebView2 commits each new viewport asynchronously. Paint the prepared
    // artwork ourselves during the short interval where the HWND changes size.
    [DllImport("dwmapi.dll")] static extern int DwmFlush();

    // Prepare the source bitmap once. StretchBlt writes straight to the window
    // surface, with no per-frame GDI+ image conversion or double-buffer allocation.
    // Animate a non-activating surface so Windows never presents the
    // intermediate RestoreBounds of a maximized WebView window.
    sealed class MiniFrame : Form {
        protected override bool ShowWithoutActivation {get{return true;}}
        protected override CreateParams CreateParams {
            get{
                var cp=base.CreateParams;
                cp.ExStyle|=0x08000000|0x80; // WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW
                return cp;
            }
        }
        [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
        [DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr dc,IntPtr obj);
        [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
        [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr obj);
        [DllImport("gdi32.dll")] static extern bool StretchBlt(IntPtr dest,int x,int y,int w,int h,IntPtr src,int sx,int sy,int sw,int sh,int mode);
        readonly int sw,sh;
        IntPtr dc,bitmap,original;
        public MiniFrame(Bitmap still){
            sw=still.Width;sh=still.Height;
            bitmap=still.GetHbitmap();
            dc=CreateCompatibleDC(IntPtr.Zero);
            original=SelectObject(dc,bitmap);
            SetStyle(ControlStyles.Opaque|ControlStyles.ResizeRedraw|ControlStyles.AllPaintingInWmPaint,true);
            Text="TeleMusic Motion";
            AutoScaleMode=AutoScaleMode.None;
            FormBorderStyle=FormBorderStyle.None;
            StartPosition=FormStartPosition.Manual;
            ShowInTaskbar=false;
            TopMost=true;
        }
        protected override void OnPaint(PaintEventArgs e){
            if(Width==0 || Height==0)return;
            double scale=Math.Max(Width/(double)sw,Height/(double)sh);
            int w=(int)Math.Ceiling(sw*scale),h=(int)Math.Ceiling(sh*scale);
            IntPtr dest=e.Graphics.GetHdc();
            try{StretchBlt(dest,(int)((Width-w)*.18),(int)((Height-h)*.44),w,h,dc,0,0,sw,sh,0x00CC0020);}
            finally{e.Graphics.ReleaseHdc(dest);}
        }
        protected override void Dispose(bool disposing){
            if(disposing && dc!=IntPtr.Zero){
                SelectObject(dc,original);
                DeleteObject(bitmap);
                DeleteDC(dc);
                dc=IntPtr.Zero;
            }
            base.Dispose(disposing);
        }
    }
    MiniFrame PrepareMiniFrame(string data){
        if(String.IsNullOrEmpty(data) || data.Length>750000)return null;
        try{
            using(var stream=new MemoryStream(Convert.FromBase64String(data)))
            using(var bitmap=new Bitmap(stream)){
                if(bitmap.Width>960 || bitmap.Height>960)return null;
                return new MiniFrame(bitmap);
            }
        }catch(ArgumentException){return null;}
         catch(FormatException){return null;}
         catch(ExternalException){return null;}
    }
    Rectangle miniBounds;
    bool miniBusy, miniMoving, miniFullScreen;
    int miniSequence;
    string miniAction;
    async void RequestMini(string action=null){
        if(miniBusy || closing)return;
        if(action!=null && !mini){Post(action);return;}
        miniBusy=true;
        miniAction=action;
        int id=++miniSequence;
        Post("mini:prepare:"+id);
        // Never strand the player if WebView is suspended or misses a message.
        await Task.Delay(650);
        if(!closing && miniBusy && !miniMoving && id==miniSequence)MoveMini(null);
    }
    void ToggleMini(){if(!miniBusy){miniBusy=true;MoveMini(null);}}
    async void MoveMini(string artwork){
        if(!miniBusy || miniMoving || closing)return;
        miniMoving=true;
        bool shrink=!mini;
        MiniFrame frame=null;
        bool cloaked=false;
        try {
            if(artwork!=null && Visible && SystemInformation.IsMenuAnimationEnabled && !SystemInformation.HighContrast)
                frame=PrepareMiniFrame(artwork);
            if(closing)return;
            if(shrink){
                miniFullScreen=fullScreen;
                wasMaximized=fullScreen?fullWasMax:WindowState==FormWindowState.Maximized;
                normalBounds=fullScreen?fullBounds:(wasMaximized?RestoreBounds:Bounds);
                if(fullScreen){
                    fullScreen=false;
                    int corner=2;
                    try{DwmSetWindowAttribute(Handle,33,ref corner,4);}catch{}
                }
            }else miniBounds=Bounds;
            var area=Screen.FromControl(this).WorkingArea;
            if(miniBounds.IsEmpty || !area.Contains(miniBounds))
                miniBounds=new Rectangle(area.Right-460,area.Bottom-255,440,235);
            Rectangle start=Bounds;
            var screen=Screen.FromRectangle(normalBounds);
            Rectangle end=shrink?miniBounds:(miniFullScreen?screen.Bounds:(wasMaximized?screen.WorkingArea:normalBounds));
            if(frame!=null){
                frame.Bounds=start;
                frame.Show();
                frame.Refresh();
                int cloak=1;
                try{cloaked=DwmSetWindowAttribute(Handle,13,ref cloak,4)==0;}catch(EntryPointNotFoundException){}
                if(!cloaked){
                    frame.Dispose();
                    frame=null;
                }
            }
            if(frame!=null){
                await Task.Run(()=>DwmFlush());
                var watch=Stopwatch.StartNew();
                double elapsed=0,last=0;
                while(!closing && Visible && WindowState!=FormWindowState.Minimized && elapsed<310){
                    double now=watch.Elapsed.TotalMilliseconds;
                    // A missed frame should extend the move slightly, not skip half its path.
                    elapsed+=Math.Min(25,now-last);
                    last=now;
                    if(now>700)break;
                    double t=Math.Min(1,elapsed/310);
                    double k=t*t*(3-2*t);
                    frame.Bounds=new Rectangle((int)Math.Round(start.X+(end.X-start.X)*k),(int)Math.Round(start.Y+(end.Y-start.Y)*k),
                        (int)Math.Round(start.Width+(end.Width-start.Width)*k),(int)Math.Round(start.Height+(end.Height-start.Height)*k));
                    frame.Update();
                    if(t>=1)break;
                    // Pace to the compositor instead of stacking a timer on top of repaint.
                    if(await Task.Run(()=>DwmFlush())!=0)await Task.Delay(12);
                }
            }
            if(closing || !Visible || WindowState==FormWindowState.Minimized)return;
            // Resize Chromium only once the moving surface has settled.
            MaximumSize=Size.Empty;
            MinimumSize=new Size(360,205);
            WindowState=FormWindowState.Normal;
            if(shrink)TopMost=true;
            mini=shrink;
            if(mini){
                Bounds=end;
                MaximumSize=new Size(560,260);
            }else{
                TopMost=false;
                MinimumSize=new Size(800,540);
                if(miniFullScreen){
                    fullScreen=true;
                    Bounds=end;
                    int corner=1;
                    try{DwmSetWindowAttribute(Handle,33,ref corner,4);}catch{}
                }else{
                    Bounds=normalBounds;
                    if(wasMaximized)WindowState=FormWindowState.Maximized;
                }
            }
            if(frame!=null)await Task.Delay(65);
        }finally{
            if(cloaked && IsHandleCreated){
                int cloak=0;
                DwmSetWindowAttribute(Handle,13,ref cloak,4);
            }
            if(frame!=null)frame.Dispose();
            miniBusy=miniMoving=false;
            if(!closing){
                if(miniAction!=null)Post(miniAction);
                miniAction=null;
                PublishState();
                Post("mini:arrived:"+miniSequence);
            }
        }
    }
    void SetupTray(){
        trayMenu=new ContextMenuStrip();trayMenu.Items.Add(NativeLocale.T("Ouvrir TeleMusic Core"),null,(s,e)=>RestoreWindow());trayPlay=new ToolStripMenuItem(NativeLocale.T("Lecture / Pause"),null,(s,e)=>Post("media:toggle"));trayMenu.Items.Add(trayPlay);trayMenu.Items.Add(NativeLocale.T("Précédent"),null,(s,e)=>Post("media:prev"));trayMenu.Items.Add(NativeLocale.T("Suivant"),null,(s,e)=>Post("media:next"));trayMenu.Items.Add(new ToolStripSeparator());trayMenu.Items.Add(NativeLocale.T("Plein écran"),null,(s,e)=>{RestoreWindow();ToggleFullScreen();});hotkeyMenu=new ToolStripMenuItem(NativeLocale.T("Raccourcis globaux (Ctrl+Alt+P / flèches)"),null,(s,e)=>ToggleHotkeys());trayMenu.Items.Add(hotkeyMenu);trayMenu.Items.Add(new ToolStripSeparator());trayMenu.Items.Add(NativeLocale.T("Quitter TeleMusic"),null,async(s,e)=>{Post("session:flush");await Task.Delay(150);Close();});
        tray=new NotifyIcon{Icon=Icon??SystemIcons.Application,Text="TeleMusic",ContextMenuStrip=trayMenu,Visible=true};tray.DoubleClick+=(s,e)=>RestoreWindow();
    }
    void UpdateTrayLocale(){
        if(trayMenu==null||trayMenu.Items.Count<9)return;
        trayMenu.Items[0].Text=NativeLocale.T("Ouvrir TeleMusic Core");trayPlay.Text=NativeLocale.T(trayPlaying?"Pause":"Lecture");
        trayMenu.Items[2].Text=NativeLocale.T("Précédent");trayMenu.Items[3].Text=NativeLocale.T("Suivant");trayMenu.Items[5].Text=NativeLocale.T("Plein écran");
        hotkeyMenu.Text=NativeLocale.T("Raccourcis globaux (Ctrl+Alt+P / flèches)");trayMenu.Items[8].Text=NativeLocale.T("Quitter TeleMusic");
    }
    bool trayPlaying=false;
    readonly Stopwatch boot=Stopwatch.StartNew();
    void Mark(string phase){try{File.AppendAllText(Path.Combine(cache,"launch.log"),DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss.fff")+" "+boot.ElapsedMilliseconds+" ms "+phase+Environment.NewLine);}catch{}}
    public MusicWindow() {
        Text="TeleMusic | Sound in Glass";
        Size=new Size(1440,900); MinimumSize=new Size(800,540); StartPosition=FormStartPosition.CenterScreen;
        AutoScaleMode=AutoScaleMode.Dpi;
        FormBorderStyle=FormBorderStyle.None; Padding=new Padding(0);
        Resize+=(s,e)=>{if(!revealed)splash.SetPaused(WindowState==FormWindowState.Minimized);PublishState();};
        MaximizedBounds=Screen.FromControl(this).WorkingArea;
        BackColor=Color.FromArgb(16,19,24);
        try {Icon=new Icon(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"TeleMusic.ico"));} catch {}
        web.Dock=DockStyle.Fill; web.Visible=true;web.DefaultBackgroundColor=Color.FromArgb(16,19,24);
        Controls.Add(web);
        LocationChanged+=(s,e)=>AlignSplash();
        ClientSizeChanged+=(s,e)=>AlignSplash();
        SetupTray();VisibleChanged+=(s,e)=>PublishState();
        Shown+=async(s,e)=>{
            AlignSplash();splash.Show(this);splash.Refresh();
            await Initialize();
        };
    }
    void AlignSplash(){
        if(!revealed&&WindowState!=FormWindowState.Minimized&&IsHandleCreated)
            splash.Bounds=RectangleToScreen(ClientRectangle);
    }
    protected override void OnHandleCreated(EventArgs e) {
        base.OnHandleCreated(e); try{int dark=1;DwmSetWindowAttribute(Handle,20,ref dark,4);int color=unchecked((int)0xFFFFFFFE);DwmSetWindowAttribute(Handle,34,ref color,4);int corner=2;DwmSetWindowAttribute(Handle,33,ref corner,4);}catch{}
    }
    void PublishState(){if(miniMoving)return;Post(fullScreen?"window:fullscreen:on":"window:fullscreen:off");try{if(web.CoreWebView2!=null){web.CoreWebView2.PostWebMessageAsString(WindowState==FormWindowState.Maximized?"maximized":"restored");web.CoreWebView2.PostWebMessageAsString((!Visible||WindowState==FormWindowState.Minimized)?"visibility:minimized":"visibility:visible");web.CoreWebView2.PostWebMessageAsString(mini?"window:mini:on":"window:mini:off");}}catch{}}
    void ToggleMax(){if(fullScreen){ToggleFullScreen();return;}MaximizedBounds=Screen.FromControl(this).WorkingArea;WindowState=WindowState==FormWindowState.Maximized?FormWindowState.Normal:FormWindowState.Maximized;PublishState();}
    protected override void WndProc(ref Message m){
        if(m.Msg==0x0312&&hotkeys){int id=m.WParam.ToInt32();if(id>=0x5410&&id<=0x5412){Post(id==0x5410?"media:toggle":id==0x5411?"media:prev":"media:next");return;}}
        base.WndProc(ref m);
        if(!fullScreen&&m.Msg==0x84&&WindowState==FormWindowState.Normal){
            long lp=m.LParam.ToInt64();Point pt=PointToClient(new Point((short)(lp&0xffff),(short)((lp>>16)&0xffff)));
            int n=6;bool l=pt.X<n,r=pt.X>=ClientSize.Width-n,t=pt.Y<n,b=pt.Y>=ClientSize.Height-n;
            int hit=l&&t?13:r&&t?14:l&&b?16:r&&b?17:l?10:r?11:t?12:b?15:1;
            if(hit!=1)m.Result=(IntPtr)hit;
        }
    }
    bool preparing;
    async void PrepareLaunch(){
        if(preparing||revealed||closing)return;
        preparing=true;
        try{
            // Keep the native splash above WebView2 while it prepares the matching layers.
            AlignSplash();
            Post("launch:prepare:"+splash.Snapshot());
            Mark("launch_prepared");
            await Task.Delay(3000);
            if(!revealed&&!closing){Mark("launch_fallback");Reveal(false);}
        }catch(Exception){Reveal(false);}
    }
    async void ConfirmFrame(){
        if(!preparing||revealed||closing)return;
        try{
            // requestAnimationFrame runs before compositing. Wait for the WebView surface too.
            using(var frame=new MemoryStream()){
                await web.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Jpeg,frame);
            }
            if(!revealed&&!closing){Mark("launch_composited");Reveal(true);}
        }catch(Exception){Reveal(false);}
    }
    void Reveal(bool animated){
        if(closing||revealed)return;
        revealed=true;
        splash.Hide();
        Post(animated?"launch:play":"launch:cancel");
        PublishState();Mark("revealed");
        splash.Dispose();
    }
    async Task Initialize() {
        try {
            Directory.CreateDirectory(Path.Combine(cache,"profile"));Directory.CreateDirectory(Path.Combine(cache,"temp"));
            Mark("start");
            if(!File.Exists(Path.Combine(root,@"core\dist-import\index.html")))throw new Exception(NativeLocale.T("Build Core indisponible."));
            var runtime=CoreWebView2Environment.GetAvailableBrowserVersionString();if(String.IsNullOrWhiteSpace(runtime))throw new Exception("WebView2 Runtime requis : https://developer.microsoft.com/microsoft-edge/webview2/");
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(cache,"profile"));
            await web.EnsureCoreWebView2Async(env);
            if(closing)return;Mark("webview_ready");
            await web.CoreWebView2.AddScriptToExecuteOnDocumentCreatedAsync("window.__TELEMUSIC_DESKTOP__=true;window.__TELEMUSIC_UI_LANGUAGE__='"+NativeLocale.Language+"';");
            await web.CoreWebView2.AddScriptToExecuteOnDocumentCreatedAsync("(()=>{let max=false;const h=window.chrome.webview;h.addEventListener('message',e=>{if(e.data==='maximized')max=true;if(e.data==='restored')max=false;const el=document.getElementById('tm-native-edge');if(el)el.style.display=max?'none':'block';});function edge(e){if(max)return 0;const n=5,x=e.clientX,y=e.clientY,l=x<n,r=x>=innerWidth-n,t=y<n,b=y>=innerHeight-n;return l&&t?4:r&&t?5:l&&b?7:r&&b?8:l?1:r?2:t?3:b?6:0;}window.addEventListener('pointerdown',e=>{const hit=edge(e);if(e.button===0&&hit){e.preventDefault();e.stopImmediatePropagation();h.postMessage('window:resize:'+hit);}},true);window.addEventListener('DOMContentLoaded',()=>{const el=document.createElement('div');el.id='tm-native-edge';el.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:2147483647;box-shadow:inset 0 0 0 1px rgba(var(--accent-r,180),var(--accent-g,190),var(--accent-b,210),.25);border-radius:8px;display:'+(max?'none':'block');document.body.appendChild(el);});})();");
            await web.CoreWebView2.AddScriptToExecuteOnDocumentCreatedAsync(File.ReadAllText(Path.Combine(root,@"core\native-fetch-import.js")));
            web.CoreWebView2.WebMessageReceived+=(s,e)=>{
                if(closing||e.Source!=address)return;
                string cmd;try{cmd=e.TryGetWebMessageAsString();}catch{return;}
                if(miniBusy && cmd.StartsWith("mini:")){
                    var prefix="mini:move:"+miniSequence+":";
                    if(cmd.StartsWith(prefix,StringComparison.Ordinal))MoveMini(cmd.Substring(prefix.Length));
                    else if(cmd=="mini:skip:"+miniSequence)MoveMini(null);
                    return;
                }
                if(cmd=="island:toggle"){ToggleIsland();return;}
                if(cmd=="island:state"){Post(island!=null&&!island.IsDisposed?"island:on":"island:off");return;}
                if(cmd.StartsWith("island:update:")){IslandState(cmd.Substring(14));return;}
                if(cmd.StartsWith("island:spectrum:")){if(island!=null&&!island.IsDisposed)island.SetSpectrum(cmd.Substring(16));return;}if(cmd.StartsWith("island:art:")){IslandArt(cmd.Substring(11));return;}
                if(cmd.StartsWith("launch:palette:")){LaunchPalette.Save(cmd.Substring(15));return;}
                if(cmd.StartsWith("locale:")){string lang=cmd.Substring(7);if(NativeLocale.Valid(lang)){NativeLocale.Save(cache,lang);UpdateTrayLocale();}return;}
                if(cmd.StartsWith("update:download:")){DownloadUpdate(cmd.Substring(16));return;}
                if(cmd=="update:install"){InstallUpdate();return;}
                if(cmd=="update:folder"){OpenUpdateFolder();return;}
                if(cmd.StartsWith("discord:update:")){ReceivePresence(cmd.Substring(15));return;}
                if(cmd.StartsWith("core:request:")){HandleService(cmd.Substring(13));return;}
                if(cmd.StartsWith("core:import:")){HandleImport(cmd.Substring(12));return;}
                if(cmd.StartsWith("core:release:")){ReleaseImport(cmd.Substring(13));return;}
                if(cmd.StartsWith("window:resize:",StringComparison.Ordinal)){int dir;if(WindowState==FormWindowState.Normal&&Int32.TryParse(cmd.Substring(14),out dir)&&dir>=1&&dir<=8){ReleaseCapture();SendMessage(Handle,0x112,(IntPtr)(0xF000+dir),IntPtr.Zero);}return;} switch(cmd){
                    case "window:state":PublishState();break;
                    case "launch:painted":if(preparing&&!revealed){Mark("launch_painted");ConfirmFrame();}break;
                    case "launch:skip":if(preparing)Reveal(false);break;
                    case "launch:done":Mark("launch_done");break;
                    case "window:ready":
                        var signal=Environment.GetEnvironmentVariable("TELEMUSIC_UPDATE_EVENT");
                        if(signal!=null&&signal.StartsWith(@"Local\TeleMusicReady-")){
                            try{using(var handle=System.Threading.EventWaitHandle.OpenExisting(signal))handle.Set();}catch{}
                            Environment.SetEnvironmentVariable("TELEMUSIC_UPDATE_EVENT",null);
                        }
                        Mark("ui_ready");PrepareLaunch();if(presenceTimer==null)InitPresence();break;
                    case "window:minimize":WindowState=FormWindowState.Minimized;break;
                    case "window:maximize":if(!mini && !miniBusy)ToggleMax();break;
                    case "window:mini":RequestMini();break;
                    case "window:immersive":RequestMini("media:immersive");break;
                    case "window:fullscreen":if(!miniBusy)ToggleFullScreen();break;
                    case "window:tray":HideToTray();break;
                    case "media:state:playing":trayPlaying=true;if(trayPlay!=null)trayPlay.Text=NativeLocale.T("Pause");break;
                    case "media:state:paused":trayPlaying=false;if(trayPlay!=null)trayPlay.Text=NativeLocale.T("Lecture");break;
                    case "window:close":Close();break;
                    case "window:drag":
                        if(fullScreen)break;
                        if(WindowState==FormWindowState.Maximized){var cursor=Cursor.Position;double ratio=(double)(cursor.X-Left)/Math.Max(1,Width);WindowState=FormWindowState.Normal;Left=cursor.X-(int)(Width*ratio);Top=cursor.Y-18;}
                        ReleaseCapture();SendMessage(Handle,0xA1,(IntPtr)2,IntPtr.Zero);break;
                }
            };
            web.ZoomFactor=1.0; web.CoreWebView2.Settings.IsZoomControlEnabled=false;
            web.CoreWebView2.Settings.AreDevToolsEnabled=false;web.CoreWebView2.Settings.AreDefaultContextMenusEnabled=false;
            web.CoreWebView2.SetVirtualHostNameToFolderMapping("telemusic-core.local",Path.Combine(root,@"core\dist-import"),CoreWebView2HostResourceAccessKind.DenyCors);
            web.CoreWebView2.AddWebResourceRequestedFilter("https://telemusic-core.local/api/music/*",CoreWebView2WebResourceContext.All);
            web.CoreWebView2.WebResourceRequested+=(s,e)=>{if(e.Request.Uri.StartsWith("https://telemusic-core.local/api/music/",StringComparison.Ordinal)){e.Response=env.CreateWebResourceResponse(new MemoryStream(System.Text.Encoding.UTF8.GetBytes("{\"error\":\"Prototype hors connexion\"}")),503,"Offline prototype","Content-Type: application/json\r\nCache-Control: no-store");}};
            web.CoreWebView2.NavigationStarting+=(s,e)=>{Uri u;if(!Uri.TryCreate(e.Uri,UriKind.Absolute,out u)||u.Scheme!="https"||u.Host!="telemusic-core.local"||!u.IsDefaultPort)e.Cancel=true;};
            web.CoreWebView2.NewWindowRequested+=(s,e)=>{e.Handled=true;};
            if(closing)return;
            splash.SetPhase(NativeLocale.T("Ouverture de la bibliothèque"));
            web.CoreWebView2.NavigationCompleted+=async(s,e)=>{
                if(closing||revealed)return;
                if(!e.IsSuccess){splash.SetError(NativeLocale.T("Impossible d'ouvrir TeleMusic."));Mark("navigation_failed:"+e.WebErrorStatus.ToString());return;}
                Mark("navigation_complete");
                await Task.Delay(12000);
                if(!closing&&!revealed){Mark("ui_ready_timeout");Reveal(false);}
            };
            web.CoreWebView2.Navigate(address);
        }catch(Exception ex){if(!closing&&!revealed){splash.SetError(NativeLocale.T("Démarrage impossible. Voir diagnostic.log."));try{File.AppendAllText(Path.Combine(cache,"diagnostic.log"),DateTime.Now.ToString("s")+" "+ex.ToString()+Environment.NewLine);}catch{}Mark("startup_error");}}
    }
    protected override void OnFormClosed(FormClosedEventArgs e){closing=true;CloseIsland();StopPresence();ClearHotkeys();StopImports();StopServices();if(tray!=null){tray.Visible=false;tray.Dispose();}if(trayMenu!=null)trayMenu.Dispose();base.OnFormClosed(e);}
}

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
        Application.Run(new MusicWindow());
    }
}
class Splash : Panel {
    readonly Timer timer = new Timer { Interval=33 };
    readonly Stopwatch clock = Stopwatch.StartNew();
    public string Message="Initialisation de TeleMusic";
    bool paused=false;
    public void SetPaused(bool value){paused=value;if(value||!Visible)timer.Stop();else timer.Start();}
    public void SetPhase(string value){Message=value;Invalidate();}
    public void SetError(string value){Message=value;timer.Stop();Invalidate();}
    public Splash() { DoubleBuffered=true; Dock=DockStyle.Fill; timer.Tick+=(s,e)=>Invalidate(); timer.Start(); }
    protected override void OnVisibleChanged(EventArgs e){base.OnVisibleChanged(e);if(Visible&&!paused)timer.Start();else timer.Stop();}
    protected override void Dispose(bool disposing) { if(disposing) timer.Dispose(); base.Dispose(disposing); }
    protected override void OnPaint(PaintEventArgs e) {
        if(Width<1||Height<1)return;
        var g=e.Graphics; g.SmoothingMode=SmoothingMode.AntiAlias;
        g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.ClearTypeGridFit;
        using(var bg=new LinearGradientBrush(ClientRectangle,Color.FromArgb(37,36,46),Color.FromArgb(13,17,24),65f)) g.FillRectangle(bg,ClientRectangle);
        float t=(float)clock.Elapsed.TotalSeconds, scale=Math.Min(1f,Width/900f);
        float cx=Width/2f, cy=Height/2f-40*scale, size=100*scale;
        float intro=1f-(float)Math.Pow(1-Math.Min(1f,t/.45f),3);size*=.9f+.1f*intro;
        var r=new RectangleF(cx-size/2,cy-size/2-35*scale,size,size);
        using(var path=Rounded(r,25*scale))
        using(var glass=new LinearGradientBrush(r,Color.FromArgb(106,146,137,168),Color.FromArgb(235,35,39,50),65f))
        using(var edge=new Pen(Color.FromArgb(110,228,221,245),1.2f*scale)) {g.FillPath(glass,path);g.DrawPath(edge,path);}
        float[] bars={.25f,.55f,.95f,.64f,1f,.52f,.28f};
        using(var pen=new Pen(Color.FromArgb(235,199,184,220),4f*scale)) {
            pen.StartCap=pen.EndCap=LineCap.Round;
            for(int i=0;i<bars.Length;i++){float h=(20+bars[i]*43)*(0.80f+0.20f*(float)Math.Sin(t*4+i*.75))*scale;float x=cx+(i-3)*10*scale;g.DrawLine(pen,x,cy-35*scale-h/2,x,cy-35*scale+h/2);}
        }
        using(var fmt=new StringFormat{Alignment=StringAlignment.Center,LineAlignment=StringAlignment.Center})
        using(var title=new Font("Segoe UI",26*scale,FontStyle.Bold))
        using(var sub=new Font("Segoe UI",12*scale))
        using(var muted=new SolidBrush(Color.FromArgb(175,181,193))) {
            g.DrawString("TeleMusic",title,Brushes.White,new RectangleF(0,cy+38*scale,Width,55*scale),fmt);
            g.DrawString("Sound in Glass",sub,muted,new RectangleF(0,cy+88*scale,Width,28*scale),fmt);
            g.DrawString(Message,sub,muted,new RectangleF(0,cy+134*scale,Width,35*scale),fmt);
            float lineW=132*scale, lineY=cy+185*scale;
            using(var rail=new Pen(Color.FromArgb(40,255,255,255),2*scale))g.DrawLine(rail,cx-lineW/2,lineY,cx+lineW/2,lineY);
            float segment=30*scale, pos=(float)(.5-.5*Math.Cos(t*2.8));
            using(var glow=new Pen(Color.FromArgb(165,198,185,219),2*scale)){glow.StartCap=glow.EndCap=LineCap.Round;float x=cx-lineW/2+(lineW-segment)*pos;g.DrawLine(glow,x,lineY,x+segment,lineY);}
        }
    }
    static GraphicsPath Rounded(RectangleF r,float radius) {float d=radius*2;var p=new GraphicsPath();p.AddArc(r.X,r.Y,d,d,180,90);p.AddArc(r.Right-d,r.Y,d,d,270,90);p.AddArc(r.Right-d,r.Bottom-d,d,d,0,90);p.AddArc(r.X,r.Bottom-d,d,d,90,90);p.CloseFigure();return p;}
}
class MusicWindow : Form {
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr hwnd,int attr,ref int value,int size);
    [DllImport("user32.dll")] static extern bool ReleaseCapture();
    [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr hwnd,int msg,IntPtr wparam,IntPtr lparam);
    readonly WebView2 web=new WebView2();
    readonly Splash splash=new Splash();
    readonly string root=Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,".."));
    readonly string cache=@"E:\TeleMusic-cache";
    const string address="http://127.0.0.1:3000/";
    Process server; bool closing=false,revealed=false;
    NotifyIcon tray; ContextMenuStrip trayMenu; ToolStripMenuItem trayPlay; bool mini=false; Rectangle normalBounds; bool wasMaximized=false;
    void Post(string value){try{if(web.CoreWebView2!=null)web.CoreWebView2.PostWebMessageAsString(value);}catch{}}
    void RestoreWindow(){Show();if(WindowState==FormWindowState.Minimized)WindowState=FormWindowState.Normal;Activate();PublishState();}
    void HideToTray(){Post("session:flush");Hide();PublishState();}
    void ToggleMini(){
        if(!mini){wasMaximized=WindowState==FormWindowState.Maximized;normalBounds=wasMaximized?RestoreBounds:Bounds;WindowState=FormWindowState.Normal;mini=true;MinimumSize=new Size(360,205);MaximumSize=new Size(560,260);Size=new Size(440,235);var area=Screen.FromControl(this).WorkingArea;Location=new Point(area.Right-Width-20,area.Bottom-Height-20);TopMost=true;}
        else{mini=false;TopMost=false;MaximumSize=Size.Empty;MinimumSize=new Size(800,540);Bounds=normalBounds;if(wasMaximized)WindowState=FormWindowState.Maximized;}
        PublishState();
    }
    void SetupTray(){
        trayMenu=new ContextMenuStrip();trayMenu.Items.Add("Ouvrir TeleMusic",null,(s,e)=>RestoreWindow());trayPlay=new ToolStripMenuItem("Lecture / Pause",null,(s,e)=>Post("media:toggle"));trayMenu.Items.Add(trayPlay);trayMenu.Items.Add("Précédent",null,(s,e)=>Post("media:prev"));trayMenu.Items.Add("Suivant",null,(s,e)=>Post("media:next"));trayMenu.Items.Add(new ToolStripSeparator());trayMenu.Items.Add("Quitter TeleMusic",null,async(s,e)=>{Post("session:flush");await Task.Delay(150);Close();});
        tray=new NotifyIcon{Icon=Icon??SystemIcons.Application,Text="TeleMusic",ContextMenuStrip=trayMenu,Visible=true};tray.DoubleClick+=(s,e)=>RestoreWindow();
    }
    readonly Stopwatch boot=Stopwatch.StartNew();
    void Mark(string phase){try{File.AppendAllText(Path.Combine(cache,"launch-v70.log"),DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss.fff")+" "+boot.ElapsedMilliseconds+" ms "+phase+Environment.NewLine);}catch{}}
    public MusicWindow() {
        Text="TeleMusic | Sound in Glass";
        Size=new Size(1440,900); MinimumSize=new Size(800,540); StartPosition=FormStartPosition.CenterScreen;
        AutoScaleMode=AutoScaleMode.Dpi;
        FormBorderStyle=FormBorderStyle.None; Padding=new Padding(6);
        Resize+=(s,e)=>{Padding=WindowState==FormWindowState.Maximized?new Padding(0):new Padding(6);splash.SetPaused(WindowState==FormWindowState.Minimized);PublishState();};
        MaximizedBounds=Screen.FromControl(this).WorkingArea;
        BackColor=Color.FromArgb(16,19,24);
        try {Icon=new Icon(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"TeleMusic.ico"));} catch {}
        web.Dock=DockStyle.Fill; web.Visible=false;web.DefaultBackgroundColor=Color.FromArgb(16,19,24);
        Controls.Add(web); Controls.Add(splash); splash.BringToFront();
        SetupTray();VisibleChanged+=(s,e)=>PublishState();
        Shown+=async(s,e)=>await Initialize();
    }
    protected override void OnHandleCreated(EventArgs e) {
        base.OnHandleCreated(e); try{int dark=1;DwmSetWindowAttribute(Handle,20,ref dark,4);int color=0x181310;DwmSetWindowAttribute(Handle,35,ref color,4);}catch{}
    }
    void PublishState(){try{if(web.CoreWebView2!=null){web.CoreWebView2.PostWebMessageAsString(WindowState==FormWindowState.Maximized?"maximized":"restored");web.CoreWebView2.PostWebMessageAsString((!Visible||WindowState==FormWindowState.Minimized)?"visibility:minimized":"visibility:visible");web.CoreWebView2.PostWebMessageAsString(mini?"window:mini:on":"window:mini:off");}}catch{}}
    void ToggleMax(){MaximizedBounds=Screen.FromControl(this).WorkingArea;WindowState=WindowState==FormWindowState.Maximized?FormWindowState.Normal:FormWindowState.Maximized;PublishState();}
    protected override void WndProc(ref Message m){
        base.WndProc(ref m);
        if(m.Msg==0x84&&WindowState==FormWindowState.Normal){
            long lp=m.LParam.ToInt64();Point pt=PointToClient(new Point((short)(lp&0xffff),(short)((lp>>16)&0xffff)));
            int n=6;bool l=pt.X<n,r=pt.X>=ClientSize.Width-n,t=pt.Y<n,b=pt.Y>=ClientSize.Height-n;
            int hit=l&&t?13:r&&t?14:l&&b?16:r&&b?17:l?10:r?11:t?12:b?15:1;
            if(hit!=1)m.Result=(IntPtr)hit;
        }
    }
    async Task<bool> Ready() {
        try {var req=(HttpWebRequest)WebRequest.Create(address);req.Proxy=null;req.Timeout=2500;
            var responseTask=req.GetResponseAsync();
            if(await Task.WhenAny(responseTask,Task.Delay(3000))!=responseTask){req.Abort();return false;}
            using(var r=(HttpWebResponse)await responseTask)return r.StatusCode==HttpStatusCode.OK;
        }catch{return false;}
    }
    bool HasListener(){try{return Array.Exists(System.Net.NetworkInformation.IPGlobalProperties.GetIPGlobalProperties().GetActiveTcpListeners(),ep=>ep.Port==3000);}catch{return true;}}
    async Task<bool> EnsureServer(){
        if(closing)return false;
        if(!HasListener()||!await Ready()){
            if(closing)return false;
                if(!File.Exists(Path.Combine(root,@".next-v70\BUILD_ID"))) throw new Exception("Compilation production non disponible.");
                var info=new ProcessStartInfo(@"C:\Program Files\nodejs\node.exe","\""+Path.Combine(root,@"node_modules\next\dist\bin\next")+"\" start --hostname 127.0.0.1 --port 3000");
                info.WorkingDirectory=root;info.UseShellExecute=false;info.CreateNoWindow=true;
                info.EnvironmentVariables["TELEMUSIC_BUILD_DIR"]=".next-v70";info.EnvironmentVariables["TELEMUSIC_PRODUCTION"]="1";info.EnvironmentVariables["NEXT_TELEMETRY_DISABLED"]="1";
                info.EnvironmentVariables["TEMP"]=Path.Combine(cache,"temp");info.EnvironmentVariables["TMP"]=Path.Combine(cache,"temp");
                info.EnvironmentVariables["npm_config_cache"]=Path.Combine(cache,"npm");
                server=Process.Start(info);Mark("server_start");
            }
        for(int i=0;i<150&&!closing;i++){
            if(HasListener()&&await Ready()){Mark("http_ready");return true;}
            if(server!=null&&server.HasExited)throw new Exception("Le moteur local s'est arrêté.");
            await Task.Delay(180);
        }
        if(!closing)throw new Exception("Le moteur local ne répond pas.");
        return false;
    }
    void Reveal(){
        if(closing||revealed)return;
        revealed=true;
        web.Visible=true;web.BringToFront();splash.Visible=false;
        try{web.CoreWebView2.ExecuteScriptAsync("document.documentElement.dataset.tmLaunchReveal='true';setTimeout(()=>delete document.documentElement.dataset.tmLaunchReveal,350);");}catch{}
        PublishState();Mark("revealed");
    }
    async Task Initialize() {
        try {
            Directory.CreateDirectory(Path.Combine(cache,"webview-profile"));Directory.CreateDirectory(Path.Combine(cache,"temp"));
            Mark("start");
            var serverTask=EnsureServer();
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(cache,"webview-profile"));
            await web.EnsureCoreWebView2Async(env);
            if(closing)return;Mark("webview_ready");
            await web.CoreWebView2.AddScriptToExecuteOnDocumentCreatedAsync("window.__TELEMUSIC_DESKTOP__=true;");
            web.CoreWebView2.WebMessageReceived+=(s,e)=>{
                if(closing||e.Source!=address)return;
                string cmd;try{cmd=e.TryGetWebMessageAsString();}catch{return;}
                switch(cmd){
                    case "window:state":PublishState();break;
                    case "window:ready":Mark("ui_ready");Reveal();break;
                    case "window:minimize":WindowState=FormWindowState.Minimized;break;
                    case "window:maximize":if(!mini)ToggleMax();break;
                    case "window:mini":ToggleMini();break;
                    case "window:tray":HideToTray();break;
                    case "media:state:playing":if(trayPlay!=null)trayPlay.Text="Pause";break;
                    case "media:state:paused":if(trayPlay!=null)trayPlay.Text="Lecture";break;
                    case "window:close":Close();break;
                    case "window:drag":
                        if(WindowState==FormWindowState.Maximized){var cursor=Cursor.Position;double ratio=(double)(cursor.X-Left)/Math.Max(1,Width);WindowState=FormWindowState.Normal;Left=cursor.X-(int)(Width*ratio);Top=cursor.Y-18;}
                        ReleaseCapture();SendMessage(Handle,0xA1,(IntPtr)2,IntPtr.Zero);break;
                }
            };
            web.ZoomFactor=1.0; web.CoreWebView2.Settings.IsZoomControlEnabled=false;
            web.CoreWebView2.Settings.AreDevToolsEnabled=false;web.CoreWebView2.Settings.AreDefaultContextMenusEnabled=false;
            web.CoreWebView2.NavigationStarting+=(s,e)=>{Uri u;if(!Uri.TryCreate(e.Uri,UriKind.Absolute,out u)||u.Scheme!="http"||u.Host!="127.0.0.1"||u.Port!=3000)e.Cancel=true;};
            web.CoreWebView2.NewWindowRequested+=(s,e)=>{e.Handled=true;};
            if(!await serverTask||closing)return;
            splash.SetPhase("Ouverture de la bibliothèque");
            web.CoreWebView2.NavigationCompleted+=async(s,e)=>{
                if(closing||revealed)return;
                if(!e.IsSuccess){splash.SetError("Impossible d'ouvrir TeleMusic.");Mark("navigation_failed");return;}
                Mark("navigation_complete");
                await Task.Delay(12000);
                if(!closing&&!revealed){Mark("ui_ready_timeout");Reveal();}
            };
            web.CoreWebView2.Navigate(address);
        }catch(Exception ex){if(!closing){splash.SetError(ex.Message);Mark("startup_error");}}
    }
    protected override void OnFormClosed(FormClosedEventArgs e){closing=true;if(tray!=null){tray.Visible=false;tray.Dispose();}if(trayMenu!=null)trayMenu.Dispose();if(server!=null){try{if(!server.HasExited)server.Kill();}catch{}server.Dispose();}base.OnFormClosed(e);}
}

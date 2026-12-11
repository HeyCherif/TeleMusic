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
                if(!owned){MessageBox.Show(NativeLocale.T("TeleMusic utilise deja ce dossier."));return;}
                PortablePaths.Data=data;Application.Run(new MusicWindow());
                }finally{if(owned)mutex.ReleaseMutex();}
            }
        }catch(Exception ex){MessageBox.Show(ex.Message,"TeleMusic");}
    }
}
class Splash : Panel {
    readonly Timer timer = new Timer { Interval=16 };
    readonly Stopwatch clock = Stopwatch.StartNew();
    public string Message=NativeLocale.T("Initialisation de TeleMusic");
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
        using(var bg=new LinearGradientBrush(ClientRectangle,Color.FromArgb(45,39,49),Color.FromArgb(16,19,24),65f)) g.FillRectangle(bg,ClientRectangle);
        float t=(float)clock.Elapsed.TotalSeconds, scale=Math.Min(1f,Width/900f);
        float cx=Width/2f, cy=Height/2f-50*scale, size=86*scale;
        using(var halo=new GraphicsPath()){halo.AddEllipse(cx-260*scale,cy-250*scale,520*scale,500*scale);using(var light=new PathGradientBrush(halo)){light.CenterColor=Color.FromArgb(48,172,151,195);light.SurroundColors=new[]{Color.Transparent};g.FillPath(light,halo);}}
        float intro=1f-(float)Math.Pow(1-Math.Min(1f,t/.45f),3);size*=.9f+.1f*intro;
        var r=new RectangleF(cx-size/2,cy-size/2-35*scale,size,size);
        using(var path=Rounded(r,25*scale))
        using(var glass=new LinearGradientBrush(r,Color.FromArgb(106,146,137,168),Color.FromArgb(235,35,39,50),65f))
        using(var edge=new Pen(Color.FromArgb(110,228,221,245),1.2f*scale)) {g.FillPath(glass,path);g.DrawPath(edge,path);}
        float[] bars={.32f,.65f,1f,.65f,.32f};
        using(var pen=new Pen(Color.FromArgb(235,199,184,220),4f*scale)) {
            pen.StartCap=pen.EndCap=LineCap.Round;
            for(int i=0;i<bars.Length;i++){float h=(15+bars[i]*35)*(0.91f+0.09f*(float)Math.Sin(t*4+i*.75))*scale;float x=cx+(i-2)*12*scale;g.DrawLine(pen,x,cy-35*scale-h/2,x,cy-35*scale+h/2);}
        }
        using(var fmt=new StringFormat{Alignment=StringAlignment.Center,LineAlignment=StringAlignment.Center})
        using(var title=new Font("Segoe UI",26*scale,FontStyle.Bold))
        using(var sub=new Font("Segoe UI",12*scale))
        using(var muted=new SolidBrush(Color.FromArgb(175,181,193))) {
            g.DrawString("TeleMusic",title,Brushes.White,new RectangleF(0,cy+38*scale,Width,55*scale),fmt);
            g.DrawString("Sound in Glass",sub,muted,new RectangleF(0,cy+88*scale,Width,28*scale),fmt);
            g.DrawString(Message,sub,muted,new RectangleF(0,cy+134*scale,Width,35*scale),fmt);
            float lineW=176*scale, lineY=cy+185*scale;
            using(var rail=new Pen(Color.FromArgb(40,255,255,255),2*scale))g.DrawLine(rail,cx-lineW/2,lineY,cx+lineW/2,lineY);
            float segment=56*scale, pos=(float)(.5-.5*Math.Cos(t*1.9));
            float x1=cx-lineW/2+(lineW-segment)*pos;var streak=new RectangleF(x1,lineY-2*scale,segment,4*scale);using(var glow=new LinearGradientBrush(streak,Color.FromArgb(0,200,184,222),Color.FromArgb(0,200,184,222),0f)){glow.InterpolationColors=new ColorBlend{Colors=new[]{Color.FromArgb(0,200,184,222),Color.FromArgb(230,232,218,246),Color.FromArgb(0,200,184,222)},Positions=new[]{0f,.5f,1f}};g.FillRectangle(glow,streak);}
        }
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
        if(mini)ToggleMini();
        if(!fullScreen){fullWasMax=WindowState==FormWindowState.Maximized;fullBounds=fullWasMax?RestoreBounds:Bounds;var screen=Screen.FromControl(this);WindowState=FormWindowState.Normal;fullScreen=true;Bounds=screen.Bounds;int corner=1;try{DwmSetWindowAttribute(Handle,33,ref corner,4);}catch{}}
        else{fullScreen=false;Bounds=fullBounds;if(fullWasMax)WindowState=FormWindowState.Maximized;int corner=2;try{DwmSetWindowAttribute(Handle,33,ref corner,4);}catch{}}
        PublishState();
    }
    void ToggleHotkeys(){
        if(hotkeys){ClearHotkeys();return;}
        uint[] keys={0x50,0x25,0x27};int count=0;
        for(int i=0;i<keys.Length;i++){if(!RegisterHotKey(Handle,0x5410+i,0x4003,keys[i]))break;count++;}
        if(count!=keys.Length){for(int i=0;i<count;i++)UnregisterHotKey(Handle,0x5410+i);MessageBox.Show(this,NativeLocale.T("Un raccourci est deja utilise. Aucun raccourci global active."),"TeleMusic");return;}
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
    void ToggleMini(){
        if(fullScreen)ToggleFullScreen();
        if(!mini){wasMaximized=WindowState==FormWindowState.Maximized;normalBounds=wasMaximized?RestoreBounds:Bounds;WindowState=FormWindowState.Normal;mini=true;MinimumSize=new Size(360,205);MaximumSize=new Size(560,260);Size=new Size(440,235);var area=Screen.FromControl(this).WorkingArea;Location=new Point(area.Right-Width-20,area.Bottom-Height-20);TopMost=true;}
        else{mini=false;TopMost=false;MaximumSize=Size.Empty;MinimumSize=new Size(800,540);Bounds=normalBounds;if(wasMaximized)WindowState=FormWindowState.Maximized;}
        PublishState();
    }
    void SetupTray(){
        trayMenu=new ContextMenuStrip();trayMenu.Items.Add(NativeLocale.T("Ouvrir TeleMusic Core"),null,(s,e)=>RestoreWindow());trayPlay=new ToolStripMenuItem(NativeLocale.T("Lecture / Pause"),null,(s,e)=>Post("media:toggle"));trayMenu.Items.Add(trayPlay);trayMenu.Items.Add(NativeLocale.T("Précédent"),null,(s,e)=>Post("media:prev"));trayMenu.Items.Add(NativeLocale.T("Suivant"),null,(s,e)=>Post("media:next"));trayMenu.Items.Add(new ToolStripSeparator());trayMenu.Items.Add(NativeLocale.T("Plein ecran"),null,(s,e)=>{RestoreWindow();ToggleFullScreen();});hotkeyMenu=new ToolStripMenuItem(NativeLocale.T("Raccourcis globaux (Ctrl+Alt+P / fleches)"),null,(s,e)=>ToggleHotkeys());trayMenu.Items.Add(hotkeyMenu);trayMenu.Items.Add(new ToolStripSeparator());trayMenu.Items.Add(NativeLocale.T("Quitter TeleMusic"),null,async(s,e)=>{Post("session:flush");await Task.Delay(150);Close();});
        tray=new NotifyIcon{Icon=Icon??SystemIcons.Application,Text="TeleMusic",ContextMenuStrip=trayMenu,Visible=true};tray.DoubleClick+=(s,e)=>RestoreWindow();
    }
    void UpdateTrayLocale(){
        if(trayMenu==null||trayMenu.Items.Count<9)return;
        trayMenu.Items[0].Text=NativeLocale.T("Ouvrir TeleMusic Core");trayPlay.Text=NativeLocale.T(trayPlaying?"Pause":"Lecture");
        trayMenu.Items[2].Text=NativeLocale.T("Précédent");trayMenu.Items[3].Text=NativeLocale.T("Suivant");trayMenu.Items[5].Text=NativeLocale.T("Plein ecran");
        hotkeyMenu.Text=NativeLocale.T("Raccourcis globaux (Ctrl+Alt+P / fleches)");trayMenu.Items[8].Text=NativeLocale.T("Quitter TeleMusic");
    }
    bool trayPlaying=false;
    readonly Stopwatch boot=Stopwatch.StartNew();
    void Mark(string phase){try{File.AppendAllText(Path.Combine(cache,"launch.log"),DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss.fff")+" "+boot.ElapsedMilliseconds+" ms "+phase+Environment.NewLine);}catch{}}
    public MusicWindow() {
        Text="TeleMusic | Sound in Glass";
        Size=new Size(1440,900); MinimumSize=new Size(800,540); StartPosition=FormStartPosition.CenterScreen;
        AutoScaleMode=AutoScaleMode.Dpi;
        FormBorderStyle=FormBorderStyle.None; Padding=new Padding(0);
        Resize+=(s,e)=>{splash.SetPaused(WindowState==FormWindowState.Minimized);PublishState();};
        MaximizedBounds=Screen.FromControl(this).WorkingArea;
        BackColor=Color.FromArgb(16,19,24);
        try {Icon=new Icon(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"TeleMusic.ico"));} catch {}
        web.Dock=DockStyle.Fill; web.Visible=false;web.DefaultBackgroundColor=Color.FromArgb(16,19,24);
        Controls.Add(web); Controls.Add(splash); splash.BringToFront();
        SetupTray();VisibleChanged+=(s,e)=>PublishState();
        Shown+=async(s,e)=>await Initialize();
    }
    protected override void OnHandleCreated(EventArgs e) {
        base.OnHandleCreated(e); try{int dark=1;DwmSetWindowAttribute(Handle,20,ref dark,4);int color=unchecked((int)0xFFFFFFFE);DwmSetWindowAttribute(Handle,34,ref color,4);int corner=2;DwmSetWindowAttribute(Handle,33,ref corner,4);}catch{}
    }
    void PublishState(){Post(fullScreen?"window:fullscreen:on":"window:fullscreen:off");try{if(web.CoreWebView2!=null){web.CoreWebView2.PostWebMessageAsString(WindowState==FormWindowState.Maximized?"maximized":"restored");web.CoreWebView2.PostWebMessageAsString((!Visible||WindowState==FormWindowState.Minimized)?"visibility:minimized":"visibility:visible");web.CoreWebView2.PostWebMessageAsString(mini?"window:mini:on":"window:mini:off");}}catch{}}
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
    void Reveal(){
        if(closing||revealed)return;
        revealed=true;
        web.Visible=true;web.BringToFront();splash.Visible=false;
        try{web.CoreWebView2.ExecuteScriptAsync("document.documentElement.dataset.tmLaunchReveal='true';setTimeout(()=>delete document.documentElement.dataset.tmLaunchReveal,480);");}catch{}
        PublishState();Mark("revealed");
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
                if(cmd.StartsWith("locale:")){string lang=cmd.Substring(7);if(NativeLocale.Valid(lang)){NativeLocale.Save(cache,lang);UpdateTrayLocale();}return;}
                if(cmd.StartsWith("discord:update:")){ReceivePresence(cmd.Substring(15));return;}
                if(cmd.StartsWith("core:request:")){HandleService(cmd.Substring(13));return;}
                if(cmd.StartsWith("core:import:")){HandleImport(cmd.Substring(12));return;}
                if(cmd.StartsWith("core:release:")){ReleaseImport(cmd.Substring(13));return;}
                if(cmd.StartsWith("window:resize:",StringComparison.Ordinal)){int dir;if(WindowState==FormWindowState.Normal&&Int32.TryParse(cmd.Substring(14),out dir)&&dir>=1&&dir<=8){ReleaseCapture();SendMessage(Handle,0x112,(IntPtr)(0xF000+dir),IntPtr.Zero);}return;} switch(cmd){
                    case "window:state":PublishState();break;
                    case "window:ready":Mark("ui_ready");Reveal();if(presenceTimer==null)InitPresence();break;
                    case "window:minimize":WindowState=FormWindowState.Minimized;break;
                    case "window:maximize":if(!mini)ToggleMax();break;
                    case "window:mini":ToggleMini();break;
                    case "window:fullscreen":ToggleFullScreen();break;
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
                if(!closing&&!revealed){Mark("ui_ready_timeout");Reveal();}
            };
            web.CoreWebView2.Navigate(address);
        }catch(Exception ex){if(!closing){splash.SetError(NativeLocale.T("Demarrage impossible. Voir diagnostic.log."));try{File.AppendAllText(Path.Combine(cache,"diagnostic.log"),DateTime.Now.ToString("s")+" "+ex.ToString()+Environment.NewLine);}catch{}Mark("startup_error");}}
    }
    protected override void OnFormClosed(FormClosedEventArgs e){closing=true;StopPresence();ClearHotkeys();StopImports();StopServices();if(tray!=null){tray.Visible=false;tray.Dispose();}if(trayMenu!=null)trayMenu.Dispose();base.OnFormClosed(e);}
}

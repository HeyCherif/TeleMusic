using System;
using System.IO;
using System.IO.Compression;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Threading.Tasks;
using System.Text;

static class Package {
    const string Magic="TMSET178";
    public static void Check(string target) {
        if(!Environment.Is64BitOperatingSystem)throw new Exception(NativeLocale.T("Windows x64 requis."));
        target=Path.GetFullPath(target);
        if(Directory.Exists(target)||File.Exists(target))throw new Exception(NativeLocale.T("Choisissez un nouveau dossier, sans écraser une installation."));
        var drive=new DriveInfo(Path.GetPathRoot(target));
        if(drive.AvailableFreeSpace<1024L*1024*1024)throw new Exception(NativeLocale.T("Au moins 1 Go libre est requis."));
    }
    public static bool WebViewPresent() {
        foreach(string root in new[]{Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles)}) {
            try{string p=Path.Combine(root,"Microsoft","EdgeWebView","Application");if(Directory.Exists(p)&&Directory.GetFiles(p,"msedgewebview2.exe",SearchOption.AllDirectories).Length>0)return true;}catch{}
        }
        return false;
    }
    public static void Install(string target,Action<int,string> progress) {
        target=Path.GetFullPath(target);Check(target);
        string parent=Path.GetDirectoryName(target);Directory.CreateDirectory(parent);
        string stage=Path.Combine(parent,".telemusic-install-"+Guid.NewGuid().ToString("N"));
        string tmp=Path.Combine(Path.GetTempPath(),"TeleMusic-"+Guid.NewGuid().ToString("N")+".zip");
        Directory.CreateDirectory(stage);
        try{
            progress(2,NativeLocale.T("Vérification du paquet"));
            using(var src=File.OpenRead(Application.ExecutablePath)){
                if(src.Length<48)throw new Exception(NativeLocale.T("Paquet incomplet."));
                src.Position=src.Length-48;byte[] footer=new byte[48];if(src.Read(footer,0,48)!=48||Encoding.ASCII.GetString(footer,40,8)!=Magic)throw new Exception(NativeLocale.T("Paquet invalide."));
                long len=BitConverter.ToInt64(footer,0);if(len<=0||len>src.Length-48)throw new Exception(NativeLocale.T("Longueur du paquet invalide."));
                src.Position=src.Length-48-len;
                using(var sha=SHA256.Create())using(var dst=File.Create(tmp)){
                    byte[] b=new byte[1024*1024];long remain=len;
                    while(remain>0){int n=src.Read(b,0,(int)Math.Min(remain,b.Length));if(n<=0)throw new EndOfStreamException();dst.Write(b,0,n);sha.TransformBlock(b,0,n,b,0);remain-=n;}
                    sha.TransformFinalBlock(new byte[0],0,0);for(int i=0;i<32;i++)if(sha.Hash[i]!=footer[8+i])throw new Exception(NativeLocale.T("Contrôle SHA-256 échoué."));
                }
            }
            using(var zip=ZipFile.OpenRead(tmp)){
                int done=0,total=zip.Entries.Count;string prefix=stage.TrimEnd(Path.DirectorySeparatorChar)+Path.DirectorySeparatorChar;
                foreach(var entry in zip.Entries){
                    string dest=Path.GetFullPath(Path.Combine(stage,entry.FullName));
                    if(!dest.StartsWith(prefix,StringComparison.OrdinalIgnoreCase))throw new Exception(NativeLocale.T("Chemin d'archive non valide."));
                    if(String.IsNullOrEmpty(entry.Name))Directory.CreateDirectory(dest);
                    else{Directory.CreateDirectory(Path.GetDirectoryName(dest));entry.ExtractToFile(dest,false);}
                    done++;if(done%50==0||done==total)progress(10+85*done/Math.Max(1,total),NativeLocale.T("Installation des composants (")+done+"/"+total+")");
                }
            }
            foreach(string name in new[]{"desktop\\TeleMusic.exe","desktop\\WebView2Loader.dll","core\\dist-import\\index.html","runtime\\node.exe","runtime\\recognition\\python.exe","tools\\ffmpeg.exe","tools\\yt-dlp.exe"})if(!File.Exists(Path.Combine(stage,name)))throw new Exception(NativeLocale.T("Composant manquant : ")+name);
            Directory.CreateDirectory(Path.Combine(stage,"data"));File.WriteAllText(Path.Combine(stage,"ui-language.txt"),NativeLocale.Language);Directory.Move(stage,target);
            progress(100,NativeLocale.T("Installation terminée"));
        }finally{try{File.Delete(tmp);}catch{}if(Directory.Exists(stage))try{Directory.Delete(stage,true);}catch{}}
    }
}
class SetupGlassButton:Control{
    public bool Primary,Selected,Dropdown;
    bool hover,down;
    public SetupGlassButton(){Cursor=Cursors.Hand;SetStyle(ControlStyles.UserPaint|ControlStyles.OptimizedDoubleBuffer|ControlStyles.AllPaintingInWmPaint|ControlStyles.Opaque|ControlStyles.Selectable,true);BackColor=Color.FromArgb(22,23,30);TabStop=true;AccessibleRole=AccessibleRole.PushButton;Font=new Font("Segoe UI",10);ForeColor=Color.White;}
    protected override void OnKeyDown(KeyEventArgs e){if(e.KeyCode==Keys.Space||e.KeyCode==Keys.Enter){e.Handled=true;OnClick(EventArgs.Empty);}else base.OnKeyDown(e);}
    protected override void OnGotFocus(EventArgs e){base.OnGotFocus(e);Invalidate();}
    protected override void OnLostFocus(EventArgs e){base.OnLostFocus(e);Invalidate();}
    protected override void OnTextChanged(EventArgs e){base.OnTextChanged(e);Invalidate();}
    protected override void OnEnabledChanged(EventArgs e){base.OnEnabledChanged(e);Invalidate();}
    protected override void OnMouseEnter(EventArgs e){hover=true;Invalidate();base.OnMouseEnter(e);}
    protected override void OnMouseLeave(EventArgs e){hover=down=false;Invalidate();base.OnMouseLeave(e);}
    protected override void OnMouseDown(MouseEventArgs e){down=true;Invalidate();base.OnMouseDown(e);}
    protected override void OnMouseUp(MouseEventArgs e){down=false;Invalidate();base.OnMouseUp(e);}
    protected override void OnPaintBackground(PaintEventArgs e){}
    protected override void OnPaint(PaintEventArgs e){
        var g=e.Graphics;g.Clear(Color.FromArgb(22,23,30));if(Parent is GlassSetup){var saved=g.Save();g.TranslateTransform(-Left,-Top);((GlassSetup)Parent).DrawBackdrop(g);g.Restore(saved);}g.SmoothingMode=SmoothingMode.AntiAlias;
        float scale=g.DpiX/96f;var r=new RectangleF(1,1,Width-2,Height-2);
        Color top=Primary?Color.FromArgb(116,105,139):Selected?Color.FromArgb(85,73,96):Color.FromArgb(52,48,59);
        Color bot=Primary?Color.FromArgb(66,57,83):Color.FromArgb(30,31,39);
        if(hover&&Enabled)top=ControlPaint.Light(top,.15f);if(down)top=ControlPaint.Dark(top,.10f);
        if(!Enabled){top=Color.FromArgb(43,42,48);bot=Color.FromArgb(28,29,34);}
        using(var shape=GlassSetup.Round(r,12*scale))using(var b=new LinearGradientBrush(r,top,bot,85f))using(var edge=new Pen(Color.FromArgb(Focused?205:Selected?155:78,224,211,239),1)){
            g.FillPath(b,shape);g.DrawPath(edge,shape);
        }
        var textRect=Dropdown?new Rectangle(0,0,Width-(int)(22*scale),Height):ClientRectangle;TextRenderer.DrawText(g,Text,Font,textRect,Enabled?Color.FromArgb(248,245,251):Color.FromArgb(132,130,142),TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter|TextFormatFlags.EndEllipsis);if(Dropdown){float x=Width-17*scale,y=Height/2f;using(var pen=new Pen(Color.FromArgb(210,233,225,241),1.5f*scale)){pen.StartCap=pen.EndCap=LineCap.Round;g.DrawLines(pen,new[]{new PointF(x-3*scale,y-2*scale),new PointF(x,y+2*scale),new PointF(x+3*scale,y-2*scale)});}}
    }
}
class GlassMenuRenderer:ToolStripProfessionalRenderer{
    public GlassMenuRenderer():base(new GlassMenuColors()){RoundedEdges=false;}
    protected override void OnRenderMenuItemBackground(ToolStripItemRenderEventArgs e){var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;if(e.Item.Selected){using(var p=GlassSetup.Round(new RectangleF(1,1,e.Item.Width-2,e.Item.Height-2),8))using(var b=new SolidBrush(Color.FromArgb(82,73,94)))g.FillPath(b,p);}}
    protected override void OnRenderToolStripBorder(ToolStripRenderEventArgs e){using(var p=new Pen(Color.FromArgb(109,101,120)))e.Graphics.DrawRectangle(p,0,0,e.ToolStrip.Width-1,e.ToolStrip.Height-1);}
}
class GlassMenuColors:ProfessionalColorTable{
 public override Color ToolStripDropDownBackground{get{return Color.FromArgb(39,36,46);}}
 public override Color ImageMarginGradientBegin{get{return ToolStripDropDownBackground;}}
 public override Color ImageMarginGradientMiddle{get{return ToolStripDropDownBackground;}}
 public override Color ImageMarginGradientEnd{get{return ToolStripDropDownBackground;}}
}
class GlassSetup:Form{
    readonly TextBox path=new TextBox();
    readonly Label brand=new Label(),headline=new Label(),subtitle=new Label(),folderLabel=new Label(),status=new Label(),percent=new Label();
    readonly SetupGlassButton install=new SetupGlassButton(),browse=new SetupGlassButton(),open=new SetupGlassButton(),close=new SetupGlassButton();
    readonly SetupGlassButton language=new SetupGlassButton(),desktopShortcut=new SetupGlassButton(),startShortcut=new SetupGlassButton();
    bool wantDesktop=true,wantStart=true;
    readonly ContextMenuStrip languageMenu=new ContextMenuStrip();
    readonly ToolStripMenuItem[] languageItems=new ToolStripMenuItem[3];
    float dpiScale=1;
    readonly string[] codes={"fr","en","es"};
    readonly System.Windows.Forms.Timer motion=new System.Windows.Forms.Timer{Interval=16};
    bool running=false,complete=false,webReady=false,folderReady=false;
    float progress=0,targetProgress=0;
    static readonly Color baseColor=Color.FromArgb(22,23,30),ink=Color.FromArgb(247,243,250),muted=Color.FromArgb(187,181,196),inputColor=Color.FromArgb(33,32,40);
    [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool ReleaseCapture();
    [System.Runtime.InteropServices.DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr hwnd,int msg,IntPtr wp,IntPtr lp);
    [System.Runtime.InteropServices.DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr hwnd,int attr,ref int value,int size);
    internal static GraphicsPath Round(RectangleF r,float radius){float d=Math.Min(radius*2,Math.Min(r.Width,r.Height));var p=new GraphicsPath();p.AddArc(r.X,r.Y,d,d,180,90);p.AddArc(r.Right-d,r.Y,d,d,270,90);p.AddArc(r.Right-d,r.Bottom-d,d,d,0,90);p.AddArc(r.X,r.Bottom-d,d,d,90,90);p.CloseFigure();return p;}
    void Place(Label l,int x,int y,int w,int h,float size,bool bold=false){l.SetBounds(x,y,w,h);l.Font=new Font("Segoe UI",size,bold?FontStyle.Bold:FontStyle.Regular);l.ForeColor=bold?ink:muted;l.BackColor=Color.Transparent;Controls.Add(l);}
    void ButtonAt(SetupGlassButton b,int x,int y,int w,int h,bool primary=false){b.SetBounds(x,y,w,h);b.Primary=primary;Controls.Add(b);}
    string L(string fr,string en,string es){return NativeLocale.Language=="en"?en:NativeLocale.Language=="es"?es:fr;}
    void Drag(object sender,MouseEventArgs e){if(e.Button==MouseButtons.Left&&!running){ReleaseCapture();SendMessage(Handle,0xA1,(IntPtr)2,IntPtr.Zero);}}
    public GlassSetup(){
        Text="TeleMusic | Sound in Glass";ClientSize=new Size(704,584);FormBorderStyle=FormBorderStyle.None;StartPosition=FormStartPosition.CenterScreen;BackColor=baseColor;ForeColor=ink;DoubleBuffered=true;AutoScaleMode=AutoScaleMode.None;Font=new Font("Segoe UI",9);
        Place(brand,64,25,310,28,10,true);brand.Text="TeleMusic  /  Sound in Glass";brand.MouseDown+=Drag;
        ButtonAt(close,650,17,36,34);close.Text="×";close.AccessibleName="Close";close.Click+=(s,e)=>Close();
        MouseDown+=(s,e)=>{if(e.Y<62*dpiScale)Drag(s,e);};
        ButtonAt(language,482,17,153,34);language.Dropdown=true;language.AccessibleName="Language / Langue / Idioma";languageMenu.ShowImageMargin=false;languageMenu.ShowCheckMargin=false;languageMenu.BackColor=Color.FromArgb(39,36,46);languageMenu.ForeColor=ink;languageMenu.Padding=new Padding(5);languageMenu.Renderer=new GlassMenuRenderer();languageMenu.Font=new Font("Segoe UI",10);for(int i=0;i<3;i++){int n=i;var item=new ToolStripMenuItem();item.AutoSize=false;item.Size=new Size(143,32);item.Click+=(s,e)=>{if(!running){NativeLocale.Language=codes[n];RefreshLanguage();RefreshChecks();}};languageItems[i]=item;languageMenu.Items.Add(item);}language.Click+=(s,e)=>{if(!running)languageMenu.Show(language,new Point(0,language.Height+5));};language.KeyDown+=(s,e)=>{if(e.KeyCode==Keys.Down&&!running){e.Handled=true;languageMenu.Show(language,new Point(0,language.Height+5));}};
        Place(headline,32,79,640,47,24,true);Place(subtitle,34,129,638,42,10);
        Place(folderLabel,34,300,636,24,11,true);
        path.SetBounds(46,339,493,24);path.Font=new Font("Segoe UI",10);path.BackColor=inputColor;path.ForeColor=ink;path.BorderStyle=BorderStyle.None;path.Text=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","TeleMusic");Controls.Add(path);
        ButtonAt(browse,550,328,122,43);browse.Click+=(s,e)=>{using(var d=new FolderBrowserDialog{Description=NativeLocale.T("Choisissez le dossier parent")})if(d.ShowDialog()==DialogResult.OK)path.Text=Path.Combine(d.SelectedPath,"TeleMusic");};
        Place(status,34,420,638,32,9);Place(percent,624,397,48,22,9);percent.TextAlign=ContentAlignment.MiddleRight;
        ButtonAt(desktopShortcut,34,457,310,34);ButtonAt(startShortcut,352,457,320,34);desktopShortcut.Click+=(s,e)=>{wantDesktop=!wantDesktop;RefreshShortcutLabels();};startShortcut.Click+=(s,e)=>{wantStart=!wantStart;RefreshShortcutLabels();};
        ButtonAt(install,34,527,638,43,true);ButtonAt(open,430,527,242,43);
        open.Click+=(s,e)=>{try{Process.Start("https://developer.microsoft.com/microsoft-edge/webview2/");}catch{}};
        path.TextChanged+=(s,e)=>RefreshChecks();Activated+=(s,e)=>{if(!running&&!complete)RefreshChecks();};
        install.Click+=async(s,e)=>{
            if(complete){Process.Start(Path.Combine(path.Text,"desktop","TeleMusic.exe"));Close();return;}
            string dest=path.Text;running=true;install.Enabled=browse.Enabled=path.Enabled=close.Enabled=false;language.Enabled=desktopShortcut.Enabled=startShortcut.Enabled=false;open.Enabled=false;
            try{await Task.Run(()=>Package.Install(dest,(n,msg)=>BeginInvoke((Action)(()=>{targetProgress=n;status.Text=msg;motion.Start();}))));
                string integrationWarning=null;try{InstallIntegration.Register(dest,wantDesktop,wantStart);}catch(Exception ex){integrationWarning=ex.Message;}targetProgress=100;motion.Start();complete=true;status.Text=NativeLocale.T("Prêt. Votre bibliothèque existante n'a pas été modifiée.");install.Text=NativeLocale.T("Ouvrir TeleMusic");install.Enabled=close.Enabled=true;if(integrationWarning!=null)status.Text=L("Installation réussie. Raccourcis : ","Installed. Shortcuts: ","Instalado. Accesos directos: ")+integrationWarning;}
            catch(Exception ex){progress=targetProgress=0;motion.Stop();status.Text=ex.Message;close.Enabled=path.Enabled=browse.Enabled=open.Enabled=true;language.Enabled=desktopShortcut.Enabled=startShortcut.Enabled=true;RefreshChecks();status.Text=ex.Message;}
            finally{running=false;Invalidate();}
        };
        motion.Tick+=(s,e)=>{progress+=(targetProgress-progress)*.16f;if(Math.Abs(targetProgress-progress)<.12f){progress=targetProgress;motion.Stop();}percent.Text=Math.Round(progress)+"%";Invalidate(new Rectangle((int)(30*dpiScale),(int)(388*dpiScale),(int)(644*dpiScale),(int)(30*dpiScale)));};
        FormClosing+=(s,e)=>{if(running)e.Cancel=true;};FormClosed+=(s,e)=>{motion.Dispose();languageMenu.Dispose();};RefreshLanguage();RefreshChecks();
    }
    protected override void OnHandleCreated(EventArgs e){base.OnHandleCreated(e);int corner=2;try{DwmSetWindowAttribute(Handle,33,ref corner,4);}catch{}}
    protected override void OnLoad(EventArgs e){base.OnLoad(e);using(var g=CreateGraphics())dpiScale=g.DpiX/96f;if(Math.Abs(dpiScale-1)>.01){foreach(Control c in Controls){var r=c.Bounds;c.SetBounds((int)Math.Round(r.X*dpiScale),(int)Math.Round(r.Y*dpiScale),(int)Math.Round(r.Width*dpiScale),(int)Math.Round(r.Height*dpiScale));}ClientSize=new Size((int)Math.Round(704*dpiScale),(int)Math.Round(584*dpiScale));foreach(var item in languageItems)item.Size=new Size((int)(143*dpiScale),(int)(32*dpiScale));}RefreshChecks();}
    void RefreshLanguage(){
        headline.Text=NativeLocale.T("Installez votre espace musical");subtitle.Text=NativeLocale.T("Lecteur immersif  ·  Anime Cinema  ·  Reconnaissance acoustique");
        folderLabel.Text=NativeLocale.T("Dossier d'installation");browse.Text=NativeLocale.T("Parcourir");install.Text=NativeLocale.T(complete?"Ouvrir TeleMusic":"Installer TeleMusic");open.Text=NativeLocale.T("Obtenir WebView2");
        string[] labels={"Français","English","Español"};for(int i=0;i<3;i++){bool selected=codes[i]==NativeLocale.Language;languageItems[i].Text=(selected?"✓  ":"    ")+labels[i];if(selected)language.Text=labels[i];}language.Invalidate();
        RefreshShortcutLabels();close.AccessibleName=NativeLocale.T("Fermer");path.AccessibleName=folderLabel.Text;Invalidate();
    }
    void RefreshShortcutLabels(){desktopShortcut.Text=(wantDesktop?"✓   ":"○   ")+L("Raccourci sur le bureau","Desktop shortcut","Acceso directo en el escritorio");desktopShortcut.Selected=wantDesktop;desktopShortcut.Invalidate();startShortcut.Text=(wantStart?"✓   ":"○   ")+L("Menu Démarrer","Start menu","Menú Inicio");startShortcut.Selected=wantStart;startShortcut.Invalidate();}
    void RefreshChecks(){
        if(running||complete)return;
        webReady=Package.WebViewPresent();folderReady=false;try{Package.Check(path.Text);folderReady=true;status.Text=NativeLocale.T("Le dossier doit être neuf. Environ 430 Mio après installation.");}catch(Exception ex){status.Text=ex.Message;}
        install.Enabled=webReady&&folderReady;open.Visible=!webReady;install.Width=(int)Math.Round((webReady?638:384)*dpiScale);percent.Text="0%";Invalidate();
    }
    static void Glass(Graphics g,RectangleF r,int radius,Color top,Color bot){using(var p=Round(r,radius))using(var b=new LinearGradientBrush(r,top,bot,80f))using(var pen=new Pen(Color.FromArgb(62,224,211,239))){g.FillPath(b,p);g.DrawPath(pen,p);}}
    void CheckRow(Graphics g,int y,string value,bool ok){using(var b=new SolidBrush(ok?Color.FromArgb(73,157,133):Color.FromArgb(176,123,95))){g.FillEllipse(b,49,y+3,18,18);}using(var p=new Pen(Color.FromArgb(244,248,248),1.6f)){p.StartCap=p.EndCap=LineCap.Round;if(ok){g.DrawLine(p,54,y+12,57,y+15);g.DrawLine(p,57,y+15,62,y+8);}else{g.DrawLine(p,58,y+7,58,y+13);g.DrawLine(p,58,y+16,58,y+17);}}
        using(var f=new Font("Segoe UI",12,FontStyle.Regular,GraphicsUnit.Pixel))using(var b=new SolidBrush(ink))using(var fmt=new StringFormat{LineAlignment=StringAlignment.Center,Trimming=StringTrimming.EllipsisCharacter})g.DrawString(value,f,b,new RectangleF(79,y,570,25),fmt);
    }
    protected override void OnPaintBackground(PaintEventArgs e){DrawBackdrop(e.Graphics);}
    internal void DrawBackdrop(Graphics g){
        using(var b=new LinearGradientBrush(ClientRectangle,Color.FromArgb(53,43,55),Color.FromArgb(16,19,24),65f))g.FillRectangle(b,ClientRectangle);
        using(var halo=new GraphicsPath()){halo.AddEllipse(-150,-180,690,440);using(var b=new PathGradientBrush(halo)){b.CenterColor=Color.FromArgb(48,185,160,211);b.SurroundColors=new[]{Color.Transparent};g.FillPath(b,halo);}}
    }
    protected override void OnPaint(PaintEventArgs e){
        var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;g.ScaleTransform(dpiScale,dpiScale);
        using(var p=new Pen(Color.FromArgb(55,227,213,238)))g.DrawRectangle(p,0,0,703,583);
        using(var p=new Pen(Color.FromArgb(234,207,222,244),3)){p.StartCap=p.EndCap=LineCap.Round;float[] heights={9,17,26,17,9};for(int i=0;i<5;i++)g.DrawLine(p,35+i*5,38-heights[i]/2,35+i*5,38+heights[i]/2);}
        Glass(g,new RectangleF(34,175,638,110),17,Color.FromArgb(62,52,65),Color.FromArgb(36,35,43));
        CheckRow(g,187,NativeLocale.T(Environment.Is64BitOperatingSystem?"✓ Windows x64":"× Windows x64 requis").TrimStart('✓','×',' '),Environment.Is64BitOperatingSystem);
        CheckRow(g,219,NativeLocale.T(webReady?"✓ WebView2 détecté":"× WebView2 à installer").TrimStart('✓','×',' '),webReady);
        CheckRow(g,251,NativeLocale.T("✓ Python, Node et outils audio embarqués").TrimStart('✓',' '),true);
        Glass(g,new RectangleF(34,328,506,43),12,inputColor,inputColor);
        Glass(g,new RectangleF(34,400,580,5),2,Color.FromArgb(57,52,64),Color.FromArgb(44,42,49));
        if(progress>0){var r=new RectangleF(34,400,Math.Max(2,580*progress/100),5);using(var p=Round(r,2))using(var b=new LinearGradientBrush(r,Color.FromArgb(180,161,203),Color.FromArgb(221,204,238),0f))g.FillPath(b,p);}
    }
}
static class Program{
 [STAThread] static int Main(string[] args){
  try{if(args.Length==2&&args[0]=="--integrate"){InstallIntegration.Register(args[1],true,true);return 0;}if((args.Length==2||args.Length==3)&&args[0]=="--extract"){NativeLocale.Language=args.Length==3&&NativeLocale.Valid(args[2])?args[2]:NativeLocale.SystemLanguage();Package.Install(args[1],(n,s)=>{});return 0;}Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);NativeLocale.Language=NativeLocale.SystemLanguage();Application.Run(new GlassSetup());return 0;}
  catch(Exception ex){MessageBox.Show(ex.Message,"TeleMusic Setup");return 1;}
 }
}

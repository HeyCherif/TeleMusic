using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;

partial class MusicWindow {
    MusicIsland island;
    void ToggleIsland() {
        if(island!=null&&!island.IsDisposed){island.Close();return;}
        var w=new MusicIsland(Screen.FromControl(this), command=>{
            if(command=="restore"){RestoreWindow();return;}
            if(command.StartsWith("seek:")){Post("media:"+command);return;}if(command=="toggle"||command=="prev"||command=="next")Post("media:"+command);
        });
        island=w;
        w.FormClosed+=(s,e)=>{if(island==w)island=null;Post("island:off");};
        w.Show();Post("island:on");
    }
    void CloseIsland(){if(island!=null&&!island.IsDisposed)island.Close();}
    void IslandState(string raw){
        if(island==null||island.IsDisposed||raw.Length>180000)return;
        try{
            var d=new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(raw);
            string title=Convert.ToString(d["title"]),artist=Convert.ToString(d["artist"]);
            title=title.Substring(0,Math.Min(180,title.Length));artist=artist.Substring(0,Math.Min(180,artist.Length));
            if(d.ContainsKey("waveform"))island.SetWaveform(d["waveform"] as System.Collections.IEnumerable);island.UpdateState(title,artist,Convert.ToBoolean(d["playing"]),Convert.ToDouble(d["position"]),Convert.ToDouble(d["duration"]));
        }catch{}
    }
    void IslandArt(string raw){if(island==null||island.IsDisposed||raw.Length>100000)return;island.SetArtwork(raw);}
}
sealed class MusicIsland : Form {
    readonly Action<string> action;
    readonly Screen screen;
    readonly System.Windows.Forms.Timer motion=new System.Windows.Forms.Timer{Interval=15},guard=new System.Windows.Forms.Timer{Interval=350};
    readonly System.Diagnostics.Stopwatch clock=System.Diagnostics.Stopwatch.StartNew();
    readonly Font titleFont=new Font("Segoe UI",14,FontStyle.Bold,GraphicsUnit.Pixel),artistFont=new Font("Segoe UI",11,FontStyle.Regular,GraphicsUnit.Pixel);
    Image artwork;
    string title="TeleMusic",artist="Sound in Glass";
    bool expanded,playing,preview,hidden;
    double position,duration,w=80,h=28,toW=248,toH=36,previewUntil,lastState; float[] spectrum=new float[5],targetSpectrum=new float[5]; float[] waveform=new float[0]; bool dragging; int hover;
    double velocityW,velocityH,lastFrame; Color tint=Color.FromArgb(236,142,106);
    int S(double n){return (int)Math.Round(n*DeviceDpi/96.0);}
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h,out RECT rect);
    [StructLayout(LayoutKind.Sequential)] struct RECT{public int Left,Top,Right,Bottom;}
    protected override bool ShowWithoutActivation{get{return true;}}
    protected override CreateParams CreateParams{get{var p=base.CreateParams;p.ExStyle|=0x08000000|0x80;return p;}}
    public MusicIsland(Screen monitor,Action<string> command){
        screen=monitor;action=command;AutoScaleMode=AutoScaleMode.None;FormBorderStyle=FormBorderStyle.None;
        ShowInTaskbar=false;TopMost=true;DoubleBuffered=true;StartPosition=FormStartPosition.Manual;
        BackColor=Color.Black;ForeColor=Color.White;Text="TeleMusic Dynamic Island";AccessibleName=Text;Cursor=Cursors.Hand;
        SetStyle(ControlStyles.AllPaintingInWmPaint|ControlStyles.UserPaint|ControlStyles.OptimizedDoubleBuffer|ControlStyles.ResizeRedraw,true);
        ApplyBounds();Shown+=(s,e)=>{Animate(248,36);motion.Start();guard.Start();};
        motion.Tick+=(s,e)=>Frame();guard.Tick+=(s,e)=>CheckFullscreen();
    }
    void Animate(double width,double height){
        toW=width;toH=height;if(!motion.Enabled)lastFrame=clock.Elapsed.TotalMilliseconds;motion.Start();
    }
    void Frame(){
        double now=clock.Elapsed.TotalMilliseconds;
        if(preview&&now>=previewUntil){preview=false;if(!expanded)Animate(248,36);}
        double dt=Math.Min(.05,Math.Max(.001,(now-lastFrame)/1000));lastFrame=now;
        int steps=(int)Math.Ceiling(dt/.004);double step=dt/steps;
        for(int i=0;i<steps;i++){
            velocityW+=(430*(toW-w)-32*velocityW)/.88*step;
            velocityH+=(430*(toH-h)-32*velocityH)/.88*step;
            w+=velocityW*step;h+=velocityH*step;
        }
        bool settled=Math.Abs(w-toW)<.1&&Math.Abs(h-toH)<.1&&Math.Abs(velocityW)<1&&Math.Abs(velocityH)<1;
        if(settled){w=toW;h=toH;velocityW=velocityH=0;}
        for(int i=0;i<5;i++)spectrum[i]+=(targetSpectrum[i]-spectrum[i])*.28f;ApplyBounds();if(Visible)Invalidate();
        if(settled&&!playing&&!preview)motion.Stop();
    }
    void ApplyBounds(){
        var area=screen.WorkingArea;int width=S(w),height=S(h);
        if(Width!=width||Height!=height){
            SuspendLayout();
            SetBounds(area.Left+(area.Width-width)/2,area.Top+S(8),width,height);
            using(var path=Rounded(new Rectangle(0,0,width,height),S(Math.Min(h/2,30)))){var old=Region;Region=new Region(path);if(old!=null)old.Dispose();}
            ResumeLayout(false);
        }
    }
    protected override void OnPaintBackground(PaintEventArgs e){}
    void Toggle(){expanded=!expanded;preview=false;Animate(expanded?376:248,expanded?190:36);}
    protected override void OnMouseDown(MouseEventArgs e){
        base.OnMouseDown(e);if(e.Button==MouseButtons.Right){action("restore");return;}
        if(e.Button!=MouseButtons.Left)return;
        double x=e.X*96.0/DeviceDpi,y=e.Y*96.0/DeviceDpi;
        if(expanded&&h>170&&Math.Abs(y-(h-92))<15){dragging=true;Capture=true;SeekAt(x,false);return;}if(expanded&&h>170&&y>134){double delta=x-w/2;if(Math.Abs(delta)<27)action("toggle");else if(delta>=-88&&delta<=-27)action("prev");else if(delta>=27&&delta<=88)action("next");else if(x>w-52)action("restore");else Toggle();}
        else Toggle();
    }
    void SeekAt(double x,bool commit){if(duration<=0)return;position=Math.Max(0,Math.Min(1,(x-18)/(w-36)))*duration;lastState=clock.Elapsed.TotalMilliseconds;Invalidate();if(commit)action("seek:"+position.ToString(System.Globalization.CultureInfo.InvariantCulture));}
    protected override void OnMouseMove(MouseEventArgs e){base.OnMouseMove(e);double x=e.X*96.0/DeviceDpi,y=e.Y*96.0/DeviceDpi;if(dragging)SeekAt(x,false);int next=expanded&&h>170&&y>134?(Math.Abs(x-w/2)<27?2:x>w/2-88&&x<w/2-27?1:x>w/2+27&&x<w/2+88?3:0):0;if(next!=hover){hover=next;Invalidate();}}
    protected override void OnMouseLeave(EventArgs e){base.OnMouseLeave(e);hover=0;Invalidate();}
    protected override void OnMouseUp(MouseEventArgs e){base.OnMouseUp(e);if(dragging){dragging=false;Capture=false;SeekAt(e.X*96.0/DeviceDpi,true);}}
    public void SetSpectrum(string raw){if(raw.Length>32)return;var parts=raw.Split(',');if(parts.Length!=5)return;for(int i=0;i<5;i++){int n;if(!Int32.TryParse(parts[i],out n))return;targetSpectrum[i]=Math.Max(0,Math.Min(255,n))/255f;}}
    public void SetWaveform(System.Collections.IEnumerable data){if(data==null)return;var list=new List<float>();foreach(var item in data){if(list.Count>=96)break;double v=Convert.ToDouble(item);if(Double.IsNaN(v)||Double.IsInfinity(v))v=0;list.Add((float)Math.Max(0,Math.Min(1,v)));}waveform=list.ToArray();}
    void CheckFullscreen(){
        var fg=GetForegroundWindow();if(fg==Handle||fg==IntPtr.Zero)return;
        RECT r;if(!GetWindowRect(fg,out r))return;
        var b=screen.Bounds;bool full=r.Left<=b.Left+2&&r.Top<=b.Top+2&&r.Right>=b.Right-2&&r.Bottom>=b.Bottom-2;
        if(full&&!hidden){hidden=true;Hide();}else if(!full&&hidden){hidden=false;Show();motion.Start();}
        if(expanded&&!Bounds.Contains(Cursor.Position)&&(Control.MouseButtons&MouseButtons.Left)!=0){expanded=false;Animate(248,36);}
    }
    public void UpdateState(string name,string by,bool active,double pos,double len){
        string next=String.IsNullOrWhiteSpace(name)?"TeleMusic":name;
        bool changed=next!=title||artist!=(String.IsNullOrWhiteSpace(by)?"Sound in Glass":by);
        title=next;artist=String.IsNullOrWhiteSpace(by)?"Sound in Glass":by;
        playing=active;duration=Double.IsNaN(len)||Double.IsInfinity(len)?0:Math.Max(0,len);
        if(!dragging)position=Double.IsNaN(pos)||Double.IsInfinity(pos)?0:Math.Max(0,Math.Min(pos,duration));lastState=clock.Elapsed.TotalMilliseconds;
        if(changed&&!expanded){preview=true;previewUntil=lastState+2800;Animate(288,36);}
        motion.Start();Invalidate();
    }
    public void SetArtwork(string data){
        Image nextImage=null;
        try{if(!String.IsNullOrEmpty(data)){if(!data.StartsWith("data:image/jpeg;base64,",StringComparison.Ordinal))return;var bytes=Convert.FromBase64String(data.Substring(23));using(var ms=new MemoryStream(bytes))using(var img=Image.FromStream(ms,true,true)){if(img.Width>128||img.Height>128||img.Width<1||img.Height<1)return;nextImage=new Bitmap(img);}}}catch{return;}
        var old=artwork;artwork=nextImage;if(old!=null)old.Dispose();
        if(artwork!=null){using(var sample=new Bitmap(artwork,12,12)){double rr=0,gg=0,bb=0,total=0;for(int y=0;y<12;y++)for(int x=0;x<12;x++){var c=sample.GetPixel(x,y);double weight=.1+c.GetSaturation()*c.GetBrightness();rr+=c.R*weight;gg+=c.G*weight;bb+=c.B*weight;total+=weight;}tint=Color.FromArgb((int)(rr/total*.65+85),(int)(gg/total*.65+85),(int)(bb/total*.65+85));}}Invalidate();
    }
    static Color Ink(int alpha,int value){return Color.FromArgb(Math.Max(0,Math.Min(255,alpha)),value,value,value);}
    void TextAt(Graphics g,string value,Font font,RectangleF rect,Color color){
        using(var brush=new SolidBrush(color))using(var fmt=new StringFormat{Trimming=StringTrimming.EllipsisCharacter,FormatFlags=StringFormatFlags.NoWrap,LineAlignment=StringAlignment.Center})g.DrawString(value,font,brush,rect,fmt);
    }
    protected override void OnPaint(PaintEventArgs e){
        var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;g.InterpolationMode=InterpolationMode.HighQualityBicubic;g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
        g.Clear(Color.Black);g.ScaleTransform(DeviceDpi/96f,DeviceDpi/96f);
        float width=(float)w,height=(float)h,amount=Math.Max(0,Math.Min(1,(height-36)/154)),art=24+amount*28;
        using(var path=Rounded(new Rectangle(1,1,(int)width-2,(int)height-2),(int)Math.Min(height/2,30))){
            using(var fill=new LinearGradientBrush(new RectangleF(0,0,width,height),Color.FromArgb(25,25,29),Color.FromArgb(9,10,13),90f))g.FillPath(fill,path);
            var state=g.Save();g.SetClip(path);
            using(var glowPath=new GraphicsPath()){glowPath.AddEllipse(-width*.2f,-height*.65f,width*1.4f,height*1.5f);using(var glow=new PathGradientBrush(glowPath)){glow.CenterColor=Color.FromArgb(65,tint);glow.SurroundColors=new[]{Color.FromArgb(0,tint)};g.FillPath(glow,glowPath);}}
            g.Restore(state);
            using(var edge=new Pen(Color.FromArgb(70,255,255,255),.8f))g.DrawPath(edge,path);
        }
        var rect=new Rectangle((int)(10+amount*6),(int)(6+amount*10),(int)art,(int)art);
        using(var path=Rounded(rect,(int)(12+amount*4))){
            if(artwork!=null){var state=g.Save();g.SetClip(path);g.DrawImage(artwork,rect);g.Restore(state);}
            else {using(var b=new SolidBrush(Color.FromArgb(65,tint)))g.FillPath(b,path);using(var p=new Pen(Color.White,1.5f)){g.DrawLine(p,rect.X+12,rect.Y+6,rect.X+12,rect.Y+16);g.DrawLine(p,rect.X+12,rect.Y+6,rect.X+18,rect.Y+8);g.DrawEllipse(p,rect.X+6,rect.Y+14,6,4);}}
        }
        float tx=rect.Right+9,ty=3+amount*17;
        TextAt(g,title,titleFont,new RectangleF(tx,ty,Math.Max(1,width-tx-52),17+amount*4),Color.White);
        TextAt(g,artist,artistFont,new RectangleF(tx,ty+15+amount*6,Math.Max(1,width-tx-52),14),Color.FromArgb(180,185,190));
        double elapsed=playing?Math.Max(0,clock.Elapsed.TotalMilliseconds-lastState)/1000:0;
        double current=Math.Min(duration,position+elapsed),progress=duration>0?current/duration:0;
        double time=clock.Elapsed.TotalSeconds;
        using(var pen=new Pen(tint,2.6f)){
            pen.StartCap=pen.EndCap=LineCap.Round;
            for(int i=0;i<5;i++){
                float x=width-34+i*5,y=height<60?height/2:35;
                float bar=playing?3+11*spectrum[i]:3;
                g.DrawLine(pen,x,y-bar/2,x,y+bar/2);
            }
        }
        if(amount<.9){int a=(int)(255*(1-amount));using(var p=new Pen(Color.FromArgb(a,tint),2)){p.StartCap=p.EndCap=LineCap.Round;g.DrawLine(p,14,height-2,14+(width-28)*(float)progress,height-2);}}
        if(amount>.08){
            int a=(int)(255*Math.Min(1,amount*1.2));
            float y=height-92,left=18,right=width-18;
            if(waveform.Length>0){
                float gap=(right-left)/waveform.Length;float penW=Math.Max(1,gap*.55f);
                using(var activePen=new Pen(Color.FromArgb(a,tint),penW))
                using(var idlePen=new Pen(Ink(a,64),penW)){
                    activePen.StartCap=activePen.EndCap=LineCap.Round;
                    idlePen.StartCap=idlePen.EndCap=LineCap.Round;
                    for(int i=0;i<waveform.Length;i++){float x=left+(i+.5f)*gap,bar=3+waveform[i]*20;g.DrawLine(i/(float)waveform.Length<=progress?activePen:idlePen,x,y-bar/2,x,y+bar/2);}
                }
            }
            else using(var p=new Pen(Ink(a,62),3)){p.StartCap=p.EndCap=LineCap.Round;g.DrawLine(p,left,y,right,y);}
            if(waveform.Length==0)using(var p=new Pen(Color.FromArgb(a,tint),3)){p.StartCap=p.EndCap=LineCap.Round;g.DrawLine(p,left,y,left+(right-left)*(float)progress,y);}
            TextAt(g,FormatTime(current),artistFont,new RectangleF(left-3,y+13,60,15),Ink(a,170));
            using(var brush=new SolidBrush(Ink(a,170)))using(var fmt=new StringFormat{Alignment=StringAlignment.Far,LineAlignment=StringAlignment.Center})g.DrawString("-"+FormatTime(Math.Max(0,duration-current)),artistFont,brush,new RectangleF(right-60,y+13,60,15),fmt);
            float cy=height-34,cx=width/2;
            if(hover==1||hover==3){using(var b=new SolidBrush(Ink(a,45)))g.FillEllipse(b,cx+(hover==1?-60:60)-20,cy-20,40,40);}using(var b=new SolidBrush(Ink(a,hover==2?210:242)))g.FillEllipse(b,cx-24,cy-24,48,48);
            DrawIcon(g,cx-60,cy,"prev",a);DrawIcon(g,cx,cy,playing?"pause":"play",a);DrawIcon(g,cx+60,cy,"next",a);
            using(var p=new Pen(Ink(a,165),1.5f)){p.StartCap=p.EndCap=LineCap.Round;g.DrawLine(p,width-33,cy+5,width-24,cy-4);g.DrawLine(p,width-30,cy-4,width-24,cy-4);g.DrawLine(p,width-24,cy-4,width-24,cy+2);}
        }
    }
    static string FormatTime(double seconds){
        var t=TimeSpan.FromSeconds(Math.Min(359999,Math.Max(0,seconds)));
        return t.TotalHours>=1?((int)t.TotalHours)+":"+t.Minutes.ToString("00")+":"+t.Seconds.ToString("00"):t.Minutes+":"+t.Seconds.ToString("00");
    }
    void DrawIcon(Graphics g,float x,float y,string type,int alpha){
        float size=type=="play"||type=="pause"?11:8;
        using(var b=new SolidBrush(Ink(alpha,type=="play"||type=="pause"?20:245))){
            if(type=="pause"){
                using(var l=Rounded(new Rectangle((int)x-8,(int)y-11,6,22),3))g.FillPath(b,l);
                using(var r=Rounded(new Rectangle((int)x+2,(int)y-11,6,22),3))g.FillPath(b,r);
                return;
            }
            int d=type=="prev"?-1:1;
            g.FillPolygon(b,new PointF[]{new PointF(x-size*d,y-size),new PointF(x-size*d,y+size),new PointF(x+(size+2)*d,y)});
            if(type!="play")g.FillRectangle(b,x+10*d-1,y-8,2.5f,16);
        }
    }
    static GraphicsPath Rounded(Rectangle r,int radius){int d=Math.Max(2,Math.Min(Math.Min(r.Width,r.Height),radius*2));var p=new GraphicsPath();p.AddArc(r.X,r.Y,d,d,180,90);p.AddArc(r.Right-d,r.Y,d,d,270,90);p.AddArc(r.Right-d,r.Bottom-d,d,d,0,90);p.AddArc(r.X,r.Bottom-d,d,d,90,90);p.CloseFigure();return p;}
    protected override void Dispose(bool disposing){if(disposing){motion.Dispose();guard.Dispose();if(artwork!=null)artwork.Dispose();titleFont.Dispose();artistFont.Dispose();}base.Dispose(disposing);}
}
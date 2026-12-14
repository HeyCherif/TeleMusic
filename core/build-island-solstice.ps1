$ErrorActionPreference='Stop'
Set-Location 'E:\TeleMusic-v2 (1)\TeleMusic'
$p=(Resolve-Path 'core\MusicIsland.cs').Path
$s=[IO.File]::ReadAllText($p)
Copy-Item $p ($p+'.pre-solstice.backup') -Force
function R([string]$a,[string]$b){if(!$script:s.Contains($a)){throw "Missing: $a"};$script:s=$script:s.Replace($a,$b)}
R 'const double AnimationMs=360;' 'double velocityW,velocityH,lastFrame; Color tint=Color.FromArgb(236,142,106);'
R 'toW=172,toH=38' 'toW=248,toH=36'
R 'Animate(172,38)' 'Animate(248,36)'
R 'expanded?354:172,expanded?164:38' 'expanded?376:248,expanded?190:36'
R 'Animate(294,54)' 'Animate(288,36)'
R 'fromW=w;fromH=h;toW=width;toH=height;started=clock.Elapsed.TotalMilliseconds;motion.Start();' 'toW=width;toH=height;if(!motion.Enabled)lastFrame=clock.Elapsed.TotalMilliseconds;motion.Start();'
$a=$s.IndexOf('        double t=Math.Min(1,')
$b=$s.IndexOf('    void ApplyBounds()', $a)
$s=$s.Substring(0,$a)+@'
        double dt=Math.Min(.05,Math.Max(.001,(now-lastFrame)/1000));lastFrame=now;
        int steps=(int)Math.Ceiling(dt/.004);double step=dt/steps;
        for(int i=0;i<steps;i++){
            velocityW+=(430*(toW-w)-32*velocityW)/.88*step;
            velocityH+=(430*(toH-h)-32*velocityH)/.88*step;
            w+=velocityW*step;h+=velocityH*step;
        }
        bool settled=Math.Abs(w-toW)<.1&&Math.Abs(h-toH)<.1&&Math.Abs(velocityW)<1&&Math.Abs(velocityH)<1;
        if(settled){w=toW;h=toH;velocityW=velocityH=0;}
        ApplyBounds();if(Visible)Invalidate();
        if(settled&&!playing&&!preview)motion.Stop();
    }
'@+[Environment]::NewLine+$s.Substring($b)
R 'S(Math.Min(h/2,32))' 'S(Math.Min(h/2,30))'
R 'var old=artwork;artwork=nextImage;if(old!=null)old.Dispose();Invalidate();' @'
var old=artwork;artwork=nextImage;if(old!=null)old.Dispose();
        if(artwork!=null){using(var sample=new Bitmap(artwork,12,12)){double rr=0,gg=0,bb=0,total=0;for(int y=0;y<12;y++)for(int x=0;x<12;x++){var c=sample.GetPixel(x,y);double weight=.1+c.GetSaturation()*c.GetBrightness();rr+=c.R*weight;gg+=c.G*weight;bb+=c.B*weight;total+=weight;}tint=Color.FromArgb((int)(rr/total*.65+85),(int)(gg/total*.65+85),(int)(bb/total*.65+85));}}Invalidate();
'@
R 'if(expanded&&h>145&&y>111){double delta=x-w/2;if(Math.Abs(delta)<27)action("toggle");else if(delta>=-88&&delta<=-27)action("prev");else if(delta>=27&&delta<=88)action("next");else if(x>w-43)action("restore");else Toggle();}' 'if(expanded&&h>170&&y>134){double delta=x-w/2;if(Math.Abs(delta)<27)action("toggle");else if(delta>=-88&&delta<=-27)action("prev");else if(delta>=27&&delta<=88)action("next");else if(x>w-52)action("restore");else Toggle();}'
$a=$s.IndexOf('        g.Clear(Color.Black);')
$b=$s.IndexOf('    static string FormatTime', $a)
$s=$s.Substring(0,$a)+@'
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
                float bar=playing?(float)(4+9*Math.Abs(Math.Sin(time*5.5+i*1.15))):3;
                g.DrawLine(pen,x,y-bar/2,x,y+bar/2);
            }
        }
        if(amount<.9){int a=(int)(255*(1-amount));using(var p=new Pen(Color.FromArgb(a,tint),2)){p.StartCap=p.EndCap=LineCap.Round;g.DrawLine(p,14,height-2,14+(width-28)*(float)progress,height-2);}}
        if(amount>.08){
            int a=(int)(255*Math.Min(1,amount*1.2));
            float y=height-92,left=18,right=width-18;
            using(var p=new Pen(Ink(a,62),3)){p.StartCap=p.EndCap=LineCap.Round;g.DrawLine(p,left,y,right,y);}
            using(var p=new Pen(Color.FromArgb(a,tint),3)){p.StartCap=p.EndCap=LineCap.Round;g.DrawLine(p,left,y,left+(right-left)*(float)progress,y);}
            TextAt(g,FormatTime(current),artistFont,new RectangleF(left-3,y+7,60,15),Ink(a,170));
            using(var brush=new SolidBrush(Ink(a,170)))using(var fmt=new StringFormat{Alignment=StringAlignment.Far,LineAlignment=StringAlignment.Center})g.DrawString("-"+FormatTime(Math.Max(0,duration-current)),artistFont,brush,new RectangleF(right-60,y+7,60,15),fmt);
            float cy=height-34,cx=width/2;
            using(var b=new SolidBrush(Ink(a,242)))g.FillEllipse(b,cx-24,cy-24,48,48);
            DrawIcon(g,cx-60,cy,"prev",a);DrawIcon(g,cx,cy,playing?"pause":"play",a);DrawIcon(g,cx+60,cy,"next",a);
            using(var p=new Pen(Ink(a,165),1.5f)){p.StartCap=p.EndCap=LineCap.Round;g.DrawLine(p,width-33,cy+5,width-24,cy-4);g.DrawLine(p,width-30,cy-4,width-24,cy-4);g.DrawLine(p,width-24,cy-4,width-24,cy+2);}
        }
    }
'@+[Environment]::NewLine+$s.Substring($b)
R 'using(var b=new SolidBrush(Ink(alpha,245)))' 'using(var b=new SolidBrush(Ink(alpha,type=="play"||type=="pause"?20:245)))'
[IO.File]::WriteAllText($p,$s)
$dest='E:\TeleMusic-Releases\TeleMusic-Desktop-Phase-05-Island\desktop'
$csc="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
& $csc /nologo /target:winexe /platform:x64 /resource:core\release-public.xml,release-public.xml "/out:$dest\TeleMusic-Island-Solstice.exe" /win32manifest:desktop\TeleMusic.manifest "/win32icon:$dest\TeleMusic.ico" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Web.Extensions.dll "/r:$dest\Microsoft.Web.WebView2.Core.dll" "/r:$dest\Microsoft.Web.WebView2.WinForms.dll" desktop\TeleMusic-Portable.cs core\LaunchPalette.cs core\NativeLocale.cs core\PortablePaths.cs core\CoreUpdatePortable.cs core\CoreServicesPortable.cs core\CoreDiscordPortable.cs core\CoreImportPortable.cs core\CoreAsrPortable.cs core\ReleaseTrust.cs core\MusicIsland.cs
if($LASTEXITCODE){throw 'Compile failed'}
Get-Item "$dest\TeleMusic-Island-Solstice.exe" | Select-Object FullName,Length

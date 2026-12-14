$ErrorActionPreference='Stop'
Set-Location 'E:\TeleMusic-v2 (1)\TeleMusic'
$p=(Resolve-Path 'core\MusicIsland.cs').Path
$s=[IO.File]::ReadAllText($p)
Copy-Item $p ($p+'.pre-v3.backup') -Force
function Replace-Exact([string]$a,[string]$b){
 if(!$script:s.Contains($a)){throw "Missing source: $a"}
 $script:s=$script:s.Replace($a,$b)
}
Replace-Exact 'const double AnimationMs=420;' 'const double AnimationMs=360;'
Replace-Exact 'new Font("Segoe UI",11,FontStyle.Bold),artistFont=new Font("Segoe UI",9)' 'new Font("Segoe UI",14,FontStyle.Bold,GraphicsUnit.Pixel),artistFont=new Font("Segoe UI",11,FontStyle.Regular,GraphicsUnit.Pixel)'
Replace-Exact 'expanded?342:188,expanded?158:40' 'expanded?354:172,expanded?164:38'
Replace-Exact 'toW=188,toH=40' 'toW=172,toH=38'
Replace-Exact 'Animate(188,40)' 'Animate(172,38)'
Replace-Exact 'Animate(302,52)' 'Animate(294,54)'
Replace-Exact 'S(Math.Min(h/2,26))' 'S(Math.Min(h/2,32))'
Replace-Exact 'double k=t==1?1:1-Math.Pow(1-t,4);' 'double k=t==1?1:1-(1+7*t)*Math.Exp(-7*t);'
# Normalize critically damped curve to avoid terminal jump.
Replace-Exact '1-(1+7*t)*Math.Exp(-7*t)' '(1-(1+7*t)*Math.Exp(-7*t))/(1-8*Math.Exp(-7))'
Replace-Exact 'artist!=by;' 'artist!=(String.IsNullOrWhiteSpace(by)?"Sound in Glass":by);'
Replace-Exact 'if(expanded&&h>145&&y>103){if(x>142&&x<200)action("toggle");else if(x>86&&x<142)action("prev");else if(x>200&&x<256)action("next");else if(x>286)action("restore");else Toggle();}' 'if(expanded&&h>145&&y>111){double delta=x-w/2;if(Math.Abs(delta)<27)action("toggle");else if(delta>=-88&&delta<=-27)action("prev");else if(delta>=27&&delta<=88)action("next");else if(x>w-43)action("restore");else Toggle();}'
$a=$s.IndexOf('        g.Clear(Color.Black);')
$b=$s.IndexOf('    static GraphicsPath Rounded(', $a)
if($a -lt 0 -or $b -lt 0){throw 'Paint block missing'}
$paint=@'
        g.Clear(Color.Black);g.ScaleTransform(DeviceDpi/96f,DeviceDpi/96f);
        float width=(float)w,height=(float)h,amount=Math.Max(0,Math.Min(1,(height-54)/110)),art=24+amount*32;
        using(var path=Rounded(new Rectangle(1,1,(int)width-2,(int)height-2),(int)Math.Min(height/2,31)))
        using(var fill=new LinearGradientBrush(new RectangleF(0,0,width,height),Color.FromArgb(17,17,19),Color.FromArgb(3,3,4),90f))
        using(var edge=new Pen(Color.FromArgb(42,42,45),.8f)){g.FillPath(fill,path);g.DrawPath(edge,path);}
        var rect=new Rectangle((int)(9+amount*7),(int)(7+amount*8),(int)art,(int)art);
        using(var path=Rounded(rect,(int)(6+amount*7))){
            if(artwork!=null){var state=g.Save();g.SetClip(path);g.DrawImage(artwork,rect);g.Restore(state);}
            else {using(var b=new SolidBrush(Color.FromArgb(36,36,40)))g.FillPath(b,path);TextAt(g,"♪",titleFont,rect,Color.White);}
        }
        int info=(int)(255*Math.Max(0,Math.Min(1,(width-185)/85)));
        if(info>0){
            float tx=rect.Right+11,ty=9+amount*10;
            TextAt(g,title,titleFont,new RectangleF(tx,ty,width-tx-49,21),Ink(info,245));
            TextAt(g,artist,artistFont,new RectangleF(tx,ty+22,width-tx-49,15),Ink(info,151));
        }
        double time=clock.Elapsed.TotalSeconds;
        using(var pen=new Pen(Color.FromArgb(195,205,200),2.2f)){
            pen.StartCap=pen.EndCap=LineCap.Round;
            for(int i=0;i<5;i++){
                float x=width-34+i*5,y=height<60?height/2:32;
                float bar=playing?(float)(4+10*Math.Abs(Math.Sin(time*5+i*1.2))):3;
                g.DrawLine(pen,x,y-bar/2,x,y+bar/2);
            }
        }
        if(amount>.03){
            int a=(int)(255*amount);
            float y=height-72,left=19,right=width-19;
            double elapsed=playing?Math.Max(0,clock.Elapsed.TotalMilliseconds-lastState)/1000:0;
            double current=Math.Min(duration,position+elapsed),progress=duration>0?current/duration:0;
            using(var p=new Pen(Ink(a,53),3)){p.StartCap=p.EndCap=LineCap.Round;g.DrawLine(p,left,y,right,y);}
            using(var p=new Pen(Ink(a,226),3)){p.StartCap=p.EndCap=LineCap.Round;g.DrawLine(p,left,y,left+(right-left)*(float)progress,y);}
            TextAt(g,FormatTime(current),artistFont,new RectangleF(left-3,y+6,60,15),Ink(a,145));
            using(var brush=new SolidBrush(Ink(a,145)))using(var fmt=new StringFormat{Alignment=StringAlignment.Far,LineAlignment=StringAlignment.Center})g.DrawString("-"+FormatTime(Math.Max(0,duration-current)),artistFont,brush,new RectangleF(right-60,y+6,60,15),fmt);
            float cy=height-27,cx=width/2;
            DrawIcon(g,cx-60,cy,"prev",a);DrawIcon(g,cx,cy,playing?"pause":"play",a);DrawIcon(g,cx+60,cy,"next",a);
            using(var p=new Pen(Ink(a,150),1.5f)){p.StartCap=p.EndCap=LineCap.Round;g.DrawLine(p,width-29,cy+5,width-20,cy-4);g.DrawLine(p,width-26,cy-4,width-20,cy-4);g.DrawLine(p,width-20,cy-4,width-20,cy+2);}
        }
    }
    static string FormatTime(double seconds){
        var t=TimeSpan.FromSeconds(Math.Min(359999,Math.Max(0,seconds)));
        return t.TotalHours>=1?((int)t.TotalHours)+":"+t.Minutes.ToString("00")+":"+t.Seconds.ToString("00"):t.Minutes+":"+t.Seconds.ToString("00");
    }
    void DrawIcon(Graphics g,float x,float y,string type,int alpha){
        float size=type=="play"||type=="pause"?11:8;
        using(var b=new SolidBrush(Ink(alpha,245))){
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
'@
$s=$s.Substring(0,$a)+$paint+[Environment]::NewLine+$s.Substring($b)
[IO.File]::WriteAllText($p,$s)
$dest='E:\TeleMusic-Releases\TeleMusic-Desktop-Phase-05-Island\desktop'
$csc="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
& $csc /nologo /target:winexe /platform:x64 /resource:core\release-public.xml,release-public.xml "/out:$dest\TeleMusic-Island-V3.exe" /win32manifest:desktop\TeleMusic.manifest "/win32icon:$dest\TeleMusic.ico" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Web.Extensions.dll "/r:$dest\Microsoft.Web.WebView2.Core.dll" "/r:$dest\Microsoft.Web.WebView2.WinForms.dll" desktop\TeleMusic-Portable.cs core\LaunchPalette.cs core\NativeLocale.cs core\PortablePaths.cs core\CoreUpdatePortable.cs core\CoreServicesPortable.cs core\CoreDiscordPortable.cs core\CoreImportPortable.cs core\CoreAsrPortable.cs core\ReleaseTrust.cs core\MusicIsland.cs
if($LASTEXITCODE){throw 'Compile failed'}
Get-Item "$dest\TeleMusic-Island-V3.exe" | Select-Object FullName,Length

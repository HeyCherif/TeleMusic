using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Text.RegularExpressions;

// Only the last theme and its three RGB values are retained, never artwork or paths.
sealed class LaunchPalette {
    const string Default="glass:1:b76c52:693f30:374458";
    static readonly Regex Valid=new Regex(@"\A(glass|adaptive|midnight|frosted|oled):[01](:[0-9a-f]{6}){3}\z");
    readonly string theme;
    readonly bool living;
    readonly Color deep,cool;
    public readonly Color Accent;
    static string FileName {get{return Path.Combine(PortablePaths.Data,"launch-palette.txt");}}
    public static void Save(string raw){
        if(raw.Length>50||!Valid.IsMatch(raw))return;
        try{
            if(!File.Exists(FileName)||new FileInfo(FileName).Length>64||File.ReadAllText(FileName)!=raw)
                File.WriteAllText(FileName,raw);
        }catch(IOException){}catch(UnauthorizedAccessException){}
    }
    public LaunchPalette(){
        string raw=Default;
        try{
            var info=new FileInfo(FileName);
            if(info.Exists&&info.Length<=64){
                var saved=File.ReadAllText(FileName);
                if(Valid.IsMatch(saved))raw=saved;
            }
        }catch(IOException){}catch(UnauthorizedAccessException){}
        var parts=raw.Split(':');
        theme=parts[0];living=parts[1]=="1";
        Accent=Hex(parts[2]);deep=Hex(parts[3]);cool=Hex(parts[4]);
    }
    static Color Hex(string s){return Color.FromArgb(255,Color.FromArgb(Convert.ToInt32(s,16)));}
    public static Color Mix(Color a,Color b,double amount){
        double f=Math.Min(1,Math.Max(0,amount));
        return Color.FromArgb((int)Math.Round(a.R+(b.R-a.R)*f),(int)Math.Round(a.G+(b.G-a.G)*f),(int)Math.Round(a.B+(b.B-a.B)*f));
    }
    static double Radius(double x,double y,double cx,double cy,double rx,double ry){
        double dx=(x-cx)/rx,dy=(y-cy)/ry;
        return Math.Sqrt(dx*dx+dy*dy);
    }
    // CSS radial-gradient(ellipse at ...), default farthest-corner size.
    static double Corner(double x,double y,double cx,double cy){
        return Radius(x,y,cx,cy,Math.Max(cx,1-cx),Math.Max(cy,1-cy))/Math.Sqrt(2);
    }
    Color Pixel(double x,double y,double aspect){
        if(theme=="oled")return Color.Black;
        Color c;
        if(theme=="midnight"){
            c=Mix(Color.FromArgb(8,12,24),Color.FromArgb(32,45,78),1-Corner(x,y,.72,.12)/.56);
        }else if(theme=="frosted"){
            double d=aspect*Math.Sin(40*Math.PI/180)/Math.Cos(40*Math.PI/180);
            c=Mix(Color.FromArgb(40,57,77),Color.FromArgb(21,32,46),(x*d+y)/(d+1));
            c=Mix(c,Color.FromArgb(86,115,137),1-Corner(x,y,.68,.1)/.66);
        }else if(theme=="adaptive"){
            c=Mix(Color.FromArgb(16,19,24),deep,.48*(1-Corner(x,y,0,.9)/.75));
            c=Mix(c,Accent,.48*(1-Corner(x,y,.65,.1)/.66));
        }else{
            // Match .ambient-backdrop including premultiplied alpha between color stops.
            var mid=Color.FromArgb(14,17,22);
            c=y<.55?Mix(Color.FromArgb(19,22,29),mid,y/.55):Mix(mid,Color.FromArgb(12,14,19),(y-.55)/.45);
            c=Mix(c,cool,.28*(1-Radius(x,y,.88,.84,.56,.52)/.70));
            c=Mix(c,deep,.30*(1-Radius(x,y,.14,.78,.64,.58)/.68));
            double r=Radius(x,y,.62,.14,.78,.62);
            if(r<.44){
                double t=r/.44,alpha=.34-.18*t;
                c=Mix(c,Mix(Accent,deep,.16*t/alpha),alpha);
            }else c=Mix(c,deep,.16*(1-(r-.44)/.32));
        }
        if(living){
            var light=Mix(c,cool,.19*(1-Radius(x,y,.068,.86,.504,.588)/.8));
            light=Mix(light,Accent,.17*(1-Radius(x,y,.704,.176,.576,.528)/.78));
            light=Mix(light,Accent,.02*(1-Radius(x,y,.5,.95,.5,.35)/.85));
            c=Mix(c,light,.8);
        }
        return c;
    }
    public Bitmap Draw(int width,int height){
        // A small color field avoids per-frame gradient work on large screens.
        using(var field=new Bitmap(192,120)){
            for(int y=0;y<field.Height;y++)for(int x=0;x<field.Width;x++)
                field.SetPixel(x,y,Pixel((x+.5)/field.Width,(y+.5)/field.Height,(double)width/height));
            var result=new Bitmap(width,height);
            using(var g=Graphics.FromImage(result)){
                g.InterpolationMode=InterpolationMode.Bilinear;
                using(var attrs=new System.Drawing.Imaging.ImageAttributes()){
                    attrs.SetWrapMode(WrapMode.TileFlipXY);
                    g.DrawImage(field,new Rectangle(0,0,width,height),0,0,field.Width,field.Height,GraphicsUnit.Pixel,attrs);
                }
            }
            return result;
        }
    }
}

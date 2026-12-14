$ErrorActionPreference='Stop'
Set-Location 'E:\TeleMusic-v2 (1)\TeleMusic'
function Patch($p,$pairs){
 $p=(Resolve-Path $p).Path
 $s=[IO.File]::ReadAllText($p)
 Copy-Item $p ($p+'.pre-island-live.backup') -Force
 foreach($pair in $pairs){if(!$s.Contains($pair[0])){throw "Missing: $($pair[0])"};$s=$s.Replace($pair[0],$pair[1])}
 [IO.File]::WriteAllText($p,$s)
}
Patch 'components\TeleMusicApp.tsx' (,@('useDesktopIsland(currentTrack,isPlaying,currentTimeSec,durationSec);','useDesktopIsland(currentTrack,isPlaying,currentTimeSec,durationSec,readSpectrum);'))
Patch 'hooks\use-native-media.ts' (,@("switch(e.data){","if(typeof e.data==='string'&&e.data.startsWith('media:seek:')){const t=Number(e.data.slice(11));if(Number.isFinite(t)&&t>=0)ref.current.seek(t);return;}switch(e.data){"))
Patch 'hooks\use-desktop-island.ts' @(
 ,@('duration:number){','duration:number,readSpectrum:(bins:Uint8Array<ArrayBuffer>)=>number){')
 ,@("playing,position:Math.floor(position),duration}","playing,position,duration,waveform:track?.waveform?.slice(0,96)||[]}")
 ,@('Math.floor(position),duration]);','Math.floor(position),duration]);')
 ,@(' const [open,setOpen]=useState(false);',@'
 const [open,setOpen]=useState(false);
 useEffect(()=>{if(!open||!playing)return;const host=nativeBridge();if(!host)return;
 const bins=new Uint8Array(1024),edges=[40,160,400,1000,3000,9000];
 const timer=window.setInterval(()=>{const hz=readSpectrum(bins);const levels=edges.slice(0,5).map((f,i)=>{if(!hz)return 0;let sum=0,count=0;for(let j=Math.max(1,Math.floor(f/hz));j<Math.min(bins.length,Math.ceil(edges[i+1]/hz));j++){sum+=bins[j];count++;}return count?Math.round(sum/count):0;});host.postMessage('island:spectrum:'+levels.join(','));},50);
 return()=>clearInterval(timer);},[open,playing,readSpectrum]);
'@)
)
Patch 'desktop\TeleMusic-Portable.cs' (,@('if(cmd.StartsWith("island:art:"))','if(cmd.StartsWith("island:spectrum:")){if(island!=null&&!island.IsDisposed)island.SetSpectrum(cmd.Substring(16));return;}if(cmd.StartsWith("island:art:"))'))
Patch 'core\MusicIsland.cs' @(
 ,@('if(command=="toggle"','if(command.StartsWith("seek:")){Post("media:"+command);return;}if(command=="toggle"')
 ,@('island.UpdateState(title,artist,','if(d.ContainsKey("waveform"))island.SetWaveform(d["waveform"] as System.Collections.IEnumerable);island.UpdateState(title,artist,')
 ,@('double position,duration,fromW=80,fromH=28,w=80,h=28,toW=248,toH=36,started,previewUntil,lastState;','double position,duration,w=80,h=28,toW=248,toH=36,previewUntil,lastState; float[] spectrum=new float[5],targetSpectrum=new float[5]; float[] waveform=new float[0]; bool dragging; int hover;')
 ,@('ApplyBounds();if(Visible)Invalidate();','for(int i=0;i<5;i++)spectrum[i]+=(targetSpectrum[i]-spectrum[i])*.28f;ApplyBounds();if(Visible)Invalidate();')
 ,@('        if(expanded&&h>170&&y>134)', '        if(expanded&&h>170&&Math.Abs(y-(h-92))<15){dragging=true;Capture=true;SeekAt(x,false);return;}if(expanded&&h>170&&y>134)')
 ,@('    void CheckFullscreen(){',@'
    void SeekAt(double x,bool commit){if(duration<=0)return;position=Math.Max(0,Math.Min(1,(x-18)/(w-36)))*duration;lastState=clock.Elapsed.TotalMilliseconds;Invalidate();if(commit)action("seek:"+position.ToString(System.Globalization.CultureInfo.InvariantCulture));}
    protected override void OnMouseMove(MouseEventArgs e){base.OnMouseMove(e);double x=e.X*96.0/DeviceDpi,y=e.Y*96.0/DeviceDpi;if(dragging)SeekAt(x,false);int next=expanded&&h>170&&y>134?(Math.Abs(x-w/2)<27?2:x>w/2-88&&x<w/2-27?1:x>w/2+27&&x<w/2+88?3:0):0;if(next!=hover){hover=next;Invalidate();}}
    protected override void OnMouseLeave(EventArgs e){base.OnMouseLeave(e);hover=0;Invalidate();}
    protected override void OnMouseUp(MouseEventArgs e){base.OnMouseUp(e);if(dragging){dragging=false;Capture=false;SeekAt(e.X*96.0/DeviceDpi,true);}}
    public void SetSpectrum(string raw){if(raw.Length>32)return;var parts=raw.Split(',');if(parts.Length!=5)return;for(int i=0;i<5;i++){int n;if(!Int32.TryParse(parts[i],out n))return;targetSpectrum[i]=Math.Max(0,Math.Min(255,n))/255f;}}
    public void SetWaveform(System.Collections.IEnumerable data){if(data==null)return;var list=new List<float>();foreach(var item in data){if(list.Count>=96)break;double v=Convert.ToDouble(item);if(Double.IsNaN(v)||Double.IsInfinity(v))v=0;list.Add((float)Math.Max(0,Math.Min(1,v)));}waveform=list.ToArray();}
    void CheckFullscreen(){
'@)
 ,@('position=Double.IsNaN(pos)','if(!dragging)position=Double.IsNaN(pos)')
 ,@('float bar=playing?(float)(4+9*Math.Abs(Math.Sin(time*5.5+i*1.15))):3;','float bar=playing?3+11*spectrum[i]:3;')
 ,@('using(var p=new Pen(Ink(a,62),3)){p.StartCap=p.EndCap=LineCap.Round;g.DrawLine(p,left,y,right,y);}',@'
            if(waveform.Length>0){float gap=(right-left)/waveform.Length;for(int i=0;i<waveform.Length;i++){float x=left+(i+.5f)*gap,bar=3+waveform[i]*20;using(var p=new Pen(i/(float)waveform.Length<=progress?Color.FromArgb(a,tint):Ink(a,64),Math.Max(1,gap*.55f))){p.StartCap=p.EndCap=LineCap.Round;g.DrawLine(p,x,y-bar/2,x,y+bar/2);}}}
            else using(var p=new Pen(Ink(a,62),3)){p.StartCap=p.EndCap=LineCap.Round;g.DrawLine(p,left,y,right,y);}
'@)
 ,@('using(var p=new Pen(Color.FromArgb(a,tint),3))','if(waveform.Length==0)using(var p=new Pen(Color.FromArgb(a,tint),3))')
 ,@('y+7,60,15','y+13,60,15')
 ,@('using(var b=new SolidBrush(Ink(a,242)))g.FillEllipse(b,cx-24,cy-24,48,48);','if(hover==1||hover==3){using(var b=new SolidBrush(Ink(a,45)))g.FillEllipse(b,cx+(hover==1?-60:60)-20,cy-20,40,40);}using(var b=new SolidBrush(Ink(a,hover==2?210:242)))g.FillEllipse(b,cx-24,cy-24,48,48);')
)
$dest='E:\TeleMusic-Releases\TeleMusic-Desktop-Phase-05-Island'
$csc="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
& $csc /nologo /target:winexe /platform:x64 /resource:core\release-public.xml,release-public.xml "/out:$dest\desktop\TeleMusic-Island-Live.exe" /win32manifest:desktop\TeleMusic.manifest "/win32icon:$dest\desktop\TeleMusic.ico" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Web.Extensions.dll "/r:$dest\desktop\Microsoft.Web.WebView2.Core.dll" "/r:$dest\desktop\Microsoft.Web.WebView2.WinForms.dll" desktop\TeleMusic-Portable.cs core\LaunchPalette.cs core\NativeLocale.cs core\PortablePaths.cs core\CoreUpdatePortable.cs core\CoreServicesPortable.cs core\CoreDiscordPortable.cs core\CoreImportPortable.cs core\CoreAsrPortable.cs core\ReleaseTrust.cs core\MusicIsland.cs
if($LASTEXITCODE){throw 'Compile failed'}
& node core/node_modules/vite/bin/vite.js build --config core/vite.import.config.mjs --outDir "$dest\core\dist-island-live" --emptyOutDir --logLevel error
if($LASTEXITCODE){throw 'Vite failed'}
Write-Output 'BUILD OK'

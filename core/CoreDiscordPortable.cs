using System;
using System.IO;
using System.IO.Pipes;
using System.Text;
using System.Diagnostics;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;

internal sealed class PresencePipe:IDisposable{
 readonly JavaScriptSerializer json=new JavaScriptSerializer{MaxJsonLength=65536};
 NamedPipeClientStream pipe;
 internal bool Connected {get{return pipe!=null&&pipe.IsConnected;}}
 async Task<byte[]> Read(int count){
  var b=new byte[count];int pos=0;
  while(pos<count){var t=pipe.ReadAsync(b,pos,count-pos);if(await Task.WhenAny(t,Task.Delay(1800))!=t)throw new IOException("Timeout");int n=await t;if(n==0)throw new IOException("Closed");pos+=n;}return b;
 }
 async Task Send(int op,object payload){
  byte[] b=Encoding.UTF8.GetBytes(json.Serialize(payload)),frame=new byte[8+b.Length];
  Buffer.BlockCopy(BitConverter.GetBytes(op),0,frame,0,4);Buffer.BlockCopy(BitConverter.GetBytes(b.Length),0,frame,4,4);Buffer.BlockCopy(b,0,frame,8,b.Length);
  var t=pipe.WriteAsync(frame,0,frame.Length);if(await Task.WhenAny(t,Task.Delay(1800))!=t)throw new IOException("Timeout");await t;
 }
 async Task<Dictionary<string,object>> Response(string nonce){
  for(int i=0;i<8;i++){var h=await Read(8);int op=BitConverter.ToInt32(h,0),n=BitConverter.ToInt32(h,4);if(n<0||n>65536)throw new IOException("Invalid frame");
   var d=json.Deserialize<Dictionary<string,object>>(Encoding.UTF8.GetString(await Read(n)));
   if(op==3){await Send(4,d);continue;}if(op!=1)throw new IOException("Discord closed");
   object evt,reply;d.TryGetValue("evt",out evt);d.TryGetValue("nonce",out reply);if((string)evt=="ERROR")throw new IOException("Discord rejected request");
   if(nonce==null&&(string)evt=="READY"||nonce!=null&&(string)reply==nonce)return d;
  }throw new IOException("No response");
 }
 public async Task Connect(string id,string prefix="discord-ipc-"){
  Dispose();for(int i=0;i<10;i++){var p=new NamedPipeClientStream(".",prefix+i,PipeDirection.InOut,PipeOptions.Asynchronous);try{await Task.Run(()=>p.Connect(100));pipe=p;break;}catch{p.Dispose();}}
  if(pipe==null)throw new IOException("Discord absent");await Send(0,new {v=1,client_id=id});await Response(null);
 }
 public async Task Set(object activity){
  string nonce=Guid.NewGuid().ToString("N");await Send(1,new {cmd="SET_ACTIVITY",args=new {pid=Process.GetCurrentProcess().Id,activity=activity},nonce=nonce});await Response(nonce);
 }
 public void Dispose(){if(pipe!=null){pipe.Dispose();pipe=null;}}
}
partial class MusicWindow{
 readonly JavaScriptSerializer presenceJson=new JavaScriptSerializer{MaxJsonLength=8192};
 readonly PresencePipe presence=new PresencePipe();
 Timer presenceTimer;bool presenceBusy=false,presenceEnabled=false,presenceDirty=false,presencePublished=false;
 string presenceId="",connectedId="",presenceTitle="",presenceArtist="";
 long presenceStart=0,presenceEnd=0;
 void InitPresence(){presenceTimer=new Timer{Interval=15000};presenceTimer.Tick+=(s,e)=>RefreshPresence();presenceTimer.Start();}
 string CleanPresence(object value){string s=value as string??"";s=s.Trim();return s.Length>120?s.Substring(0,120):s;}
 void ReceivePresence(string raw){
  if(raw.Length>6000)return;
  try{var d=presenceJson.Deserialize<Dictionary<string,object>>(raw);object id,enabled,title,artist,position,duration;
   d.TryGetValue("id",out id);d.TryGetValue("enabled",out enabled);d.TryGetValue("title",out title);d.TryGetValue("artist",out artist);d.TryGetValue("position",out position);d.TryGetValue("duration",out duration);
   const string client="1580960201786531852";bool valid=true;
   presenceEnabled=valid&&enabled is bool&&(bool)enabled;presenceId=valid?client:"";presenceTitle=presenceEnabled?CleanPresence(title):"";presenceArtist=presenceEnabled?CleanPresence(artist):"";
   var now=(long)(DateTime.UtcNow-new DateTime(1970,1,1)).TotalSeconds;double pos=Math.Max(0,Math.Min(86400,Convert.ToDouble(position))),dur=Math.Max(pos,Math.Min(86400,Convert.ToDouble(duration)));presenceStart=now-(long)pos;presenceEnd=now+(long)(dur-pos);
   presenceDirty=true;if(!presenceEnabled||presenceTitle==""||!presence.Connected)RefreshPresence();
  }catch{}
 }
 async void RefreshPresence(){
  if(presenceBusy||closing)return;presenceBusy=true;
  try{
   if(!presenceEnabled||presenceTitle==""||connectedId!=presenceId){
    if(presencePublished&&presence.Connected)try{await presence.Set(null);}catch{}
    presence.Dispose();presencePublished=false;connectedId="";
   }
   if(!presenceEnabled){Post("discord:status:disabled");return;}
   if(presenceTitle==""){Post("discord:status:idle");return;}
   if(!presence.Connected){await presence.Connect(presenceId);connectedId=presenceId;presenceDirty=true;}
   if(presenceDirty){presenceDirty=false;var activity=new {details=presenceTitle,state=presenceArtist.Length>0?presenceArtist:"TeleMusic",timestamps=new {start=presenceStart,end=presenceEnd},instance=false};await presence.Set(activity);presencePublished=true;}
   Post("discord:status:connected");
  }catch{presence.Dispose();presencePublished=false;connectedId="";presenceDirty=true;Post("discord:status:unavailable");}
  finally{presenceBusy=false;}
 }
 void StopPresence(){if(presenceTimer!=null){presenceTimer.Stop();presenceTimer.Dispose();}presence.Dispose();}
}

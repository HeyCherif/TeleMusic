using System;
using System.IO;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using System.Text;

partial class MusicWindow {
    readonly System.Threading.SemaphoreSlim serviceGate=new System.Threading.SemaphoreSlim(1,1);
    readonly JavaScriptSerializer serviceJson=new JavaScriptSerializer{MaxJsonLength=10000000,RecursionLimit=24};
    readonly HashSet<string> serviceKinds=new HashSet<string>{"lyrics","cover","amll","metadata","profile","romaji","artist","recognize"};
    Process serviceProcess;
    int servicePending=0;
    DateTime lastService=DateTime.MinValue;
    void ServiceReply(string id,int status,object data){
        if(closing)return;
        Post("core:response:"+serviceJson.Serialize(new {id=id,status=status,data=data}));
    }
    async void HandleService(string raw){
        string id=null;bool counted=false,entered=false;
        try{
            if(raw.Length>540000)return;
            var req=serviceJson.Deserialize<Dictionary<string,object>>(raw);
            id=req["id"] as string;Guid guid;if(!Guid.TryParse(id,out guid))return;
            string kind=req["kind"] as string,method=req["method"] as string;
            if((raw.Length>160000&&kind!="recognize")||!serviceKinds.Contains(kind)||((kind=="romaji"||kind=="recognize")?method!="POST":method!="GET")){ServiceReply(id,400,new {error="Requête invalide"});return;}
            if(servicePending>=8){ServiceReply(id,429,new {error="File occupée"});return;}
            servicePending++;counted=true;
            var queued=DateTime.UtcNow;
            entered=await serviceGate.WaitAsync(45000);
            if(!entered||closing){ServiceReply(id,503,new {error="Service occupé"});return;}
            int delay=Math.Max(0,3300-(int)Math.Min(3300,(DateTime.UtcNow-lastService).TotalMilliseconds));
            if(kind!="romaji"&&delay>0)await Task.Delay(delay);
            if(closing)return;
            if((DateTime.UtcNow-queued).TotalSeconds>50){ServiceReply(id,503,new {error="Délai dépassé"});return;}
            var node=Path.Combine(root,@"runtime\node.exe");
            var worker=Path.Combine(root,@"core\service-worker.cjs");
            if(!File.Exists(node)||!File.Exists(worker)){ServiceReply(id,503,new {error="Moteur de services absent"});return;}
            var psi=new ProcessStartInfo(node,"\""+worker+"\""){WorkingDirectory=root,UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,StandardOutputEncoding=Encoding.UTF8,StandardErrorEncoding=Encoding.UTF8};
            PortablePaths.Configure(psi,root,cache);
   using(var proc=new Process{StartInfo=psi}){
                serviceProcess=proc;proc.Start();
                var output=proc.StandardOutput.ReadToEndAsync();var err=proc.StandardError.ReadToEndAsync();
                var bytes=Encoding.UTF8.GetBytes(raw);await proc.StandardInput.BaseStream.WriteAsync(bytes,0,bytes.Length);proc.StandardInput.Close();
                var done=Task.WhenAll(output,err);
                if(await Task.WhenAny(done,Task.Delay(65000))!=done){try{proc.Kill();}catch{}ServiceReply(id,503,new {error="Délai dépassé"});return;}
                await done;
                if(output.Result.Length>8000000)throw new Exception("Response too large");
                var result=serviceJson.Deserialize<Dictionary<string,object>>(output.Result);
                ServiceReply(id,Convert.ToInt32(result["status"]),result["data"]);
            }
        }catch{if(id!=null)ServiceReply(id,503,new {error="Service momentanément indisponible"});}
        finally{if(entered){serviceProcess=null;lastService=DateTime.UtcNow;serviceGate.Release();}if(counted)servicePending--;}
    }
    void StopServices(){try{if(serviceProcess!=null&&!serviceProcess.HasExited)serviceProcess.Kill();}catch{}}
}

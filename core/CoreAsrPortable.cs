using System;
using System.IO;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Text;
using System.Web.Script.Serialization;

partial class MusicWindow {
    readonly JavaScriptSerializer asrJson=new JavaScriptSerializer{MaxJsonLength=1000000,RecursionLimit=24};
    string asrJob=null,asrFolder=null;
    FileStream asrInput;
    long asrExpected=0,asrWritten=0;
    Process asrProcess;
    bool asrRunning=false,asrCanceled=false;
    void AsrReply(string request,int status,object data){if(!closing)Post("asr:reply:"+asrJson.Serialize(new {request=request,status=status,data=data}));}
    void StopAsr(){
        asrCanceled=true;try{if(asrProcess!=null&&!asrProcess.HasExited)asrProcess.Kill();}catch{}
        if(!asrRunning)ClearAsr();
    }
    void ClearAsr(){
        if(asrInput!=null){asrInput.Dispose();asrInput=null;}
        if(asrFolder!=null)try{Directory.Delete(asrFolder,true);}catch{}
        asrFolder=null;asrJob=null;asrExpected=asrWritten=0;
    }
    async Task<int> AsrExec(string exe,string args,int timeout){
        if(asrCanceled)throw new Exception("Analyse annulée.");
        using(var p=new Process{StartInfo=new ProcessStartInfo(exe,args){WorkingDirectory=Path.GetDirectoryName(exe),UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,RedirectStandardError=true,StandardOutputEncoding=Encoding.UTF8,StandardErrorEncoding=Encoding.UTF8}}){
            asrProcess=p;p.Start();var output=p.StandardOutput.ReadToEndAsync();var err=p.StandardError.ReadToEndAsync();var task=Task.WhenAll(output,err);
            if(await Task.WhenAny(task,Task.Delay(timeout))!=task){try{p.Kill();}catch{}throw new Exception("Analyse trop longue.");}
            await task;p.WaitForExit();if(asrCanceled)throw new Exception("Analyse annulée.");
            return p.ExitCode;
        }
    }
    string QuoteAsr(string s){return "\""+s+"\"";}
    async void HandleAsr(string raw){
        string request=null;
        try{
            if(raw.Length>400000)return;
            var req=asrJson.Deserialize<Dictionary<string,object>>(raw);request=req["request"] as string;Guid g;if(!Guid.TryParse(request,out g))return;
            string command=req["command"] as string;
            string tools=Path.Combine(root,"tools","whisper");string model=Path.Combine(tools,"ggml-small-q5_1.bin");
            string cli=Path.Combine(tools,"bin","Release","whisper-cli.exe");
            if(!File.Exists(cli))cli=Path.Combine(tools,"bin","whisper-cli.exe");
            if(command=="status"){AsrReply(request,200,new {ready=File.Exists(cli)&&File.Exists(model),busy=asrJob!=null});return;}
            if(command=="begin"){
                if(asrJob!=null){AsrReply(request,409,new {error="Une analyse est déjà en cours."});return;}
                if(!File.Exists(cli)||!File.Exists(model)){AsrReply(request,503,new {error="Module IA local absent."});return;}
                long size=Convert.ToInt64(req["size"]);if(size<44||size>80000000){AsrReply(request,400,new {error="Fichier trop volumineux ou vide."});return;}
                asrFolder=Path.Combine(cache,"temp","asr-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(asrFolder);
                asrInput=File.Create(Path.Combine(asrFolder,"input.audio"));asrExpected=size;asrWritten=0;asrCanceled=false;asrJob=Guid.NewGuid().ToString("N");AsrReply(request,200,new {job=asrJob});return;
            }
            if(asrJob==null||!req.ContainsKey("job")||(req["job"] as string)!=asrJob){AsrReply(request,400,new {error="Session d'analyse inconnue."});return;}
            if(command=="cancel"){StopAsr();AsrReply(request,200,new {ok=true});return;}
            if(command=="chunk"){
                if(asrRunning||asrInput==null)throw new Exception("Analyse déjà démarrée.");
                byte[] chunk=Convert.FromBase64String(req["data"] as string);
                if(chunk.Length>240000||asrWritten+chunk.Length>asrExpected||Convert.ToInt64(req["offset"])!=asrWritten)throw new Exception("Bloc audio invalide.");
                asrInput.Write(chunk,0,chunk.Length);asrWritten+=chunk.Length;AsrReply(request,200,new {received=asrWritten});return;
            }
            if(command!="run"||asrRunning||asrInput==null||asrWritten!=asrExpected)throw new Exception("Fichier incomplet.");
            string language=req.ContainsKey("language")?req["language"] as string:"auto";
            if(language!="auto"&&language!="ja"&&language!="en"&&language!="fr"&&language!="ko"&&language!="es")language="auto";
            asrInput.Dispose();asrInput=null;asrRunning=true;
            try{
                string wav=Path.Combine(asrFolder,"audio.wav"),output=Path.Combine(asrFolder,"lyrics");
                string ffmpeg=Path.Combine(root,"tools","ffmpeg.exe");
                if(await AsrExec(ffmpeg,"-hide_banner -loglevel error -y -i "+QuoteAsr(Path.Combine(asrFolder,"input.audio"))+" -t 900 -vn -ar 16000 -ac 1 -c:a pcm_s16le "+QuoteAsr(wav),90000)!=0)throw new Exception("Conversion audio impossible.");
                if(await AsrExec(cli,"-m "+QuoteAsr(model)+" -f "+QuoteAsr(wav)+" -l "+language+" -t 4 -ng -sns -olrc -of "+QuoteAsr(output),600000)!=0)throw new Exception("Le moteur IA a échoué.");
                string result=output+".lrc";if(!File.Exists(result)||new FileInfo(result).Length>250000)throw new Exception("Aucun résultat exploitable.");
                AsrReply(request,200,new {lrc=File.ReadAllText(result,Encoding.UTF8)});
            }catch(Exception ex){AsrReply(request,503,new {error=ex.Message});}
            finally{asrProcess=null;asrRunning=false;ClearAsr();}
        }catch(Exception ex){if(request!=null)AsrReply(request,400,new {error=ex.Message});if(!asrRunning)ClearAsr();}
    }
}

using System;
using System.IO;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Text;

partial class MusicWindow {
 readonly string importSession=Guid.NewGuid().ToString("N");
 readonly Dictionary<string,string> importFiles=new Dictionary<string,string>();
 Process importProcess;
 bool importBusy=false;
 string ImportRoot {get{return Path.Combine(root,@"core\dist-import\__audio",importSession);}}
 void DeleteImportDir(string folder){try{if(Directory.Exists(folder))Directory.Delete(folder,true);}catch{}}
 void ReleaseImport(string token){
  string folder;if(importFiles.TryGetValue(token,out folder)){importFiles.Remove(token);DeleteImportDir(folder);}
 }
 void KillImport(){
  try{if(importProcess!=null&&!importProcess.HasExited){
   using(var killer=Process.Start(new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,"taskkill.exe"),"/PID "+importProcess.Id+" /T /F"){UseShellExecute=false,CreateNoWindow=true})){killer.WaitForExit(3000);}
  }}catch{}
 }
 async void HandleImport(string raw){
  string id=null,folder=null;bool entered=false,keep=false;
  try{
   if(raw.Length>16000)return;
   var req=serviceJson.Deserialize<Dictionary<string,object>>(raw);
   id=req["id"] as string;Guid guid;if(!Guid.TryParse(id,out guid))return;
   var kind=req["kind"] as string;var method=req["method"] as string;
   if(method!="POST"||(kind!="playlist"&&kind!="download"&&kind!="animevideo")){ServiceReply(id,400,new{error="Import invalide"});return;}
   var body=req["body"] as Dictionary<string,object>;
   if(body==null){ServiceReply(id,400,new{error="Requête invalide"});return;}
   string format=null;
   if(kind=="download"){
    object a,v,f;
    if(!body.TryGetValue("authorized",out a)||!(a is bool)||!(bool)a||!body.TryGetValue("id",out v)||!(v is string)||!System.Text.RegularExpressions.Regex.IsMatch((string)v,@"^[A-Za-z0-9_-]{11}$")||!body.TryGetValue("format",out f)||((f as string)!="mp3"&&(f as string)!="wav"&&(f as string)!="mp4")){ServiceReply(id,400,new{error="Autorisation, titre ou format invalide"});return;}
    format=(string)f;
   }
   if(importBusy||importFiles.Count>=2){ServiceReply(id,429,new{error="Un import est déjà en cours"});return;}
   importBusy=true;entered=true;
   var token=Guid.NewGuid().ToString("N");folder=Path.Combine(ImportRoot,token);Directory.CreateDirectory(folder);
   var node=Path.Combine(root,@"runtime\node.exe");
   var worker=Path.Combine(root,@"core\import-worker.cjs");
   if(!File.Exists(node)||!File.Exists(worker))throw new Exception("Moteur absent");
   var psi=new ProcessStartInfo(node,"\""+worker+"\" \""+folder+"\""){WorkingDirectory=root,UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,StandardOutputEncoding=Encoding.UTF8,StandardErrorEncoding=Encoding.UTF8};
   PortablePaths.Configure(psi,root,cache);
   using(var proc=new Process{StartInfo=psi}){
    importProcess=proc;proc.Start();
    var output=proc.StandardOutput.ReadToEndAsync();var err=proc.StandardError.ReadToEndAsync();
    var bytes=Encoding.UTF8.GetBytes(raw);await proc.StandardInput.BaseStream.WriteAsync(bytes,0,bytes.Length);proc.StandardInput.Close();
    var done=Task.WhenAll(output,err);
    if(await Task.WhenAny(done,Task.Delay(kind=="download"?185000:95000))!=done){KillImport();ServiceReply(id,503,new{error="Délai d'import dépassé"});return;}
    await done;if(closing)return;
    if(output.Result.Length>2000000)throw new Exception("Response too large");
    var result=serviceJson.Deserialize<Dictionary<string,object>>(output.Result);
    int status=Convert.ToInt32(result["status"]);
    if(kind=="download"&&status==200){
     var info=new FileInfo(Path.Combine(folder,"audio."+format));
     if(!info.Exists||info.Length<1||info.Length>180*1024*1024||(info.Attributes&FileAttributes.ReparsePoint)!=0)throw new Exception("Audio invalide");
     importFiles.Add(token,folder);keep=true;
     ServiceReply(id,200,new{token=token,url="/__audio/"+importSession+"/"+token+"/audio."+format,size=info.Length});
    }else ServiceReply(id,status,result["data"]);
   }
  }catch{if(id!=null)ServiceReply(id,503,new{error="Import momentanément indisponible"});}
  finally{if(entered){importProcess=null;importBusy=false;}if(!keep&&folder!=null)DeleteImportDir(folder);}
 }
 void StopImports(){KillImport();importFiles.Clear();DeleteImportDir(ImportRoot);}
}

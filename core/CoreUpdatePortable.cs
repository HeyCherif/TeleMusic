using System;
using System.IO;
using System.Net;
using System.Text.RegularExpressions;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Web.Script.Serialization;
using System.Threading.Tasks;
using System.Collections.Generic;
partial class MusicWindow{
 bool updateBusy=false;
 string readyPath,readyVersion;
 async void InstallUpdate(){
  if(updateBusy||readyPath==null)return;
  updateBusy=true;
  try{
   var dir=Path.Combine(Path.GetTempPath(),"TeleMusic-"+Guid.NewGuid().ToString("N"));
   Directory.CreateDirectory(dir);
   var exe=Path.Combine(dir,"WinterUpdater.exe");
   File.Copy(Path.Combine(root,@"desktop\WinterUpdater.exe"),exe);
   Post("session:flush");await Task.Delay(450);
   if(closing)return;
   var args=String.Format("\"{0}\" \"{1}\" {2} \"{3}\" {4}",root,cache.TrimEnd('\\'),readyVersion,readyPath,Process.GetCurrentProcess().Id);
   Process.Start(new ProcessStartInfo(exe,args){UseShellExecute=false,WorkingDirectory=dir});
   await Task.Delay(750);Close();
  }catch{updateBusy=false;UpdateStatus("failed");}
 }
 string UpdateDir{get{return Path.Combine(cache,"updates");}}
 void UpdateStatus(string state,int progress=0){Post("update:status:"+new JavaScriptSerializer().Serialize(new {state=state,progress=progress}));}
 async void DownloadUpdate(string raw){
  if(updateBusy||readyPath!=null||raw.Length>3000)return;
  string tmp=null;updateBusy=true;
  try{
   var d=new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(raw);
   var v=(string)d["version"];var hash=(string)d["sha256"];long size=Convert.ToInt64(d["size"]);
   if(!ReleaseTrust.Newer(v)||!Regex.IsMatch(hash,@"^[a-f0-9]{64}$")||size<=0||size>1073741824L)throw new IOException("Invalid update");
   string name="TeleMusic-"+v+"-Portable.zip";
   string url="https://github.com/HeyCherif/TeleMusic/releases/download/v"+v+"/"+name;
   Directory.CreateDirectory(UpdateDir);string path=Path.Combine(UpdateDir,name);tmp=path+"."+Guid.NewGuid().ToString("N")+".partial";
   var targetDrive=Path.GetPathRoot(root);
   var cacheDrive=Path.GetPathRoot(UpdateDir);
   if(new DriveInfo(cacheDrive).AvailableFreeSpace<size+104857600L ||
      new DriveInfo(targetDrive).AvailableFreeSpace<(cacheDrive==targetDrive?size:0)+1073741824L)throw new IOException("Disk space");
   UpdateStatus("downloading");
   byte[] signature;
   using(var client=new WebClient()){
    client.Headers[HttpRequestHeader.UserAgent]="TeleMusic-Update/"+ReleaseTrust.Current;
    signature=await client.DownloadDataTaskAsync(new Uri(url+".sig"));
    if(signature.Length!=384)throw new InvalidDataException();
    client.DownloadProgressChanged+=(s,e)=>{if(e.BytesReceived>size){client.CancelAsync();return;}UpdateStatus("downloading",e.ProgressPercentage);};
    await client.DownloadFileTaskAsync(new Uri(url),tmp);
   }
   if(new FileInfo(tmp).Length!=size)throw new IOException("Size mismatch");
   string actual=await Task.Run(()=>{using(var f=File.OpenRead(tmp))return ReleaseTrust.Verify(f,v,signature);});
   if(actual!=hash)throw new IOException("SHA256 mismatch");
   if(File.Exists(path)){string previous;using(var f=File.OpenRead(path))using(var sha=SHA256.Create())previous=BitConverter.ToString(sha.ComputeHash(f)).Replace("-","").ToLowerInvariant();if(previous!=hash)throw new IOException("Existing archive differs");File.Delete(tmp);}else File.Move(tmp,path);
   File.WriteAllBytes(path+".sig",signature);readyPath=path;readyVersion=v;
   UpdateStatus("ready",100);
  }catch{UpdateStatus("failed");}finally{if(tmp!=null&&File.Exists(tmp))try{File.Delete(tmp);}catch{}updateBusy=false;}
 }
 void OpenUpdateFolder(){if(Directory.Exists(UpdateDir))Process.Start("explorer.exe","\""+UpdateDir+"\"");}
}

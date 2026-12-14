using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Collections.Generic;
using System.Threading;
using Microsoft.Win32;

static class WinterUpdater {
 static readonly string[] parts={"core","desktop","runtime","tools","node_modules","licenses"};
 static string Quote(string s){return "\""+s.TrimEnd('\\')+"\"";}
 static Process Launch(string root,string data,string signal){
  var info=new ProcessStartInfo(Path.Combine(root,@"desktop\TeleMusic.exe"),"--data-dir "+Quote(data)){
   UseShellExecute=false,WorkingDirectory=root
  };
  if(signal!=null)info.EnvironmentVariables["TELEMUSIC_UPDATE_EVENT"]=signal;
  return Process.Start(info);
 }
 static void Extract(string archive,string version,string stage){
  using(var file=File.OpenRead(archive)){
   ReleaseTrust.Verify(file,version,File.ReadAllBytes(archive+".sig"));
   using(var zip=new ZipArchive(file,ZipArchiveMode.Read)){
    long remaining=2147483648L;
    foreach(var entry in zip.Entries){
     var name=entry.FullName.Replace('/','\\');
     if(Array.IndexOf(parts,name.Split('\\')[0])<0)continue;
     if(name.Contains(":")||name.Contains("..")||(remaining-=entry.Length)<0)throw new InvalidDataException();
     var path=Path.GetFullPath(Path.Combine(stage,name));
     if(!path.StartsWith(stage+"\\",StringComparison.OrdinalIgnoreCase))throw new InvalidDataException();
     if(name.EndsWith("\\"))continue;
     Directory.CreateDirectory(Path.GetDirectoryName(path));
     entry.ExtractToFile(path);
    }
   }
  }
  foreach(var name in parts)if(!Directory.Exists(Path.Combine(stage,name)))throw new InvalidDataException(name);
  foreach(var name in new[]{@"desktop\TeleMusic.exe",@"desktop\WinterUpdater.exe",@"core\dist-import\index.html",@"runtime\node.exe"})
   if(!File.Exists(Path.Combine(stage,name)))throw new InvalidDataException(name);
 }
 static int Main(string[] args){
  if(args.Length!=5)return 1;
  string root=Path.GetFullPath(args[0]),data=Path.GetFullPath(args[1]),version=args[2],archive=args[3];
  if(!ReleaseTrust.Newer(version)||!File.Exists(Path.Combine(root,@"desktop\TeleMusic.exe")))return 2;
  string id=Guid.NewGuid().ToString("N"),stage=Path.Combine(root,".stage-"+id),backup=Path.Combine(root,".previous-"+id);
  var moved=new Stack<string>();
  try{
   using(var parent=Process.GetProcessById(int.Parse(args[4])))
    if(!parent.WaitForExit(30000))return 3;
  }catch(ArgumentException){ /* The app already exited. */ }
  try{
   foreach(var part in parts){
    string path=Path.Combine(root,part);
    if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0||
      (data.TrimEnd('\\')+"\\").StartsWith(path+"\\",StringComparison.OrdinalIgnoreCase))throw new IOException("Protected directory");
   }
   Directory.CreateDirectory(stage);
   Extract(archive,version,stage);
   Directory.CreateDirectory(backup);
   foreach(var part in parts){
    var path=Path.Combine(root,part);
    Directory.Move(path,Path.Combine(backup,part));moved.Push(part);
    Directory.Move(Path.Combine(stage,part),path);
   }
   string signal=@"Local\TeleMusicReady-"+id;
   using(var ready=new EventWaitHandle(false,EventResetMode.ManualReset,signal))
   using(var app=Launch(root,data,signal)){
    for(int i=0;i<120;i++){
     if(app.HasExited)throw new IOException("Startup failed");
     if(ready.WaitOne(500)){
      try{
       using(var key=Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\TeleMusic",true))
        if(key!=null&&String.Equals(key.GetValue("InstallLocation") as string,root,StringComparison.OrdinalIgnoreCase))key.SetValue("DisplayVersion",version);
      }catch{}
      return 0;
     }
    }
    app.CloseMainWindow();
    if(!app.WaitForExit(10000)){File.WriteAllText(Path.Combine(backup,"recovery.txt"),"Startup timeout. Close TeleMusic before restoring these directories.");return 4;}
    throw new IOException("Startup timeout");
   }
  }catch(Exception ex){
   try{File.AppendAllText(Path.Combine(data,"update.log"),DateTime.UtcNow.ToString("s")+" "+ex.Message+Environment.NewLine);}catch(IOException){}catch(UnauthorizedAccessException){}
   while(moved.Count>0){
    var part=moved.Pop();var path=Path.Combine(root,part);
    if(Directory.Exists(path))Directory.Move(path,Path.Combine(stage,part));
    Directory.Move(Path.Combine(backup,part),path);
   }
   Launch(root,data,null);
   return 5;
  }
 }
}

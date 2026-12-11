using System;
using System.IO;
using System.Text;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Windows.Forms;
static class PortablePaths{
 public static string Data;
 public static string SelectData(string[] args){
  var root=Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,".."));
  var config=Path.Combine(root,"storage-path.txt");
  string folder=File.Exists(config)?File.ReadAllText(config).Trim():Path.Combine(root,"data");
  if(args.Length==2&&args[1]=="--choose-data"){
   using(var dialog=new FolderBrowserDialog{Description="Choisir le dossier de donnees TeleMusic",ShowNewFolderButton=true,SelectedPath=Directory.Exists(folder)?folder:root}){
    if(dialog.ShowDialog()!=DialogResult.OK)return null;folder=dialog.SelectedPath;
   }
  }else if(args.Length==3&&args[1]=="--data-dir")folder=args[2];
  else if(args.Length!=1)throw new Exception("Arguments: --choose-data ou --data-dir chemin");
  folder=Path.GetFullPath(folder);
  Directory.CreateDirectory(folder);
  var probe=Path.Combine(folder,"write-test-"+Guid.NewGuid().ToString("N"));File.WriteAllText(probe,"test");File.Delete(probe);
  if(args.Length==2)File.WriteAllText(config,folder);
  return folder;
 }
 public static string MutexKey(string data){using(var sha=SHA256.Create()){return @"Local\TeleMusicPortable-"+BitConverter.ToString(sha.ComputeHash(Encoding.UTF8.GetBytes(data.TrimEnd('\\').ToUpperInvariant()))).Replace("-","");}}
 public static void Configure(ProcessStartInfo psi,string root,string data){
  var tools=Path.Combine(root,"tools");var temp=Path.Combine(data,"temp");Directory.CreateDirectory(temp);
  psi.EnvironmentVariables["TELEMUSIC_YTDLP"]=Path.Combine(tools,"yt-dlp.exe");
  psi.EnvironmentVariables["TELEMUSIC_FFMPEG"]=tools;
  psi.EnvironmentVariables["TELEMUSIC_DOWNLOAD_TEMP"]=temp;
  psi.EnvironmentVariables["TEMP"]=temp;psi.EnvironmentVariables["TMP"]=temp;
  psi.EnvironmentVariables["PATH"]=Path.Combine(root,"runtime")+";"+tools+";"+psi.EnvironmentVariables["PATH"];
 }
}

using System;
using System.IO;
using System.Reflection;
using Microsoft.Win32;
using System.Runtime.InteropServices;
static class InstallIntegration {
 internal static void Shortcut(string folder,string target,string root){
  string link=Path.Combine(folder,"TeleMusic.lnk");Directory.CreateDirectory(folder);
  object shell=null,shortcut=null;try{
   Type type=Type.GetTypeFromProgID("WScript.Shell");shell=Activator.CreateInstance(type);
   shortcut=type.InvokeMember("CreateShortcut",BindingFlags.InvokeMethod,null,shell,new object[]{link});
   Type t=shortcut.GetType();if(File.Exists(link)){string old=(string)t.InvokeMember("TargetPath",BindingFlags.GetProperty,null,shortcut,null);if(!String.Equals(old,target,StringComparison.OrdinalIgnoreCase))throw new IOException("TeleMusic.lnk already points to another installation.");}
   foreach(var pair in new[]{new[]{"TargetPath",target},new[]{"WorkingDirectory",root},new[]{"IconLocation",target+",0"},new[]{"Description","TeleMusic - Sound in Glass"}})t.InvokeMember(pair[0],BindingFlags.SetProperty,null,shortcut,new object[]{pair[1]});
   t.InvokeMember("Save",BindingFlags.InvokeMethod,null,shortcut,null);
  }finally{if(shortcut!=null)Marshal.FinalReleaseComObject(shortcut);if(shell!=null)Marshal.FinalReleaseComObject(shell);}
 }
 internal static void Register(string root,bool desktop,bool start){
  root=Path.GetFullPath(root);string target=Path.Combine(root,"desktop","TeleMusic.exe"),uninstall=Path.Combine(root,"desktop","TeleMusic-Uninstall.exe");
  if(!File.Exists(target)||!File.Exists(uninstall))throw new IOException("Installation components missing.");
  File.WriteAllText(Path.Combine(root,".telemusic-installed"),"TeleMusic installed");
  using(var key=Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\TeleMusic")){
   key.SetValue("DisplayName","TeleMusic");key.SetValue("DisplayVersion","1.11.0");key.SetValue("Publisher","TeleMusic");key.SetValue("InstallLocation",root);key.SetValue("DisplayIcon",target);key.SetValue("UninstallString","\""+uninstall+"\"");key.SetValue("NoModify",1);key.SetValue("NoRepair",1);
  }
  if(start)Shortcut(Environment.GetFolderPath(Environment.SpecialFolder.Programs),target,root);
  if(desktop)Shortcut(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),target,root);
 }
}

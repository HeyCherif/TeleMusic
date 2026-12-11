using System;
using System.IO;
using System.Diagnostics;
using System.Reflection;
using System.Windows.Forms;
using Microsoft.Win32;
static class UninstallProgram{
 [STAThread] static void Main(){
  string root=Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,".."));string exe=Path.Combine(root,"desktop","TeleMusic.exe");
  if(!File.Exists(Path.Combine(root,".telemusic-installed"))||!File.Exists(exe))return;
  NativeLocale.Load(Path.Combine(root,"data"),root);
  string lang=NativeLocale.Language;
  string msg=lang=="es"?"¿Desinstalar TeleMusic? La biblioteca y los datos personales se conservarán.":lang=="en"?"Uninstall TeleMusic? Your library and personal data will be kept.":"Désinstaller TeleMusic ? La bibliothèque et les données personnelles seront conservées.";
  if(MessageBox.Show(msg,"TeleMusic",MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes)return;
  foreach(var p in Process.GetProcessesByName("TeleMusic")){try{if(String.Equals(p.MainModule.FileName,exe,StringComparison.OrdinalIgnoreCase)){MessageBox.Show(lang=="en"?"Close TeleMusic first.":lang=="es"?"Cierra TeleMusic primero.":"Fermez TeleMusic avant de continuer.");return;}}catch{}}
  // Retain data and any user-created folders. Refuse directory reparse points.
  try{
   foreach(string name in new[]{"core","runtime","tools","node_modules","licenses"}){string dir=Path.Combine(root,name);if(Directory.Exists(dir)){if((File.GetAttributes(dir)&FileAttributes.ReparsePoint)!=0)throw new IOException("Unexpected reparse point: "+name);Directory.Delete(dir,true);}}
   foreach(string name in new[]{"Lancer-TeleMusic.cmd","Choisir-le-stockage.cmd","README.txt"}){string f=Path.Combine(root,name);if(File.Exists(f))File.Delete(f);}
   foreach(var folder in new[]{Environment.GetFolderPath(Environment.SpecialFolder.Programs),Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory)}){
    string link=Path.Combine(folder,"TeleMusic.lnk");if(!File.Exists(link))continue;try{var t=Type.GetTypeFromProgID("WScript.Shell");var w=Activator.CreateInstance(t);var l=t.InvokeMember("CreateShortcut",BindingFlags.InvokeMethod,null,w,new object[]{link});string dest=(string)l.GetType().InvokeMember("TargetPath",BindingFlags.GetProperty,null,l,null);if(String.Equals(dest,exe,StringComparison.OrdinalIgnoreCase))File.Delete(link);}catch{}
   }
   using(var k=Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall",true)){using(var entry=k.OpenSubKey("TeleMusic")){if(entry!=null&&String.Equals(entry.GetValue("InstallLocation") as string,root,StringComparison.OrdinalIgnoreCase)){entry.Close();k.DeleteSubKeyTree("TeleMusic");}}}
   string desktop=Path.Combine(root,"desktop");foreach(var name in new[]{"TeleMusic.exe","TeleMusic.ico","Microsoft.Web.WebView2.Core.dll","Microsoft.Web.WebView2.WinForms.dll","WebView2Loader.dll"}){string file=Path.Combine(desktop,name);if(File.Exists(file))File.Delete(file);}
   File.Delete(Path.Combine(root,".telemusic-installed"));
   MessageBox.Show(lang=="en"?"TeleMusic removed. Personal data remains in "+root:lang=="es"?"TeleMusic eliminado. Los datos personales siguen en "+root:"TeleMusic désinstallé. Données personnelles conservées dans "+root,"TeleMusic");
   // Leave only the tiny uninstaller itself; never delete user data.
  }catch(Exception e){MessageBox.Show(e.Message,"TeleMusic");}
 }
}

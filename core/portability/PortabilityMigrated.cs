using System;
using System.IO;
using System.Drawing;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
class Portability : Form {
 readonly string root=Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,@"..\core\portability"));
 readonly string cache=@"E:\TeleMusic-cache";
 readonly string mode; readonly bool qa; readonly string address;
 readonly WebView2 web=new WebView2();
 readonly JavaScriptSerializer json=new JavaScriptSerializer{MaxJsonLength=1200000,RecursionLimit=8};
 FileStream stream; string finalPath,partialPath; Process server;
 System.Threading.Mutex mutex; bool owns;
 [STAThread] static void Main(string[] args){
 Application.EnableVisualStyles();
 string m=args.Length==1?args[0]:"source";
 if(m!="source"&&m!="source-audit"&&m!="source-auto"&&m!="core"&&m!="core-migrated"&&m!="qa-source"&&m!="qa-target")return;
 Application.Run(new Portability(m));
 }
 Portability(string m){
 mode=m;qa=m.StartsWith("qa-");address=m.StartsWith("source")?"http://127.0.0.1:3000/index.html":qa?"https://telemusic-portability-qa.local/index.html":"https://telemusic-core.local/index.html";
 Text="TeleMusic - Sauvegarde et transfert";Size=new Size(800,610);StartPosition=FormStartPosition.CenterScreen;web.Dock=DockStyle.Fill;Controls.Add(web);
 if(qa||mode=="source-audit"||mode=="source-auto"){ShowInTaskbar=false;Opacity=0;}
 Shown+=async(s,e)=>await Init();
 }
 async Task Init(){
 try{
 mutex=new System.Threading.Mutex(false,@"Local\TeleMusicPortability");owns=mutex.WaitOne(0);if(!owns)throw new Exception("Un transfert est déjà ouvert.");
 if(!qa){
 foreach(var p in Process.GetProcesses()){
 using(p){if(p.Id!=Process.GetCurrentProcess().Id&&p.ProcessName.StartsWith("TeleMusic-",StringComparison.OrdinalIgnoreCase)&&p.ProcessName!="TeleMusic-Portability"&&(!mode.StartsWith("source")||!p.ProcessName.StartsWith("TeleMusic-Core",StringComparison.OrdinalIgnoreCase)))throw new Exception("Fermez TeleMusic et Core avant le transfert.");}
 }
 }
 string profile=mode.StartsWith("source")?"webview-profile":mode=="core-migrated"?"core-migrated-profile":mode=="core"?"core-prototype-profile":"portability-"+mode+"-profile";
 if(mode.StartsWith("source")){
 if(Array.Exists(System.Net.NetworkInformation.IPGlobalProperties.GetIPGlobalProperties().GetActiveTcpListeners(),x=>x.Port==3000))throw new Exception("Port 3000 occupé.");
 var psi=new ProcessStartInfo(@"C:\Program Files\nodejs\node.exe","\""+Path.Combine(root,"local-server.cjs")+"\""){UseShellExecute=false,CreateNoWindow=true,WorkingDirectory=root};
 server=Process.Start(psi);
 for(int i=0;i<50;i++){if(server.HasExited)throw new Exception("Serveur local indisponible.");try{using(var wc=new System.Net.WebClient()){wc.Proxy=null;await wc.DownloadStringTaskAsync(address);break;}}catch{}await Task.Delay(150);}
 }
 var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(cache,profile));await web.EnsureCoreWebView2Async(env);
 var w=web.CoreWebView2;w.Settings.AreDevToolsEnabled=false;w.Settings.AreDefaultContextMenusEnabled=false;
 if(!mode.StartsWith("source"))w.SetVirtualHostNameToFolderMapping(qa?"telemusic-portability-qa.local":"telemusic-core.local",root,CoreWebView2HostResourceAccessKind.DenyCors);
 await w.AddScriptToExecuteOnDocumentCreatedAsync("window.__TM_MODE__="+json.Serialize(mode)+";");
 w.NavigationStarting+=(s,e)=>{if(e.Uri!=address)e.Cancel=true;};w.NewWindowRequested+=(s,e)=>e.Handled=true;
 w.WebMessageReceived+=(s,e)=>{if(e.Source==address)Message(e.TryGetWebMessageAsString());};
 w.Navigate(address);
 }catch(Exception e){if(qa)File.WriteAllText(Path.Combine(cache,"portability-"+mode+".json"),json.Serialize(new{ok=false,error=e.Message}));else MessageBox.Show(e.Message,"TeleMusic");Close();}
 }
 void Reply(object o){web.CoreWebView2.PostWebMessageAsString(json.Serialize(o));}
 void Abort(){if(stream!=null){stream.Dispose();stream=null;}if(partialPath!=null){try{File.Delete(partialPath);}catch{}partialPath=null;}}
 void Message(string raw){
 try{
 if(raw.Length>800000)throw new Exception("Message trop grand");
 var m=json.Deserialize<Dictionary<string,object>>(raw);string op=(string)m["op"],data=(string)m["data"];
 switch(op){
 case "begin":
 if(stream!=null)throw new Exception("Export déjà ouvert");
 if(qa){finalPath=Path.Combine(root,"qa-synthetic.tmbackup");if(File.Exists(finalPath))throw new Exception("Sauvegarde QA déjà présente");}
 else if(mode=="source-auto"){var folder=Path.Combine(cache,"backups");Directory.CreateDirectory(folder);finalPath=Path.Combine(folder,"TeleMusic-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+"-"+Guid.NewGuid().ToString("N").Substring(0,8)+".tmbackup");}else using(var dialog=new SaveFileDialog{Filter="TeleMusic Backup (*.tmbackup)|*.tmbackup",DefaultExt="tmbackup",AddExtension=true,OverwritePrompt=true,FileName="TeleMusic-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+".tmbackup",InitialDirectory=cache}){
 if(dialog.ShowDialog(this)!=DialogResult.OK){Reply(new{ok=true,cancelled=true});return;}finalPath=dialog.FileName;}
 if(File.Exists(finalPath))throw new Exception("Choisissez un nouveau fichier : aucun écrasement.");
 partialPath=finalPath+".partial-"+Guid.NewGuid().ToString("N");
 stream=new FileStream(partialPath,FileMode.CreateNew,FileAccess.Write,FileShare.None);Reply(new{ok=true});break;
 case "write":
 if(stream==null)throw new Exception("Aucun export");
 var b=Convert.FromBase64String(data);if(b.Length>512*1024)throw new Exception("Bloc trop grand");stream.Write(b,0,b.Length);Reply(new{ok=true});break;
 case "commit":
 if(stream==null)throw new Exception("Aucun export");
 stream.Flush(true);stream.Dispose();stream=null;File.Move(partialPath,finalPath);partialPath=null;Reply(new{ok=true});break;
 case "abort":Abort();Reply(new{ok=true});break;
 case "audit":if(mode=="source-auto"){File.WriteAllText(Path.Combine(cache,"portability-source-auto.json"),json.Serialize(new{path=finalPath,summary=data}));Reply(new{ok=true});Close();}else if(mode=="source-audit"){File.WriteAllText(Path.Combine(cache,"portability-source-audit.json"),data);Reply(new{ok=true});Close();}break;
 case "qa":if(qa){File.WriteAllText(Path.Combine(cache,"portability-"+mode+".json"),data);Close();}break;
 default:throw new Exception("Opération inconnue");
 }
 }catch(Exception e){Reply(new{ok=false,error=e.Message});}
 }
 protected override void OnFormClosed(FormClosedEventArgs e){Abort();try{if(server!=null&&!server.HasExited)server.Kill();}catch{}if(owns)mutex.ReleaseMutex();if(mutex!=null)mutex.Dispose();base.OnFormClosed(e);}
}

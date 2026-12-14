using System;
using System.IO;
using System.Drawing;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
class Migration:Form{
 readonly string cache=@"E:\TeleMusic-cache";
 readonly string profile=@"E:\TeleMusic-cache\core-migrated-profile";
 readonly string root=Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,@"..\core\portability"));
 readonly string backup=@"E:\TeleMusic-cache\backups\TeleMusic-20261211-080803-f6e888c1.tmbackup";
 const string address="https://telemusic-core.local/migration.html";
 readonly WebView2 web=new WebView2();
 readonly JavaScriptSerializer json=new JavaScriptSerializer{MaxJsonLength=100000};
 bool started=false;
 [STAThread]static void Main(){Application.EnableVisualStyles();Application.Run(new Migration());}
 Migration(){Text="TeleMusic Core - Migration";Size=new Size(760,480);StartPosition=FormStartPosition.CenterScreen;web.Dock=DockStyle.Fill;Controls.Add(web);Shown+=async(s,e)=>await Init();}
 void Result(object value){File.WriteAllText(Path.Combine(cache,"core-migration-result.json"),json.Serialize(value));}
 async System.Threading.Tasks.Task Init(){
 try{
 if(Directory.Exists(profile))throw new Exception("Le profil cible existe déjà : aucun écrasement.");
 if(!File.Exists(backup))throw new Exception("Sauvegarde introuvable.");
 var env=await CoreWebView2Environment.CreateAsync(null,profile);await web.EnsureCoreWebView2Async(env);
 var w=web.CoreWebView2;w.SetVirtualHostNameToFolderMapping("telemusic-core.local",root,CoreWebView2HostResourceAccessKind.DenyCors);
 w.NavigationStarting+=(s,e)=>{if(e.Uri!=address)e.Cancel=true;};w.NewWindowRequested+=(s,e)=>e.Handled=true;
 w.WebMessageReceived+=async(s,e)=>{
 if(e.Source!=address)return;
 try{
 var m=json.Deserialize<Dictionary<string,object>>(e.TryGetWebMessageAsString());var type=(string)m["type"];
 if(type=="ready"&&!started){
 started=true;var doc=json.Deserialize<Dictionary<string,object>>(await w.CallDevToolsProtocolMethodAsync("DOM.getDocument","{}"));
 var node=(Dictionary<string,object>)doc["root"];
 var found=json.Deserialize<Dictionary<string,object>>(await w.CallDevToolsProtocolMethodAsync("DOM.querySelector",json.Serialize(new{nodeId=node["nodeId"],selector="#backup"})));
 await w.CallDevToolsProtocolMethodAsync("DOM.setFileInputFiles",json.Serialize(new{nodeId=found["nodeId"],files=new[]{backup}}));
 await w.ExecuteScriptAsync("window.startMigration();");
 }else if(type=="progress")File.WriteAllText(Path.Combine(cache,"core-migration-progress.json"),json.Serialize(m["data"]));
 else if(type=="result"){Result(m["data"]);Close();}
 }catch(Exception x){Result(new{ok=false,error=x.Message});Close();}
 };
 w.Navigate(address);
 }catch(Exception e){Result(new{ok=false,error=e.Message});Close();}
 }
}

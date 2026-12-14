using System;
using System.IO;
using System.Threading;
class App {
 static void Main(string[] args){
  string mode=File.ReadAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"marker")).Trim();
  File.AppendAllText(Path.Combine(args[1],"runs"),mode+" ");
  var signal=Environment.GetEnvironmentVariable("TELEMUSIC_UPDATE_EVENT");
  if(signal!=null&&mode=="good")using(var ev=EventWaitHandle.OpenExisting(signal))ev.Set();
 }
}

using System;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Reflection;

static class ReleaseTrust {
 public const string Current="1.10.0";
 public static bool Newer(string version){
  Version v;
  return Regex.IsMatch(version,@"^\d{1,5}\.\d{1,5}\.\d{1,5}$") &&
   Version.TryParse(version,out v) && v>new Version(Current);
 }
 public static string Verify(Stream archive,string version,byte[] signature){
  if(!Newer(version)||signature.Length!=384)throw new InvalidDataException("Invalid update");
  string hash;
  using(var sha=SHA256.Create())hash=BitConverter.ToString(sha.ComputeHash(archive)).Replace("-","").ToLowerInvariant();
  archive.Position=0;
  using(var key=new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream("release-public.xml")))
  using(var rsa=new RSACryptoServiceProvider(new CspParameters(24))){
   rsa.PersistKeyInCsp=false;
   rsa.FromXmlString(key.ReadToEnd());
   if(!rsa.VerifyData(Encoding.ASCII.GetBytes("TeleMusic/"+version+"/"+hash),"SHA256",signature))
    throw new InvalidDataException("Invalid signature");
  }
  return hash;
 }
}

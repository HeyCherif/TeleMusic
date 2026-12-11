param([string]$Version='1.0.2903.40')
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
$work=Join-Path ([IO.Path]::GetTempPath()) ('telemusic-sdk-'+[Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force $work|Out-Null
try{
 $archive=Join-Path $work 'sdk.zip'
 $url="https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$Version/microsoft.web.webview2.$Version.nupkg"
 Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $archive
 Expand-Archive -LiteralPath $archive -DestinationPath (Join-Path $work 'sdk')
 $sdk=Join-Path $work 'sdk'
 foreach($name in @('Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll')){
   $src=$null
  foreach($framework in @("net462","net45","net47","net48")){
   $candidate=Join-Path $sdk "lib\$framework\$name"
   if(Test-Path $candidate){$src=$candidate;break}
  }
  if(!$src){throw "SDK missing compatible .NET Framework assembly $name"}
  Copy-Item -LiteralPath $src -Destination (Join-Path $root "desktop\$name") -Force
 }
 Copy-Item -LiteralPath (Join-Path $sdk 'runtimes\win-x64\native\WebView2Loader.dll') -Destination (Join-Path $root 'desktop\WebView2Loader.dll') -Force
 $notice=Join-Path $root 'desktop\sdk-notices';New-Item -ItemType Directory -Force $notice|Out-Null
 Get-ChildItem $sdk -File|Where-Object Name -Match 'license|notice|thirdparty'|Copy-Item -Destination $notice -Force
 Write-Output "WebView2 SDK $Version ready"
}finally{Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue}

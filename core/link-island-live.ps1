$ErrorActionPreference='Stop'
Set-Location 'E:\TeleMusic-v2 (1)\TeleMusic'
$p=(Resolve-Path 'desktop\TeleMusic-Portable.cs').Path
$s=[IO.File]::ReadAllText($p)
$s=$s.Replace('Path.Combine(root,@"core\dist-import\index.html")','Path.Combine(root,@"core\dist-island-live\index.html")').Replace('Path.Combine(root,@"core\dist-import")','Path.Combine(root,@"core\dist-island-live")')
$tmp=Join-Path (Get-Location) 'desktop\TeleMusic-Portable.island-live.cs'
[IO.File]::WriteAllText($tmp,$s)
$dest='E:\TeleMusic-Releases\TeleMusic-Desktop-Phase-05-Island'
$csc="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
try{
& $csc /nologo /target:winexe /platform:x64 /resource:core\release-public.xml,release-public.xml "/out:$dest\desktop\TeleMusic-Island-Live.exe" /win32manifest:desktop\TeleMusic.manifest "/win32icon:$dest\desktop\TeleMusic.ico" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Web.Extensions.dll "/r:$dest\desktop\Microsoft.Web.WebView2.Core.dll" "/r:$dest\desktop\Microsoft.Web.WebView2.WinForms.dll" $tmp core\LaunchPalette.cs core\NativeLocale.cs core\PortablePaths.cs core\CoreUpdatePortable.cs core\CoreServicesPortable.cs core\CoreDiscordPortable.cs core\CoreImportPortable.cs core\CoreAsrPortable.cs core\ReleaseTrust.cs core\MusicIsland.cs
if($LASTEXITCODE){throw 'Compile failed'}
Get-Item "$dest\desktop\TeleMusic-Island-Live.exe","$dest\core\dist-island-live\index.html" | Select-Object FullName,Length
}finally{Remove-Item -LiteralPath $tmp}

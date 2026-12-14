$ErrorActionPreference='Stop'
Set-Location 'E:\TeleMusic-v2 (1)\TeleMusic'
$p='core\MusicIsland.cs'
$old=[IO.File]::ReadAllText((Resolve-Path $p))
$new=[IO.File]::ReadAllText((Resolve-Path ($p+'.motion-new')))
$prefix=$old.Substring(0,$old.IndexOf('sealed class MusicIsland : Form'))
[IO.File]::WriteAllText((Resolve-Path $p),$prefix+$new)
$dest='E:\TeleMusic-Releases\TeleMusic-Desktop-Phase-05-Island\desktop'
$csc="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
& $csc /nologo /target:winexe /platform:x64 /resource:core\release-public.xml,release-public.xml "/out:$dest\TeleMusic-Motion.exe" /win32manifest:desktop\TeleMusic.manifest "/win32icon:$dest\TeleMusic.ico" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Web.Extensions.dll "/r:$dest\Microsoft.Web.WebView2.Core.dll" "/r:$dest\Microsoft.Web.WebView2.WinForms.dll" desktop\TeleMusic-Portable.cs core\LaunchPalette.cs core\NativeLocale.cs core\PortablePaths.cs core\CoreUpdatePortable.cs core\CoreServicesPortable.cs core\CoreDiscordPortable.cs core\CoreImportPortable.cs core\CoreAsrPortable.cs core\ReleaseTrust.cs core\MusicIsland.cs
if($LASTEXITCODE){throw 'Compile failed'}
Get-Item "$dest\TeleMusic-Motion.exe" | Select-Object FullName,Length

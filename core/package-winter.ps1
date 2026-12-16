param([string]$Output='E:\TeleMusic-Releases',[string]$BaseZip='E:\TeleMusic-Releases\TeleMusic-1.9.0-Portable.zip')
$ErrorActionPreference='Stop'
$tree=Join-Path $Output 'TeleMusic-1.11.0-Portable'
$zip=Join-Path $Output 'TeleMusic-1.11.0-Portable.zip'
$setup=Join-Path $Output 'TeleMusic-1.11.0-Setup-x64.exe'
foreach($path in @($tree,$zip,$setup,"$zip.sig")){if(Test-Path -LiteralPath $path){throw "Already exists $path"}}
& "$PSScriptRoot\build-winter.ps1" -Destination $tree -BaseZip $BaseZip
& node "$PSScriptRoot\release-check.cjs" $tree
if($LASTEXITCODE){throw 'Package validation failed'}
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::CreateFromDirectory($tree,$zip)
& "$PSScriptRoot\sign-winter.ps1" -Archive $zip
Push-Location -LiteralPath (Split-Path $PSScriptRoot -Parent)
try{
 $csc="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
 & $csc /codepage:65001 /nologo /target:winexe /platform:x64 "/out:$setup" /win32manifest:desktop\TeleMusic.manifest /win32icon:desktop\TeleMusic-Setup.ico /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll desktop\TeleMusic-Setup.cs desktop\InstallIntegration.cs core\NativeLocale.cs
 if($LASTEXITCODE){throw 'Setup build failed'}
 $source=[IO.File]::OpenRead($zip)
 $target=[IO.File]::Open($setup,[IO.FileMode]::Append)
 $sha=[Security.Cryptography.SHA256]::Create()
 try{
  $source.CopyTo($target)
  $source.Position=0
  $target.Write([BitConverter]::GetBytes([long]$source.Length),0,8)
  $target.Write($sha.ComputeHash($source),0,32)
  $target.Write([Text.Encoding]::ASCII.GetBytes('TMSET178'),0,8)
 }finally{$target.Dispose();$source.Dispose();$sha.Dispose()}
 Get-FileHash $zip,$setup,"$zip.sig" | ForEach-Object {$_.Hash.ToLowerInvariant()+'  '+[IO.Path]::GetFileName($_.Path)} | Set-Content (Join-Path $Output 'TeleMusic-1.11.0-SHA256.txt') -Encoding ascii
}finally{Pop-Location}

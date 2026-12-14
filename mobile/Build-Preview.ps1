$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
if(!(Test-Path 'mobile\www\index.html')){Push-Location mobile;try{& npm.cmd run build;if($LASTEXITCODE -ne 0){throw 'Mobile build failed'}}finally{Pop-Location}}
$dir=Join-Path $root 'mobile\preview';New-Item -ItemType Directory -Force $dir|Out-Null
$csc=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
foreach($name in @('Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll')){Copy-Item (Join-Path $root "desktop\$name") (Join-Path $dir $name) -Force}
$exe=Join-Path $dir 'TeleMusic-Mobile.exe'
Push-Location $dir
try{& $csc /nologo /target:winexe /platform:x64 "/win32manifest:$root\desktop\TeleMusic.manifest" "/win32icon:$root\desktop\TeleMusic-Setup.ico" "/out:$exe" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:Microsoft.Web.WebView2.Core.dll /r:Microsoft.Web.WebView2.WinForms.dll MobilePreview.cs;if($LASTEXITCODE -ne 0){throw 'Preview host compilation failed'}}finally{Pop-Location}
Write-Output "Preview built: $exe"
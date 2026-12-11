param([string]$Destination)
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent;Set-Location -LiteralPath $root
if(!$Destination){$Destination=Join-Path $root 'release\TeleMusic-0.9.4-win-x64'}
$Destination=[IO.Path]::GetFullPath($Destination)
$node=(Get-Command node.exe -ErrorAction Stop).Source
if(!(Test-Path node_modules\tsx) -or !(Test-Path core\node_modules\vite)){throw 'Run npm ci, then npm ci --prefix core.'}
foreach($name in @('Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll')){if(!(Test-Path "desktop\$name")){throw "Provide the x64 WebView2 SDK file desktop\$name."}}
& .\core\prepare-demo-assets.ps1
$neutral=Join-Path $root "release\neutral-covers"
& .\core\prepare-demo-assets.ps1 -Folder $neutral
& $node -e "require('esbuild').buildSync({entryPoints:['core/service-worker.ts'],outfile:'core/service-worker.cjs',bundle:true,platform:'node',format:'cjs',external:['kuroshiro','kuroshiro-analyzer-kuromoji']});require('esbuild').buildSync({entryPoints:['core/import-worker.ts'],outfile:'core/import-worker.cjs',bundle:true,platform:'node',format:'cjs'})"
if($LASTEXITCODE -ne 0){throw 'Worker build failed'}
& $node core\node_modules\vite\bin\vite.js build --config core\vite.import.config.mjs
if($LASTEXITCODE -ne 0){throw 'Vite build failed'}
& $node core\portable-build.cjs $Destination $neutral
if($LASTEXITCODE -ne 0){throw 'Packaging failed'}
Push-Location desktop
try{
$csc=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $csc /nologo /target:winexe /platform:x64 /win32manifest:TeleMusic.manifest /win32icon:TeleMusic.ico "/out:$Destination\desktop\TeleMusic.exe" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Web.Extensions.dll /r:Microsoft.Web.WebView2.Core.dll /r:Microsoft.Web.WebView2.WinForms.dll TeleMusic-Portable.cs ..\core\CoreServicesPortable.cs ..\core\CoreImportPortable.cs ..\core\PortablePaths.cs
if($LASTEXITCODE -ne 0){throw 'Native build failed'}
}finally{Pop-Location}
Write-Output "Local candidate built: $Destination"

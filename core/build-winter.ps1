param([string]$BaseZip='E:\TeleMusic-Releases\TeleMusic-1.9.0-Portable.zip',[string]$Destination='E:\TeleMusic-Releases\TeleMusic-1.11.0-Portable')
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
Push-Location -LiteralPath $root
try{
 if(Test-Path -LiteralPath $Destination){throw 'Choose a new output folder'}
 if((Get-FileHash $BaseZip).Hash -ne '3489ec9bd86078310716ce52448cffd6bd78eebff5d5c4dbfe5682eebe16a3ce'){throw 'Unexpected base ZIP'}
 New-Item -ItemType Directory -Path $Destination | Out-Null
 & tar.exe -xf $BaseZip -C $Destination --exclude 'core/dist-import/*' --exclude 'desktop/TeleMusic.exe'
 if($LASTEXITCODE){throw 'Extraction failed'}
 & node core/node_modules/vite/bin/vite.js build --config core/vite.import.config.mjs --outDir "$Destination\core\dist-import" --emptyOutDir --logLevel error
 if($LASTEXITCODE){throw 'Vite failed'}
 # Restore the demo assets and fonts from the verified distribution on a clean checkout.
 & tar.exe -xf $BaseZip -C $Destination 'core/dist-import/covers' 'core/dist-import/fonts'
 if($LASTEXITCODE){throw 'Static assets missing from base package'}
 $csc="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
 $common=@('/nologo','/codepage:65001','/target:winexe','/platform:x64','/resource:core\release-public.xml,release-public.xml')
 & $csc @common "/out:$Destination\desktop\WinterUpdater.exe" /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll core\WinterUpdater.cs core\ReleaseTrust.cs
 if($LASTEXITCODE){throw 'Updater failed'}
 & $csc @common "/out:$Destination\desktop\TeleMusic.exe" /win32manifest:desktop\TeleMusic.manifest "/win32icon:$Destination\desktop\TeleMusic.ico" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Web.Extensions.dll "/r:$Destination\desktop\Microsoft.Web.WebView2.Core.dll" "/r:$Destination\desktop\Microsoft.Web.WebView2.WinForms.dll" desktop\TeleMusic-Portable.cs core\LaunchPalette.cs core\NativeLocale.cs core\PortablePaths.cs core\CoreUpdatePortable.cs core\CoreServicesPortable.cs core\CoreDiscordPortable.cs core\CoreImportPortable.cs core\CoreAsrPortable.cs core\ReleaseTrust.cs core\MusicIsland.cs
 if($LASTEXITCODE){throw 'Host failed'}
 Copy-Item -LiteralPath "$PSScriptRoot\portable-readme.txt" -Destination "$Destination\README.txt" -Force
 Write-Output $Destination
}finally{Pop-Location}

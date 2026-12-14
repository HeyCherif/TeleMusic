$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$sdk=$env:ANDROID_HOME;if(!$sdk){$sdk=$env:ANDROID_SDK_ROOT};if(!$sdk){$sdk=Join-Path $env:LOCALAPPDATA 'Android\Sdk'}
$jdk=$env:JAVA_HOME
if(!$jdk){$java=Get-Command java.exe -ErrorAction SilentlyContinue;if($java){$jdk=Split-Path -Parent (Split-Path -Parent $java.Source)}}
if(!$jdk -or !(Test-Path "$jdk\bin\java.exe")){throw 'JDK missing. Install a compatible JDK (21 recommended) and configure JAVA_HOME.'}
if(!(Test-Path "$sdk\platforms\android-36\android.jar")){throw "Android SDK 36 missing: $sdk"}
$env:JAVA_HOME=$jdk;$env:ANDROID_HOME=$sdk;$env:ANDROID_SDK_ROOT=$sdk
& npm.cmd run sync
if($LASTEXITCODE -ne 0){throw 'Capacitor sync failed'}
Push-Location android
try{& .\gradlew.bat assembleDebug --no-daemon;if($LASTEXITCODE -ne 0){throw 'APK build failed'}}finally{Pop-Location}
$apk=Join-Path $PSScriptRoot 'android\app\build\outputs\apk\debug\app-debug.apk'
if(!(Test-Path $apk)){throw 'APK missing'}
Write-Output "APK: $apk"
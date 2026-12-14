param([string]$TempRoot=$env:TEMP)
$ErrorActionPreference='Stop'
$qa=Join-Path $TempRoot ("TeleMusic test "+[guid]::NewGuid().ToString("N"))
New-Item $qa -ItemType Directory | Out-Null
$csc="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$rsa=[Security.Cryptography.RSACryptoServiceProvider]::new(3072,[Security.Cryptography.CspParameters]::new(24))
$rsa.PersistKeyInCsp=$false
$rsa.ToXmlString($false) | Set-Content "$qa\public.xml" -Encoding ascii
& $csc /nologo /target:winexe "/resource:$qa\public.xml,release-public.xml" "/out:$qa\Updater.exe" /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll "$PSScriptRoot\WinterUpdater.cs" "$PSScriptRoot\ReleaseTrust.cs"
if($LASTEXITCODE){throw 'Updater compile failed'}
& $csc /nologo /target:winexe "/out:$qa\Stub.exe" "$PSScriptRoot\WinterTestStub.cs"
if($LASTEXITCODE){throw 'Stub compile failed'}
foreach($case in 'good','bad','tampered'){
 $root="$qa\$case";$data="$root\data";$stage="$qa\package-$case";$zip="$qa\$case.zip"
 $parts='desktop','core','runtime','tools','licenses','node_modules'
 foreach($part in ($parts+'data')){
  New-Item "$root\$part","$stage\$part" -ItemType Directory -Force | Out-Null
  'old' | Set-Content "$root\$part\marker"
  $case | Set-Content "$stage\$part\marker"
 }
 'custom' | Set-Content "$root\storage-path.txt"
 Copy-Item "$qa\Stub.exe" "$root\desktop\TeleMusic.exe"
 Copy-Item "$qa\Stub.exe" "$stage\desktop\TeleMusic.exe"
 New-Item "$stage\core\dist-import" -ItemType Directory | Out-Null
 New-Item "$stage\core\dist-import\index.html","$stage\desktop\WinterUpdater.exe","$stage\runtime\node.exe" -ItemType File | Out-Null
 [IO.Compression.ZipFile]::CreateFromDirectory($stage,$zip)
 $hash=(Get-FileHash $zip).Hash.ToLowerInvariant()
 $payload=[Text.Encoding]::ASCII.GetBytes("TeleMusic/9.9.9/$hash")
 [IO.File]::WriteAllBytes("$zip.sig",$rsa.SignData($payload,'SHA256'))
 if($case -eq 'tampered'){[IO.File]::AppendAllText($zip,'x')}
 $parent=Start-Process "$env:WINDIR\System32\ping.exe" -ArgumentList '-n 2 127.0.0.1' -WindowStyle Hidden -PassThru
 $proc=Start-Process "$qa\Updater.exe" -ArgumentList ('"{0}" "{1}" 9.9.9 "{2}" {3}' -f $root,$data,$zip,$parent.Id) -WindowStyle Hidden -PassThru
 if(!$proc.WaitForExit(15000)){throw 'Updater timed out'}
 Start-Sleep -Milliseconds 350
 $expected=if($case -eq 'good'){'good'}else{'old'}
 $runs=(Get-Content "$data\runs" -Raw).Trim()
 if($runs -ne @{good='good';bad='bad old';tampered='old'}[$case]){throw "Startup sequence $runs"}
 foreach($part in $parts){
  if((Get-Content "$root\$part\marker") -ne $expected){throw "Wrong $part"}
 }
 if((Get-Content "$data\marker") -ne 'old' -or (Get-Content "$root\storage-path.txt") -ne 'custom'){throw 'Data changed'}
 Write-Output "PASS $case ($runs), settings and data intact"
}
$rsa.Dispose()

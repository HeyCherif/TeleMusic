param([Parameter(Mandatory)][string]$Archive)
$ErrorActionPreference='Stop'
$file=Get-Item -LiteralPath $Archive
if($file.Name -notmatch '^TeleMusic-(\d+\.\d+\.\d+)-Portable\.zip$'){throw 'Expected TeleMusic-X.Y.Z-Portable.zip'}
$version=$Matches[1]
$params=[Security.Cryptography.CspParameters]::new(24)
$params.KeyContainerName='TeleMusic Releases Winter 2026'
$params.Flags=[Security.Cryptography.CspProviderFlags]::UseExistingKey
$rsa=[Security.Cryptography.RSACryptoServiceProvider]::new(3072,$params)
try{
 if($rsa.ToXmlString($false) -cne (Get-Content "$PSScriptRoot\release-public.xml" -Raw).Trim()){throw 'Wrong signing key'}
 $hash=(Get-FileHash -LiteralPath $file.FullName).Hash.ToLowerInvariant()
 $payload=[Text.Encoding]::ASCII.GetBytes("TeleMusic/$version/$hash")
 [IO.File]::WriteAllBytes($file.FullName+'.sig',$rsa.SignData($payload,'SHA256'))
}finally{$rsa.Dispose()}

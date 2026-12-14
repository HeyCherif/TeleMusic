$ErrorActionPreference='Stop'
$p='E:\TeleMusic-v2 (1)\TeleMusic';Set-Location -LiteralPath $p
& 'C:\Program Files\nodejs\node.exe' core\build-migration-bench.cjs
if($LASTEXITCODE -ne 0){throw 'Source generation failed'}
Set-Location desktop
foreach($name in @('TeleMusic-StableBench','TeleMusic-CoreBench')){
 $extra=@();if($name -eq 'TeleMusic-CoreBench'){$extra=@('/r:System.Web.Extensions.dll','..\core\CoreServices.cs')}
 & 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe' /nologo /target:winexe /platform:x64 /win32manifest:TeleMusic.manifest /win32icon:TeleMusic.ico /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:Microsoft.Web.WebView2.Core.dll /r:Microsoft.Web.WebView2.WinForms.dll "/out:$name.exe" "$name.cs" @extra
 if($LASTEXITCODE -ne 0){throw 'Compile failed'}
}
if(Get-Process TeleMusic-v70,TeleMusic-CoreMigrated,TeleMusic-Migration,TeleMusic-Portability,TeleMusic-StableBench,TeleMusic-CoreBench -ErrorAction SilentlyContinue){throw 'Profile in use'}
$old=Get-Process TeleMusic-CoreServices -ErrorAction SilentlyContinue
foreach($o in $old){if($o.Path -eq "$p\desktop\TeleMusic-CoreServices.exe"){$o.CloseMainWindow()|Out-Null;$o.WaitForExit(5000)|Out-Null}}
if(Get-Process TeleMusic-CoreServices -ErrorAction SilentlyContinue){throw 'Prototype did not close'}
if(netstat -ano -p tcp|Select-String ':3000\s+\S+\s+LISTENING'){throw 'Port 3000 occupied'}
$reports=@()
foreach($v in @('StableBench','CoreBench')){
 $log="E:\TeleMusic-cache\launch-TeleMusic-$v.log"
 $oldCount=if(Test-Path $log){@(Get-Content $log).Count}else{0}
 $proc=Start-Process -FilePath "$p\desktop\TeleMusic-$v.exe" -WorkingDirectory "$p\desktop" -PassThru
 try{
  $ready=$false
  for($i=0;$i -lt 60;$i++){Start-Sleep -Milliseconds 500;if($proc.HasExited){throw 'App exited'};if(Test-Path $log){$lines=@(Get-Content $log|Select-Object -Skip $oldCount);if($lines -match ' ms revealed$'){$ready=$true;break}}}
  if(!$ready){throw 'UI not ready'}
  Start-Sleep -Seconds 8
  Set-Location -LiteralPath $p
  $sample=& .\desktop\measure-runtime.ps1 -Version $v
  $report=$sample|ConvertFrom-Json
  $report|Add-Member -NotePropertyName launch -NotePropertyValue ($lines|Select-String ' ms revealed$'|Select-Object -Last 1).Line
  $reports+=$report;$report|ConvertTo-Json -Compress
 }finally{$proc.CloseMainWindow()|Out-Null;if(!$proc.WaitForExit(8000)){throw 'Benchmark host did not close'}}
 Start-Sleep -Seconds 2
}
$reports|ConvertTo-Json|Set-Content -Encoding UTF8 'E:\TeleMusic-cache\core-migration-benchmark.json'

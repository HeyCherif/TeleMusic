param([string]$Version='v64')
$root=Get-Process ("TeleMusic-"+$Version) -ErrorAction Stop|Select-Object -First 1
$all=@(Get-WmiObject Win32_Process)
$ids=@([int]$root.Id)
do{$old=$ids.Count;$ids=@($ids+@($all|Where-Object {$ids -contains [int]$_.ParentProcessId}|ForEach-Object {[int]$_.ProcessId})|Sort-Object -Unique)}while($ids.Count -gt $old)
function Snap {
 $ps=@(Get-Process -Id $ids -ErrorAction SilentlyContinue)
 [pscustomobject]@{cpu=($ps|Measure-Object CPU -Sum).Sum;ws=($ps|Measure-Object WorkingSet64 -Sum).Sum;private=($ps|Measure-Object PrivateMemorySize64 -Sum).Sum;count=$ps.Count}
}
$a=Snap;$sw=[Diagnostics.Stopwatch]::StartNew();Start-Sleep -Seconds 5;$b=Snap;$sw.Stop()
[pscustomobject]@{version=$Version;processes=$b.count;workingSetMiB=[math]::Round($b.ws/1MB,1);privateMiB=[math]::Round($b.private/1MB,1);cpuPercentMachine=[math]::Round(100*($b.cpu-$a.cpu)/$sw.Elapsed.TotalSeconds/[Environment]::ProcessorCount,2);sampleSeconds=[math]::Round($sw.Elapsed.TotalSeconds,2)}|ConvertTo-Json -Compress

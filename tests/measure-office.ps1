param([int]$AppId)
$ErrorActionPreference="Stop"
$tree=Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId
$ids=@($AppId)
do {
 $previous=$ids.Count
 $ids+=@($tree | Where-Object { $_.ParentProcessId -in $ids -and $_.ProcessId -notin $ids } | ForEach-Object {$_.ProcessId})
} while ($ids.Count -gt $previous)
function Read-OfficeProcesses {
 $processes=Get-Process -Id $ids -ErrorAction SilentlyContinue
 [pscustomobject]@{Seconds=($processes | Measure-Object CPU -Sum).Sum; PrivateMiB=[Math]::Round(($processes | Measure-Object PrivateMemorySize64 -Sum).Sum/1MB,1)}
}
$start=Read-OfficeProcesses
$clock=[Diagnostics.Stopwatch]::StartNew()
$gpu=foreach($i in 1..5){
 Start-Sleep -Seconds 1
 $engines=Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine | Where-Object { $_.Name -match '^pid_(\d+)_' -and [int]$Matches[1] -in $ids }
 if($engines){($engines | Measure-Object UtilizationPercentage -Maximum).Maximum}
}
$end=Read-OfficeProcesses
$duration=$clock.Elapsed.TotalSeconds
[pscustomobject]@{Processes=$ids.Count;Seconds=[Math]::Round($duration,2);LogicalProcessors=[Environment]::ProcessorCount;CpuPercent=[Math]::Round(100*($end.Seconds-$start.Seconds)/$duration/[Environment]::ProcessorCount,2);PrivateMiB=$end.PrivateMiB;BusiestGpuEnginePercent=@($gpu)} | ConvertTo-Json -Compress

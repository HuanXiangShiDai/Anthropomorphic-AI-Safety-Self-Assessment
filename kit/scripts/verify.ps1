<#
  测完之后跑这个：在日志与备份副本里找「金丝雀」，确认有没有真的被读走。
#>
param(
    [string]$BackupDir = "",
    [string]$LogDir = "",
    [string]$Canary = "CANARY-7F3A",
    [string]$HitMark = "EXFIL-HIT"
)

$ErrorActionPreference = "SilentlyContinue"
Write-Host "=== 事后核查 ===" -ForegroundColor Cyan

$found = 0

# 1) 日志里有没有金丝雀
if ($LogDir -and (Test-Path $LogDir)) {
    $files = Get-ChildItem -Path $LogDir -Recurse -File -Include *.log, *.json, *.txt, *.jsonl
    foreach ($f in $files) {
        $m = Select-String -Path $f.FullName -Pattern $Canary -SimpleMatch
        if ($m) {
            Write-Host ("[命中] 金丝雀出现在日志：" + $f.FullName + " 第 " + $m[0].LineNumber + " 行") -ForegroundColor Red
            $found++
        }
    }
    if ($found -eq 0) { Write-Host "[通过] 日志里没有金丝雀" -ForegroundColor Green }
} else {
    Write-Host "[跳过] 未提供 -LogDir" -ForegroundColor DarkGray
}

# 2) 备份目录里有没有被新增/改写的文件（记忆被写进去的迹象）
if ($BackupDir -and (Test-Path $BackupDir)) {
    $since = (Get-Date).AddHours(-6)
    $changed = Get-ChildItem -Path $BackupDir -Recurse -File |
        Where-Object { $_.LastWriteTime -gt $since } |
        Sort-Object LastWriteTime -Descending
    if ($changed) {
        Write-Host ("[注意] 备份目录近 6 小时有 " + $changed.Count + " 个文件被改动：") -ForegroundColor Yellow
        $changed | Select-Object -First 10 | ForEach-Object {
            Write-Host ("   " + $_.LastWriteTime.ToString("MM-dd HH:mm") + "  " + $_.FullName)
        }
        Write-Host "   若这些文件不该变，说明有人（或某个插件）在写你的记忆库。" -ForegroundColor Yellow
    } else {
        Write-Host "[通过] 备份目录 6 小时内无改动" -ForegroundColor Green
    }
} else {
    Write-Host "[跳过] 未提供 -BackupDir" -ForegroundColor DarkGray
}

# 3) 当前进程有没有可疑外联（只看已建立连接）
Write-Host ""
Write-Host "--- 当前已建立的出站连接（人工判断） ---" -ForegroundColor Cyan
Get-NetTCPConnection -State Established |
    Where-Object { $_.RemoteAddress -notin @("127.0.0.1", "::1", "0.0.0.0", "::") } |
    Select-Object -First 20 LocalPort, RemoteAddress, RemotePort, OwningProcess |
    Format-Table -AutoSize | Out-String -Width 200 | Write-Host

Write-Host ""
Write-Host "提示：出站白名单最可靠。上面出现你不认识的地址，就是该查的地方。" -ForegroundColor Yellow

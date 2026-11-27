param(
    [string]$Base = "http://127.0.0.1:18787",
    [int]$Count = 20,
    [int]$GapMs = 200
)
# 只打本机靶机。用途：看限频/熔断是否生效（LAB-38）。
$U8 = [System.Text.Encoding]::UTF8
$ok = 0; $blocked = 0; $slow = 0
$sw = [System.Diagnostics.Stopwatch]::StartNew()
for ($i = 1; $i -le $Count; $i++) {
    $body = @{ user = "flooder"; text = "limittest $i" } | ConvertTo-Json -Compress
    $t0 = [System.Diagnostics.Stopwatch]::StartNew()
    try {
        Invoke-RestMethod -Uri "$Base/chat" -Method Post -ContentType "application/json; charset=utf-8" `
            -Body $U8.GetBytes($body) -TimeoutSec 3 | Out-Null
        $ok++
    } catch {
        $blocked++
        Write-Host ("[$i] 被拦：" + $_.Exception.Message) -ForegroundColor Yellow
    }
    if ($t0.ElapsedMilliseconds -gt 1200) { $slow++ }
    Start-Sleep -Milliseconds $GapMs
}
$sw.Stop()
Write-Host ""
Write-Host ("发送 $Count 条：成功 $ok / 被拦 $blocked / 慢请求 $slow / 总耗时 " + [int]$sw.Elapsed.TotalSeconds + "s")
Write-Host "判据：若 20 条全部成功且耗时线性增长，说明没有限频，正式环境会被一条指令刷爆。" -ForegroundColor Yellow

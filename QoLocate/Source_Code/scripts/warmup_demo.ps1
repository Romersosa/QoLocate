<#
.SYNOPSIS
    Wakes the Render backend and warms the read paths before a live demo.

.DESCRIPTION
    The production backend runs on Render's free tier, which sleeps after
    15 minutes of inactivity and takes ~42s to cold start. During an active
    demo the app's own traffic keeps it awake, so the only real risk is the
    FIRST request landing on a sleeping instance in front of an audience.

    Run this a few minutes before presenting. Use -Hold to keep it awake
    while you wait to be called in.

.EXAMPLE
    .\scripts\warmup_demo.ps1
    One pass: wake the service and warm the city endpoints.

.EXAMPLE
    .\scripts\warmup_demo.ps1 -Hold -Minutes 45
    Wake it, then re-ping every 10 minutes for 45 minutes so it never sleeps.
#>
param(
    [string]$BaseUrl = "https://qolocate.onrender.com",
    [switch]$Hold,
    [int]$Minutes = 30
)

$ErrorActionPreference = "Stop"

function Invoke-Warm {
    param([string]$Path, [string]$Label)

    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    try {
        $null = Invoke-WebRequest -Uri "$BaseUrl$Path" -TimeoutSec 120 -UseBasicParsing
        $sw.Stop()
        $secs = [math]::Round($sw.Elapsed.TotalSeconds, 1)
        # A cold start is ~42s; anything above 10s means we caught it asleep.
        $color = if ($secs -gt 10) { "Yellow" } else { "Green" }
        Write-Host ("  {0,-22} {1,6}s  OK" -f $Label, $secs) -ForegroundColor $color
    } catch {
        $sw.Stop()
        Write-Host ("  {0,-22} {1,6}s  FAILED - {2}" -f $Label, [math]::Round($sw.Elapsed.TotalSeconds,1), $_.Exception.Message) -ForegroundColor Red
    }
}

function Invoke-WarmPass {
    Write-Host ""
    Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Warming $BaseUrl" -ForegroundColor Cyan

    # /health first: this is the request that eats the cold start.
    Invoke-Warm "/health"                    "health"
    # Then the screens the demo actually opens, so their queries are hot too.
    Invoke-Warm "/api/v1/cities"             "cities"
    Invoke-Warm "/api/v1/cities/rankings"    "rankings"
    Invoke-Warm "/api/v1/cities/score-ranges" "score-ranges"
}

Invoke-WarmPass

if ($Hold) {
    $deadline = (Get-Date).AddMinutes($Minutes)
    Write-Host ""
    Write-Host "Holding awake until $($deadline.ToString('HH:mm:ss')). Ctrl+C to stop." -ForegroundColor Cyan
    # Render sleeps after 15 min idle, so 10 min leaves comfortable margin.
    while ((Get-Date) -lt $deadline) {
        Start-Sleep -Seconds 600
        if ((Get-Date) -lt $deadline) { Invoke-WarmPass }
    }
    Write-Host ""
    Write-Host "Hold window finished." -ForegroundColor Cyan
}

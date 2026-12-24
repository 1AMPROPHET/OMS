<#
Start the OMS backend (Spring Boot, port 8080) and frontend (Vite, port 5173).

Usage:
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\start-services.ps1
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\start-services.ps1 -Target backend
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\start-services.ps1 -Target frontend

Each service runs inside a detached scheduled task (OMS-Backend / OMS-Frontend)
so it keeps running after the terminal closes. Logs are written to logs\.
#>
param(
    [ValidateSet('all', 'backend', 'frontend')]
    [string]$Target = 'all',
    [switch]$Run
)

$ErrorActionPreference = 'Stop'

$scriptPath = $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $PSScriptRoot
$backendDir = Join-Path $root 'backend'
$frontendDir = Join-Path $root 'frontend'
$logDir = Join-Path $root 'logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

$backendLog = Join-Path $logDir 'backend.log'
$frontendLog = Join-Path $logDir 'frontend.log'

# 后端工具链固定使用本地缓存的 JDK 17 与 Maven 3.9.16
$toolsDir = 'C:\Users\Administrator\.cache\oms-tools'
$jdkHome = Get-ChildItem -Path $toolsDir -Directory -Filter 'jdk-17*' -ErrorAction SilentlyContinue |
    Select-Object -First 1 -ExpandProperty FullName
$mavenHome = Get-ChildItem -Path $toolsDir -Directory -Filter 'apache-maven-3.9.16*' -ErrorAction SilentlyContinue |
    Select-Object -First 1 -ExpandProperty FullName
$mavenSettings = Join-Path $toolsDir 'settings.xml'

function Test-Port([int]$Port) {
    return [bool](Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
}

if ($Run) {
    # Detached worker mode, invoked by the scheduled task.
    if ($Target -eq 'backend') {
        if (-not $jdkHome) {
            throw "JDK 17 not found under $toolsDir"
        }
        if (-not $mavenHome) {
            throw "Maven 3.9.16 not found under $toolsDir"
        }
        $env:JAVA_HOME = $jdkHome
        $env:Path = "$(Join-Path $jdkHome 'bin');$(Join-Path $mavenHome 'bin');$env:Path"
        $mvn = Join-Path $mavenHome 'bin\mvn.cmd'
        $mvnArgs = @()
        if (Test-Path $mavenSettings) {
            $mvnArgs += @('-s', $mavenSettings)
        }
        $mvnArgs += @('-DskipTests', 'spring-boot:run')
        Set-Location $backendDir
        while ($true) {
            if (Test-Port 8080) {
                Start-Sleep -Seconds 10
                continue
            }
            & $mvn @mvnArgs *> $backendLog
            Start-Sleep -Seconds 5
        }
    } else {
        Set-Location $frontendDir
        while ($true) {
            npm run dev *> $frontendLog
            Start-Sleep -Seconds 5
        }
    }
    return
}

function Ensure-Task([string]$Name, [string]$Service) {
    $argLine = "-NoProfile -ExecutionPolicy Bypass -File `"$scriptPath`" -Run -Target $Service"
    $task = Get-ScheduledTask -TaskName $Name -ErrorAction SilentlyContinue
    if ($task -and $task.Actions[0].Execute -eq 'powershell.exe' -and $task.Actions[0].Arguments -eq $argLine) {
        return
    }
    $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $argLine -WorkingDirectory $root
    $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
        -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
    $principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Limited
    Register-ScheduledTask -TaskName $Name -Action $action -Settings $settings -Principal $principal -Force | Out-Null
    Write-Host "[oms] registered scheduled task $Name"
}

function Start-Service-Task([string]$Name, [int]$Port) {
    Ensure-Task $Name ($(if ($Name -eq 'OMS-Backend') { 'backend' } else { 'frontend' }))
    if (Test-Port $Port) {
        Write-Host "[oms] port $Port already listening, skip starting $Name"
        return
    }
    $task = Get-ScheduledTask -TaskName $Name -ErrorAction SilentlyContinue
    if ($task -and $task.State -eq 'Running') {
        Write-Host "[oms] $Name is already running, waiting for port $Port"
        return
    }
    Start-ScheduledTask -TaskName $Name
    Write-Host "[oms] starting $Name"
}

function Wait-Http([string]$Url, [int]$TimeoutSeconds) {
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 3
            if ($response.StatusCode -eq 200) { return $true }
        } catch {
        }
        Start-Sleep -Seconds 2
    }
    return $false
}

$results = @()

if ($Target -eq 'all' -or $Target -eq 'backend') {
    Start-Service-Task 'OMS-Backend' 8080
    $ok = Wait-Http 'http://localhost:8080/api/health' 120
    $results += [pscustomobject]@{ Service = 'Backend'; Url = 'http://localhost:8080'; Ready = $ok; Log = $backendLog }
}

if ($Target -eq 'all' -or $Target -eq 'frontend') {
    Start-Service-Task 'OMS-Frontend' 5173
    $ok = Wait-Http 'http://localhost:5173' 120
    $results += [pscustomobject]@{ Service = 'Frontend'; Url = 'http://localhost:5173'; Ready = $ok; Log = $frontendLog }
}

$results | Format-Table -AutoSize | Out-String | Write-Host

if ($results | Where-Object { -not $_.Ready }) {
    Write-Host '[oms] some services failed to become ready in time, check the log files above'
    exit 1
}

Write-Host '[oms] all requested services are ready'

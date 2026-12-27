<#
Start PostgreSQL (port 5432), the OMS backend (Spring Boot, port 8080) and frontend (Vite, port 5173).

Usage:
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\start-services.ps1
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\start-services.ps1 -Target backend
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\start-services.ps1 -Target frontend
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\start-services.ps1 -Target postgres

Each service runs inside a detached scheduled task (OMS-Postgres / OMS-Backend / OMS-Frontend)
so it keeps running after the terminal closes. Logs are written to logs\.
#>
param(
    [ValidateSet('all', 'backend', 'frontend', 'postgres')]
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
$postgresLog = Join-Path $logDir 'postgres.log'
$pgHome = if ($env:OMS_PG_HOME) { $env:OMS_PG_HOME } else { 'D:\software\PostgreSQL' }
$pgData = Join-Path $pgHome 'data'

# 工具链解析：优先环境变量，其次本地缓存目录，最后回退到 PATH 中的 java / mvn
$toolDirs = @(
    (Join-Path $env:USERPROFILE '.cache\oms-tools'),
    'C:\Users\Administrator\.cache\oms-tools'
) | Select-Object -Unique

function Find-ToolDir([string]$Pattern) {
    foreach ($dir in $toolDirs) {
        if (Test-Path $dir) {
            $found = Get-ChildItem -Path $dir -Directory -Filter $Pattern -ErrorAction SilentlyContinue |
                Select-Object -First 1 -ExpandProperty FullName
            if ($found) { return $found }
        }
    }
    return $null
}

$jdkHome = if ($env:OMS_JDK_HOME) {
    $env:OMS_JDK_HOME
} elseif ($env:JAVA_HOME) {
    $env:JAVA_HOME
} else {
    Find-ToolDir 'jdk-17*'
}
$mavenHome = if ($env:OMS_MAVEN_HOME) { $env:OMS_MAVEN_HOME } else { Find-ToolDir 'apache-maven-*' }
$mavenSettings = ''
foreach ($dir in $toolDirs) {
    $candidate = Join-Path $dir 'settings.xml'
    if (Test-Path $candidate) { $mavenSettings = $candidate; break }
}

function Test-Port([int]$Port) {
    return [bool](Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
}

if ($Run) {
    # Detached worker mode, invoked by the scheduled task.
    $workerLog = if ($Target -eq 'backend') {
        $backendLog
    } elseif ($Target -eq 'postgres') {
        $postgresLog
    } else {
        $frontendLog
    }
    try {
        if ($Target -eq 'postgres') {
            $postgresExe = Join-Path $pgHome 'bin\postgres.exe'
            if (-not (Test-Path $postgresExe)) {
                throw "PostgreSQL not found: $postgresExe (set OMS_PG_HOME)"
            }
            Set-Location $pgHome
            # Redirect native stderr via cmd to avoid PowerShell NativeCommandError on log lines
            $serverLog = Join-Path $logDir 'postgres-server.log'
            & cmd.exe /c "`"$postgresExe`" -D `"$pgData`" >> `"$serverLog`" 2>&1"
        } elseif ($Target -eq 'backend') {
            if (-not $jdkHome) {
                # 从 PATH 中 java 解析真实 JDK 目录（Oracle javapath 是符号链接，需解析目标）
                $javaCmd = Get-Command java -ErrorAction SilentlyContinue
                if ($javaCmd) {
                    $javaPath = $javaCmd.Source
                    try {
                        $target = (Get-Item $javaPath).Target
                        if ($target) { $javaPath = @($target)[0] }
                    } catch {
                    }
                    $candidate = Split-Path -Parent (Split-Path -Parent $javaPath)
                    if (Test-Path (Join-Path $candidate 'bin\java.exe')) {
                        $jdkHome = $candidate
                    }
                }
            }
            if (-not $jdkHome) {
                # 回退扫描常见 JDK 安装目录，优先 JDK 17，其次 20/21
                $jdkCandidates = @()
                foreach ($base in @('D:\software\java', 'C:\Program Files\Java', (Join-Path $env:USERPROFILE '.jdks'))) {
                    if (Test-Path $base) {
                        $jdkCandidates += Get-ChildItem -Path $base -Directory -ErrorAction SilentlyContinue |
                            Where-Object { Test-Path (Join-Path $_.FullName 'bin\java.exe') } |
                            Select-Object -ExpandProperty FullName
                    }
                }
                $jdkHome = $jdkCandidates | Sort-Object {
                    if ($_ -match 'jdk-?17') { 0 } elseif ($_ -match 'jdk-?2[01]') { 1 } else { 2 }
                } | Select-Object -First 1
                if (-not $jdkHome) {
                    throw 'Java not found: set JAVA_HOME / OMS_JDK_HOME or add java to PATH'
                }
            }
            if (-not $mavenHome) {
                $mvnCmd = Get-Command mvn -ErrorAction SilentlyContinue
                if (-not $mvnCmd) {
                    throw 'Maven not found: set OMS_MAVEN_HOME or add mvn to PATH'
                }
                $mvn = $mvnCmd.Source
            } else {
                $mvn = Join-Path $mavenHome 'bin\mvn.cmd'
            }
            $env:JAVA_HOME = $jdkHome
            $env:Path = "$(Join-Path $jdkHome 'bin');$(Split-Path -Parent $mvn);$env:Path"
            $mvnArgs = @()
            if ($mavenSettings -and (Test-Path $mavenSettings)) {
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
    } catch {
        $timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
        Add-Content -Path $workerLog -Value "[$timestamp] [oms] failed to start ${Target}: $($_.Exception.Message)"
        throw
    }
    return
}

function Ensure-Task([string]$Name, [string]$Service) {
    $argLine = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$scriptPath`" -Run -Target $Service"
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
    $service = switch ($Name) {
        'OMS-Backend' { 'backend' }
        'OMS-Postgres' { 'postgres' }
        default { 'frontend' }
    }
    Ensure-Task $Name $service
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

function Wait-Port([int]$Port, [int]$TimeoutSeconds) {
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        if (Test-Port $Port) { return $true }
        Start-Sleep -Seconds 1
    }
    return $false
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

if ($Target -eq 'all' -or $Target -eq 'backend' -or $Target -eq 'postgres') {
    Start-Service-Task 'OMS-Postgres' 5432
    $pgOk = Wait-Port 5432 60
    $results += [pscustomobject]@{ Service = 'PostgreSQL'; Url = 'localhost:5432'; Ready = $pgOk; Log = $postgresLog }
}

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

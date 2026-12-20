@echo off
chcp 65001 > nul
setlocal
title RHEMA NOTE Local Server

rem ------------------------------------------------------------
rem  RHEMA NOTE (Rema Note) - Windows 10/11 local launcher
rem  Double-click this file after extracting the ZIP.
rem  Serves this folder on 127.0.0.1 with built-in PowerShell only
rem  (no Python / Node / other program needed).
rem ------------------------------------------------------------

set "RN_ROOT=%~dp0"
set "RN_BAT=%~f0"

set "RN_PS=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
if not exist "%RN_PS%" set "RN_PS=powershell.exe"

"%RN_PS%" -NoLogo -NoProfile -ExecutionPolicy Bypass -Command "$t = [System.IO.File]::ReadAllText($env:RN_BAT, [System.Text.Encoding]::UTF8); $m = '#=== RHEMA_NOTE_PS1 ==='; $i = $t.LastIndexOf($m); if ($i -lt 0) { Write-Host 'Server script marker not found.'; exit 1 }; & ([scriptblock]::Create($t.Substring($i)))"
set "RN_CODE=%errorlevel%"
endlocal & exit /b %RN_CODE%

#=== RHEMA_NOTE_PS1 ===
# 레마 노트 로컬 서버 (Windows 10/11 기본 내장 PowerShell 5.1용)
# 이 폴더를 127.0.0.1의 빈 포트에 정적 파일로 서빙하고 기본 브라우저를 엽니다.

$ErrorActionPreference = 'Stop'
$utf8NoBom = New-Object -TypeName System.Text.UTF8Encoding -ArgumentList $false
try { [Console]::OutputEncoding = $utf8NoBom } catch { }
try { $Host.UI.RawUI.WindowTitle = '레마 노트 로컬 서버' } catch { }

function Stop-WithPause([string]$message) {
  Write-Host ''
  Write-Host $message
  Write-Host ''
  try { [void](Read-Host '  계속하려면 Enter 키를 누르세요') } catch { }
  exit 1
}

$root = $env:RN_ROOT
if (-not $root) { $root = (Get-Location).Path }
try { $root = [System.IO.Path]::GetFullPath($root) } catch { $root = (Get-Location).Path }
if ($root.Length -gt 3) { $root = $root.TrimEnd('\') }
if ($root.EndsWith('\')) { $rootPrefix = $root } else { $rootPrefix = $root + '\' }

if (-not [System.IO.File]::Exists([System.IO.Path]::Combine($root, 'index.html'))) {
  Stop-WithPause "  [오류] index.html 파일을 찾지 못했습니다.`n  레마노트-실행하기.bat 파일이 index.html과 같은 폴더에 있어야 합니다.`n  ZIP 압축을 모두 푼 '레마 노트' 폴더 안에서 이 파일을 실행해 주세요."
}

# 확장자별 MIME 타입
$mime = @{
  '.html'        = 'text/html; charset=utf-8'
  '.htm'         = 'text/html; charset=utf-8'
  '.js'          = 'application/javascript; charset=utf-8'
  '.mjs'         = 'application/javascript; charset=utf-8'
  '.css'         = 'text/css; charset=utf-8'
  '.json'        = 'application/json; charset=utf-8'
  '.webmanifest' = 'application/manifest+json; charset=utf-8'
  '.svg'         = 'image/svg+xml'
  '.png'         = 'image/png'
  '.jpg'         = 'image/jpeg'
  '.jpeg'        = 'image/jpeg'
  '.gif'         = 'image/gif'
  '.webp'        = 'image/webp'
  '.ico'         = 'image/x-icon'
  '.woff'        = 'font/woff'
  '.woff2'       = 'font/woff2'
  '.ttf'         = 'font/ttf'
  '.otf'         = 'font/otf'
  '.txt'         = 'text/plain; charset=utf-8'
  '.md'          = 'text/plain; charset=utf-8'
  '.xml'         = 'application/xml; charset=utf-8'
  '.map'         = 'application/json; charset=utf-8'
}

function Get-MimeType([string]$filePath) {
  $ext = [System.IO.Path]::GetExtension($filePath).ToLowerInvariant()
  if ($mime.ContainsKey($ext)) { return $mime[$ext] }
  return 'application/octet-stream'
}

function Send-TextResponse($ctx, [int]$code, [string]$text) {
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($text)
  $res = $ctx.Response
  $res.StatusCode = $code
  $res.ContentType = 'text/plain; charset=utf-8'
  $res.AddHeader('Cache-Control', 'no-store')
  $res.AddHeader('X-Content-Type-Options', 'nosniff')
  $res.ContentLength64 = $bytes.Length
  if ($ctx.Request.HttpMethod -ne 'HEAD') {
    $res.OutputStream.Write($bytes, 0, $bytes.Length)
  }
}

function Handle-Request($ctx) {
  $req = $ctx.Request
  $res = $ctx.Response
  try {
    $method = $req.HttpMethod
    if ($method -ne 'GET' -and $method -ne 'HEAD') {
      Send-TextResponse $ctx 405 'Method Not Allowed'
      return
    }

    $rawPath = $req.Url.AbsolutePath
    $urlPath = $rawPath
    try { $urlPath = [System.Uri]::UnescapeDataString($rawPath) } catch { $urlPath = $rawPath }
    if ($urlPath.IndexOf([char]0) -ge 0) { Send-TextResponse $ctx 400 'Bad Request'; return }
    $urlPath = $urlPath.Replace('\', '/')

    # 경로 이탈(..) 차단
    foreach ($seg in $urlPath.Split('/')) {
      if ($seg -eq '..') { Send-TextResponse $ctx 403 'Forbidden'; return }
    }
    if ($urlPath.Contains(':')) { Send-TextResponse $ctx 400 'Bad Request'; return }

    # 기본 문서 index.html
    $rel = $urlPath.TrimStart('/')
    if ($rel -eq '' -or $rel.EndsWith('/')) { $rel = $rel + 'index.html' }

    $full = $null
    try {
      $candidate = [System.IO.Path]::Combine($root, $rel.Replace('/', '\'))
      $full = [System.IO.Path]::GetFullPath($candidate)
    } catch {
      Send-TextResponse $ctx 400 'Bad Request'
      return
    }

    # 루트 폴더 밖의 파일은 절대 내보내지 않는다
    if (-not $full.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
      Send-TextResponse $ctx 403 'Forbidden'
      return
    }

    # 폴더를 요청하면 폴더 안의 index.html을 찾는다
    if ([System.IO.Directory]::Exists($full)) {
      $full = [System.IO.Path]::Combine($full, 'index.html')
      if (-not $full.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
        Send-TextResponse $ctx 403 'Forbidden'
        return
      }
    }
    if (-not [System.IO.File]::Exists($full)) {
      Send-TextResponse $ctx 404 'Not Found'
      return
    }

    $bytes = [System.IO.File]::ReadAllBytes($full)
    $res.StatusCode = 200
    $res.ContentType = (Get-MimeType $full)
    $res.AddHeader('Cache-Control', 'no-store')
    $res.AddHeader('X-Content-Type-Options', 'nosniff')
    $res.ContentLength64 = $bytes.Length
    if ($method -ne 'HEAD') {
      $res.OutputStream.Write($bytes, 0, $bytes.Length)
    }
  } finally {
    try { $res.Close() } catch { }
  }
}

# 8765번부터 사용 가능한 포트를 찾아 HttpListener를 띄운다
$listener = $null
$bindHost = '127.0.0.1'
$port = 0
$startPort = 8765
$endPort = 8865

for ($p = $startPort; $p -le $endPort; $p++) {
  $tryListener = $null
  try {
    $tryListener = New-Object System.Net.HttpListener
    $tryListener.Prefixes.Add("http://127.0.0.1:$p/")
    $tryListener.Start()
    $listener = $tryListener
    $bindHost = '127.0.0.1'
    $port = $p
    break
  } catch {
    $code = 0
    try {
      if ($_.Exception.InnerException -and $_.Exception.InnerException.ErrorCode) {
        $code = [int]$_.Exception.InnerException.ErrorCode
      } elseif ($_.Exception.ErrorCode) {
        $code = [int]$_.Exception.ErrorCode
      }
    } catch { }
    if ($tryListener) { try { $tryListener.Close() } catch { } }
    if ($code -eq 5) {
      # 127.0.0.1 접두사가 권한 문제로 막히는 환경에서는 Windows 10/11에서
      # 관리자 권한 없이도 허용되는 localhost 접두사로 같은 포트를 다시 시도한다.
      $tryLocal = $null
      try {
        $tryLocal = New-Object System.Net.HttpListener
        $tryLocal.Prefixes.Add("http://localhost:$p/")
        $tryLocal.Start()
        $listener = $tryLocal
        $bindHost = 'localhost'
        $port = $p
        break
      } catch {
        if ($tryLocal) { try { $tryLocal.Close() } catch { } }
      }
    }
  }
}

if (-not $listener) {
  Stop-WithPause "  [오류] 로컬 서버를 시작하지 못했습니다. (포트 ${startPort}~${endPort} 사용 불가)`n  다른 프로그램이 포트를 사용 중이거나 보안 프로그램이 실행을 막았을 수 있습니다.`n  잠시 후 다시 실행하거나, 관리자 권한으로 실행해 보세요."
}

$url = "http://${bindHost}:${port}/"

Write-Host ''
Write-Host '  ============================================================'
Write-Host '   레마 노트 로컬 서버가 시작되었습니다.'
Write-Host '   주소: ' -NoNewline
Write-Host $url
Write-Host '  ============================================================'
Write-Host '  레마 노트를 사용하는 동안 이 창을 열어 두세요. 종료하려면 창을 닫거나 Ctrl+C를 누르세요.'
Write-Host '  (브라우저가 자동으로 열리지 않으면 위 주소를 직접 열어 주세요.)'
Write-Host ''

# 기본 브라우저로 열기 (cmd의 start "" "URL"과 같은 역할)
try { Start-Process $url } catch { }

try {
  while ($listener.IsListening) {
    $ctx = $null
    try { $ctx = $listener.GetContext() } catch { break }
    if ($null -eq $ctx) { continue }
    try {
      Handle-Request $ctx
    } catch {
      try { $ctx.Response.Abort() } catch { }
    }
  }
} finally {
  try { $listener.Stop() } catch { }
  try { $listener.Close() } catch { }
  Write-Host ''
  Write-Host '  레마 노트 로컬 서버를 종료했습니다.'
}

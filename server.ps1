# Zapasowy serwer Magazynku (gdy na komputerze nie ma Node.js).
param(
  [int]$Port = 3456,
  [switch]$NoOpen
)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$DataDir = Join-Path $RootDir "dane"
$BackupDir = Join-Path $DataDir "kopie"
$DataFile = Join-Path $DataDir "magazynek.json"
$MaxBodyBytes = 25 * 1024 * 1024
$Utf8 = New-Object System.Text.UTF8Encoding($false)

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

# Tylko te pliki sa udostepniane przegladarce.
$StaticFiles = @{
  "/"               = @("index.html", "text/html; charset=utf-8")
  "/index.html"     = @("index.html", "text/html; charset=utf-8")
  "/styles.css"     = @("styles.css", "text/css; charset=utf-8")
  "/app.js"         = @("app.js", "application/javascript; charset=utf-8")
  "/xlsx-export.js" = @("xlsx-export.js", "application/javascript; charset=utf-8")
}

$Listener = New-Object System.Net.HttpListener
$Prefix = "http://localhost:$Port/"
$Listener.Prefixes.Add($Prefix)

try {
  $Listener.Start()
} catch {
  Write-Host "Magazynek prawdopodobnie juz dziala na $Prefix"
  if (-not $NoOpen) { Start-Process $Prefix }
  exit 0
}

Write-Host "====================================================" -ForegroundColor Cyan
Write-Host "  MAGAZYNEK - URUCHOMIONY (PowerShell)" -ForegroundColor Green
Write-Host "  Adres w przegladarce: $Prefix"
Write-Host "  Plik danych: $DataFile"
Write-Host "  (Nie zamykaj tego okna podczas pracy)" -ForegroundColor Yellow
Write-Host "====================================================" -ForegroundColor Cyan

if (-not $NoOpen) { Start-Process $Prefix }

function Send-Text($Res, [int]$Status, [string]$Body, [string]$Type) {
  $Res.StatusCode = $Status
  $Res.ContentType = $Type
  $Bytes = $Utf8.GetBytes($Body)
  $Res.OutputStream.Write($Bytes, 0, $Bytes.Length)
  $Res.Close()
}

function Read-Body($Req) {
  if ($Req.ContentLength64 -gt $MaxBodyBytes) { return $null }
  $Reader = New-Object System.IO.StreamReader($Req.InputStream, $Utf8)
  $Body = $Reader.ReadToEnd()
  $Reader.Close()
  if ($Body.Length -gt $MaxBodyBytes) { return $null }
  return $Body
}

function Write-Atomic([string]$File, [string]$Content) {
  $Tmp = "$File.tmp"
  [System.IO.File]::WriteAllText($Tmp, $Content, $Utf8)
  Move-Item -Path $Tmp -Destination $File -Force
}

while ($Listener.IsListening) {
  $Context = $Listener.GetContext()
  $Req = $Context.Request
  $Res = $Context.Response
  $Res.Headers.Add("X-Content-Type-Options", "nosniff")
  $Res.Headers.Add("X-Frame-Options", "DENY")
  $Res.Headers.Add("Referrer-Policy", "no-referrer")
  $Res.Headers.Add("Cache-Control", "no-store")

  $PathName = $Req.Url.AbsolutePath
  $Origin = $Req.Headers["Origin"]
  $TrustedWrite = (($Origin -eq "http://localhost:$Port") -or ($Origin -eq "http://127.0.0.1:$Port")) -and
                  ($Req.ContentType -like "application/json*")

  try {
    if ($PathName -eq "/api/data" -and $Req.HttpMethod -eq "GET") {
      if (Test-Path $DataFile) {
        $Raw = [System.IO.File]::ReadAllText($DataFile, $Utf8)
        Send-Text $Res 200 "{`"exists`":true,`"data`":$Raw}" "application/json; charset=utf-8"
      } else {
        Send-Text $Res 200 '{"exists":false,"data":null}' "application/json; charset=utf-8"
      }
      continue
    }

    if (($PathName -eq "/api/data" -or $PathName -eq "/api/snapshot") -and $Req.HttpMethod -eq "POST") {
      if (-not $TrustedWrite) { Send-Text $Res 403 '{"ok":false}' "application/json"; continue }
      $Body = Read-Body $Req
      if ($null -eq $Body) { Send-Text $Res 413 '{"ok":false}' "application/json"; continue }
      $Parsed = $Body | ConvertFrom-Json

      if ($PathName -eq "/api/data") {
        if ($null -eq $Parsed.racks -or $null -eq $Parsed.products) { Send-Text $Res 400 '{"ok":false}' "application/json"; continue }
        # Zapisujemy oryginalny JSON (bez ponownej serializacji, ktora w PS 5.1 potrafi znieksztalcic dane).
        Write-Atomic $DataFile $Body
        $Today = (Get-Date).ToString("yyyy-MM-dd")
        [System.IO.File]::WriteAllText((Join-Path $BackupDir "magazynek-kopia-$Today.json"), $Body, $Utf8)
        Get-ChildItem $BackupDir -Filter "magazynek-kopia-*.json" | Sort-Object Name |
          Select-Object -SkipLast 36 | Remove-Item -Force
      } else {
        if ($null -eq $Parsed.data) { Send-Text $Res 400 '{"ok":false}' "application/json"; continue }
        $Stamp = (Get-Date).ToString("yyyy-MM-dd_HH-mm-ss")
        $DataJson = $Parsed.data | ConvertTo-Json -Depth 20
        [System.IO.File]::WriteAllText((Join-Path $BackupDir "zamkniecie-$Stamp.json"), $DataJson, $Utf8)
      }
      Send-Text $Res 200 '{"ok":true}' "application/json; charset=utf-8"
      continue
    }

    $Entry = $StaticFiles[$PathName]
    if ($null -eq $Entry -or $Req.HttpMethod -ne "GET") {
      Send-Text $Res 404 "Nie znaleziono" "text/plain; charset=utf-8"
      continue
    }
    $Res.ContentType = $Entry[1]
    $Bytes = [System.IO.File]::ReadAllBytes((Join-Path $RootDir $Entry[0]))
    $Res.OutputStream.Write($Bytes, 0, $Bytes.Length)
    $Res.Close()
  } catch {
    try { $Res.StatusCode = 500; $Res.Close() } catch {}
  }
}

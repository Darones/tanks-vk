param(
  [Parameter(Mandatory=$true)][string]$Html,
  [Parameter(Mandatory=$true)][string]$Out,
  [string]$Width = "1920",
  [string]$Height = "1080"
)

$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
if (-not (Test-Path $chrome)) { throw "Chrome not found at $chrome" }

$htmlPath = (Resolve-Path $Html).Path
$outPath = [System.IO.Path]::GetFullPath($Out)

# avoid reusing a profile with other chrome instances
$profile = Join-Path $env:TEMP ("chrome-shot-" + [guid]::NewGuid().ToString("N").Substring(0,8))
New-Item -ItemType Directory -Path $profile -Force | Out-Null

$uri = ([System.Uri]$htmlPath).AbsoluteUri

$args = @(
  "--headless=new",
  "--disable-gpu",
  "--no-sandbox",
  "--hide-scrollbars",
  "--allow-file-access-from-files",
  "--disable-lcd-text",
  "--user-data-dir=$profile",
  "--window-size=$Width,$Height",
  "--force-device-scale-factor=1",
  "--screenshot=$outPath",
  $uri
)

$p = Start-Process -FilePath $chrome -ArgumentList $args -PassThru -Wait
Write-Output ("exit=" + $p.ExitCode)

Remove-Item -Recurse -Force $profile -ErrorAction SilentlyContinue

if (Test-Path $outPath) {
  $item = Get-Item $outPath
  Add-Type -AssemblyName System.Drawing
  $img = [System.Drawing.Image]::FromFile($outPath)
  Write-Output ("file=" + $item.FullName)
  Write-Output ("size=" + $img.Width + "x" + $img.Height)
  Write-Output ("bytes=" + $item.Length + " (" + [math]::Round($item.Length/1MB,2) + " MB)")
  $img.Dispose()
} else {
  throw "Screenshot was not created: $outPath"
}

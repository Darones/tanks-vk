param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$Text,
    [string]$ConfigPath = "$env:USERPROFILE\.config\opencode\telegram_bot.json"
)

# Sends one notification to the owner through the project's Telegram bot.
# The bot token lives outside the repository (user profile), never in git.
# Usage: powershell -File tools\notify_telegram.ps1 "Готово, приди посмотри"

$ErrorActionPreference = "Stop"

if (-not (Test-Path $ConfigPath)) {
    Write-Output "TELEGRAM_NOTIFY_ERROR config not found: $ConfigPath"
    exit 1
}

$config = Get-Content $ConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json
$token = [string]$config.token
$chatId = [string]$config.chat_id
if ([string]::IsNullOrWhiteSpace($token) -or [string]::IsNullOrWhiteSpace($chatId)) {
    Write-Output "TELEGRAM_NOTIFY_ERROR token or chat_id missing"
    exit 1
}

try {
    # The body is built and encoded by hand: Windows PowerShell 5.1 mangles
    # Cyrillic in a hashtable body and reports a misleading "argument" error.
    Add-Type -AssemblyName System.Web
    $encoded = "chat_id=" + [System.Web.HttpUtility]::UrlEncode($chatId) +
        "&disable_web_page_preview=true" +
        "&text=" + [System.Web.HttpUtility]::UrlEncode($Text)
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($encoded)
    $response = Invoke-RestMethod -Method Post -Uri "https://api.telegram.org/bot$token/sendMessage" `
        -Body $bytes -ContentType "application/x-www-form-urlencoded; charset=utf-8" -TimeoutSec 20
    if ($response.ok) {
        Write-Output "TELEGRAM_NOTIFY_OK message_id=$($response.result.message_id)"
        exit 0
    }
    Write-Output "TELEGRAM_NOTIFY_ERROR $($response.description)"
    exit 1
} catch {
    Write-Output "TELEGRAM_NOTIFY_ERROR $($_.Exception.Message)"
    exit 1
}

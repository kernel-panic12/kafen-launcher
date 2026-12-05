$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root
$Api = "https://api.papermc.io/v2/projects/paper"
Write-Host "KAFEN NETWORK - Paper server setup" -ForegroundColor Magenta
try {
  $Project = Invoke-RestMethod -Uri $Api
  $Version = $Project.versions[-1]
  $VersionInfo = Invoke-RestMethod -Uri "$Api/versions/$Version"
  $Build = $VersionInfo.builds[-1]
  $BuildInfo = Invoke-RestMethod -Uri "$Api/versions/$Version/builds/$Build"
  $Name = $BuildInfo.downloads.application.name
  $Url = "$Api/versions/$Version/builds/$Build/downloads/$Name"
  Write-Host "Downloading Paper $Version build $Build..."
  Invoke-WebRequest -Uri $Url -OutFile (Join-Path $Root "paper.jar")
  Set-Content -Path (Join-Path $Root "paper-version.txt") -Value "$Version build $Build"
  if (!(Test-Path (Join-Path $Root "eula.txt"))) {
    Set-Content -Path (Join-Path $Root "eula.txt") -Value "eula=false"
  }
  if (!(Test-Path (Join-Path $Root "server.properties"))) {
    @(
      "motd=KAFEN NETWORK - Local Test"
      "server-port=25565"
      "online-mode=true"
      "max-players=10"
      "view-distance=6"
      "simulation-distance=4"
      "spawn-protection=0"
      "enable-command-block=false"
      "white-list=true"
      "enforce-whitelist=true"
    ) | Set-Content -Path (Join-Path $Root "server.properties")
  }
  New-Item -ItemType Directory -Force -Path (Join-Path $Root "plugins") | Out-Null
  Write-Host "Paper downloaded. Build the plugin and copy its JAR into server/plugins/." -ForegroundColor Green
  Write-Host "Read eula.txt and accept it manually before starting." -ForegroundColor Green
  Write-Host "Paper version: $Version build $Build"
} catch {
  Write-Host "Setup failed: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}

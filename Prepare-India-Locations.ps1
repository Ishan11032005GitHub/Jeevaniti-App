param([string]$ZipPath = '')
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$work = Join-Path ([System.IO.Path]::GetTempPath()) ('jeevaniti-geonames-' + [Guid]::NewGuid().ToString('N'))
try {
  New-Item -ItemType Directory -Path $work | Out-Null
  if (!$ZipPath) {
    $ZipPath = Join-Path $work 'IN.zip'
    Write-Host 'Downloading official GeoNames India location dataset...'
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -UseBasicParsing -Uri 'https://download.geonames.org/export/dump/IN.zip' -OutFile $ZipPath -TimeoutSec 300
  }
  Write-Host 'Extracting India location data...'
  Expand-Archive -LiteralPath $ZipPath -DestinationPath $work -Force
  $data = Join-Path $work 'IN.txt'
  if (!(Test-Path -LiteralPath $data)) { throw 'IN.txt missing from archive. Use official IN.zip.' }
  & node (Join-Path $root 'Jeevaniti\prepare-places.cjs') $data
  if ($LASTEXITCODE -ne 0) { throw 'India location data preparation failed.' }
  Write-Host 'INDIA LOCATIONS READY'
} catch {
  Write-Host $_.Exception.Message
  Write-Host 'Download IN.zip from https://download.geonames.org/export/dump/IN.zip and run Prepare-India-Locations.cmd with its full path.'
  exit 1
} finally {
  Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
}

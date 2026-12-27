# Installs VaultKey for the current user, starts it like a person would, closes it and uninstalls it again.
# Meant for a clean test machine: it stops if VaultKey is already there.
$ErrorActionPreference = 'Stop'
$dist = Join-Path $PSScriptRoot '../desktop/dist' | Resolve-Path
$data = Join-Path $env:APPDATA 'VaultKey'
$folder = Join-Path $env:LOCALAPPDATA 'Programs/VaultKey-check'
if (Test-Path $data) { throw "VaultKey already has data in $data. Run this on a clean machine." }

function Wait-For($what, [scriptblock]$check, $seconds = 60) {
  for ($i = 0; $i -lt $seconds * 4; $i++) { $r = & $check; if ($r) { return $r }; Start-Sleep -Milliseconds 250 }
  throw "Timed out: $what"
}

function Use-Program($path, $name) {
  Start-Process $path
  $shown = Wait-For "$name shows its window" { Get-Process VaultKey -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -eq 'VaultKey' } | Select-Object -First 1 }
  Start-Sleep 3
  if ($shown.HasExited) { throw "$name closed by itself" }
  # The program itself may hold no connection and listen on nothing.
  $ids = (Get-Process VaultKey).Id
  $net = Get-NetTCPConnection -ErrorAction SilentlyContinue | Where-Object { $ids -contains $_.OwningProcess }
  if ($net) { $net | Format-Table | Out-String | Write-Host; throw "$name uses the network" }
  $null = $shown.CloseMainWindow()
  $null = Wait-For "$name ends after its window is closed" { -not (Get-Process VaultKey -ErrorAction SilentlyContinue) }
  Write-Host "$name starts, stays off the network and closes."
}

$setup = Get-ChildItem "$dist/VaultKey-Setup-*.exe" | Select-Object -First 1
$portable = Get-ChildItem "$dist/VaultKey-*-portable.exe" | Select-Object -First 1

Start-Process $setup -ArgumentList '/S', "/D=$($folder -replace '/', '\')" -Wait
foreach ($file in 'VaultKey.exe', 'resources/licenses.txt', 'LICENSE.electron.txt', 'LICENSES.chromium.html') {
  if (-not (Test-Path (Join-Path $folder $file))) { throw "The installer did not put $file in place" }
}
Use-Program (Join-Path $folder 'VaultKey.exe') 'The installed program'

# Another program must not be able to look inside through the debugging switch.
$spy = Start-Process (Join-Path $folder 'VaultKey.exe') -ArgumentList '--remote-debugging-port=9222' -PassThru
if (-not $spy.WaitForExit(20000)) { throw 'The program starts with a debugging port open' }

Start-Process (Join-Path $folder 'Uninstall VaultKey.exe') -ArgumentList '/S' -Wait
$null = Wait-For 'the uninstaller removes the program' { -not (Test-Path (Join-Path $folder 'VaultKey.exe')) }
if (-not (Test-Path $data)) { throw 'Uninstalling removed the vault folder. It must stay.' }
Write-Host 'Uninstalling removes the program and keeps the vault folder.'

Use-Program $portable 'The program without installation'

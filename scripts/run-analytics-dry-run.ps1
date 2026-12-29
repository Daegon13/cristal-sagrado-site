param(
  [string]$ApiBase = "https://umami-navy-iota.vercel.app/api",
  [string]$WebsiteId = "1947cb75-1c90-4694-9dce-56d8ca7c094d"
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$node = (Get-Command node -ErrorAction Stop).Source
$oldLocation = Get-Location
$secretName = "UMAMI_API_KEY"
$secureKey = Read-Host "Ingresa la clave API de Umami (entrada privada)" -AsSecureString
$bstr = [IntPtr]::Zero
$plainKey = $null
$envNames = @("UMAMI_API_BASE", "PUBLIC_UMAMI_WEBSITE_ID", $secretName, "DRY_RUN", "FIRESTORE_EMULATOR_HOST", "FIREBASE_AUTH_EMULATOR_HOST")
$oldEnv = @{}
foreach ($name in $envNames) { $oldEnv[$name] = [Environment]::GetEnvironmentVariable($name, "Process") }

try {
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureKey)
  $plainKey = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)

  [Environment]::SetEnvironmentVariable("UMAMI_API_BASE", $ApiBase, "Process")
  [Environment]::SetEnvironmentVariable("PUBLIC_UMAMI_WEBSITE_ID", $WebsiteId, "Process")
  [Environment]::SetEnvironmentVariable($secretName, $plainKey, "Process")
  [Environment]::SetEnvironmentVariable("DRY_RUN", "true", "Process")
  [Environment]::SetEnvironmentVariable("FIRESTORE_EMULATOR_HOST", $null, "Process")
  [Environment]::SetEnvironmentVariable("FIREBASE_AUTH_EMULATOR_HOST", $null, "Process")

  Set-Location $repoRoot
  Write-Host "Ejecutando Admin 4.0 en modo seco. No se inicia Firebase ni se escriben snapshots."
  $output = & $node "scripts/analytics-snapshot.mjs" --private-diagnostics 2>&1
  $exitCode = $LASTEXITCODE
  $output | ForEach-Object { Write-Host $_ }
  if ($exitCode -ne 0) { throw "La ejecución seca terminó con código $exitCode." }

  Write-Host ""
  Write-Host "Contraste privado (usa el mismo rango horario que el panel Umami)."
  foreach ($label in @("Visitantes de hoy", "Sesiones de hoy", "Páginas vistas de hoy", "Clics wa_outbound de hoy", "Visitantes últimos 7 días", "Sesiones últimos 7 días", "Páginas vistas últimos 7 días", "Clics wa_outbound últimos 7 días", "Visitantes últimos 30 días", "Sesiones últimos 30 días", "Páginas vistas últimos 30 días", "Clics wa_outbound últimos 30 días")) {
    $value = Read-Host "$label — valor del panel (Enter para omitir)"
    if ($value) { Write-Host "$label — sincronizador: revisar la salida de arriba; panel: $value" }
  }
  Write-Host "La comparación queda solo en esta consola y no se guarda ni se envía."
}
finally {
  Set-Location $oldLocation
  foreach ($name in $envNames) { [Environment]::SetEnvironmentVariable($name, $oldEnv[$name], "Process") }
  if ($plainKey) { $plainKey = $null }
  if ($bstr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
  if ($secureKey) { $secureKey.Dispose() }
}

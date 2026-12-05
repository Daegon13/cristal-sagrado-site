$ErrorActionPreference = 'Stop'
if (-not $env:FIRESTORE_EMULATOR_HOST) { throw 'Se requiere FIRESTORE_EMULATOR_HOST' }
if ($env:FIRESTORE_EMULATOR_HOST -notmatch '^(localhost|127\.0\.0\.1):\d+$') { throw 'Emulador fuera de loopback' }
if ([version]((node --version).TrimStart('v')) -lt [version]'22.19.0') { throw 'Se requiere Node >=22.19.0 en PATH' }
$env:CATALOG_CMS_ENABLED = '1'
$env:GCLOUD_PROJECT = 'demo-cristal-catalog'
$snapshot = Join-Path (Get-Location) 'src\data\generated\services.public.json'
$backup = Join-Path (Get-Location) '.local\catalog-migration\snapshot-before-qa.json'
New-Item -ItemType Directory -Force -Path (Split-Path $backup) | Out-Null
Copy-Item -LiteralPath $snapshot -Destination $backup
try {
  node scripts/migrate-catalog.mjs --apply
  if ($LASTEXITCODE -ne 0) { throw 'Falló la migración' }
  node scripts/migrate-catalog.mjs --apply
  if ($LASTEXITCODE -ne 0) { throw 'Falló la idempotencia' }
  npm run build
  if ($LASTEXITCODE -ne 0) { throw 'Falló el build CMS' }
  npm run test:build
  if ($LASTEXITCODE -ne 0) { throw 'Falló la paridad HTML' }
  node scripts/qa-cms-publication.mjs prepare
  if ($LASTEXITCODE -ne 0) { throw 'Falló la publicación de prueba' }
  npm run build
  if ($LASTEXITCODE -ne 0) { throw 'Falló el build tras publicar' }
  npm run test:build
  if ($LASTEXITCODE -ne 0) { throw 'Falló QA del build publicado' }
  node scripts/qa-cms-publication.mjs verify
  if ($LASTEXITCODE -ne 0) { throw 'Falló paridad de superficies públicas' }
} finally {
  Copy-Item -LiteralPath $backup -Destination $snapshot
}

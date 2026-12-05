$null = [Console]::In.ReadToEnd()
$changedFiles = git status --porcelain | ForEach-Object {
  if ($_.Length -gt 3) { $_.Substring(3).Trim('"') }
}

$failed = $false
if ($changedFiles -match '^frontend/(src|tests)/') {
  npm.cmd run lint --prefix frontend
  if ($LASTEXITCODE -ne 0) { $failed = $true }
}
if ($changedFiles -match '^backend/(src|tests|prisma)/') {
  npm.cmd run lint --prefix backend
  if ($LASTEXITCODE -ne 0) { $failed = $true }
}
if ($failed) {
  [Console]::Error.WriteLine('Lint je po spremembi izvorne kode padel. Odpravi napake pred nadaljevanjem.')
  exit 2
}

$eventJson = [Console]::In.ReadToEnd()
$blockedPatterns = @(
  '(?i)(^|[\\/])\.env(?!\.example)(\b|[\\/])',
  '(?i)git\s+push\s+.*(--force|-f)(\s|$)',
  '(?i)git\s+reset\s+--hard',
  '(?i)(rm\s+-rf|Remove-Item\s+.*-Recurse\s+.*-Force)'
)

foreach ($pattern in $blockedPatterns) {
  if ($eventJson -match $pattern) {
    @{
      hookSpecificOutput = @{
        hookEventName = 'PreToolUse'
        permissionDecision = 'deny'
        permissionDecisionReason = 'Ukaz je blokiran z varnostnimi pravili repozitorija. Uporabi varno možnost ali prosi uporabnika za potrditev.'
      }
    } | ConvertTo-Json -Depth 4 -Compress
    exit 0
  }
}

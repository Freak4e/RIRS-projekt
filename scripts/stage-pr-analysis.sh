#!/usr/bin/env bash
set -euo pipefail

base_sha=${1:?expected base SHA}
destination=${2:?expected destination directory}
mkdir -p "$destination"

# Use NUL-delimited paths and keep the original paths in the reports.
git diff --name-only --diff-filter=ACMRT -z "$base_sha" HEAD |
  while IFS= read -r -d '' file; do
    case "/$file/" in
      */node_modules/*|*/generated/*|*/dist/*|*/build/*|*/coverage/*|*/playwright-report/*|*/test-results/*) continue ;;
    esac
    case "$file" in
      *.ts|*.tsx|*.mts|*.cts|*.js|*.jsx|*.mjs|*.cjs)
        if [[ -L "$file" ]]; then
          printf 'Analysis input must be a regular file: %q\n' "$file" >&2
          exit 1
        fi
        cp --parents -- "$file" "$destination/"
        ;;
    esac
  done

for file in .mega-linter.yml .jscpd.json eslint.config.mjs \
  frontend/package-lock.json backend/package-lock.json e2e/package-lock.json mcp-server/package-lock.json; do
  if [[ -L "$file" ]]; then
    printf 'Analysis input must be a regular file: %q\n' "$file" >&2
    exit 1
  fi
  cp --parents -- "$file" "$destination/"
done

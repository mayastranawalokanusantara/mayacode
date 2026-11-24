#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
OUTPUT="${ROOT_DIR}/docs/listing/listing.txt"

cd "${ROOT_DIR}"
mkdir -p "$(dirname "${OUTPUT}")"

TEMP_FILE="$(mktemp "${OUTPUT}.XXXXXX")"
trap 'rm -f "${TEMP_FILE}"' EXIT

ALL_FILES=()
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  while IFS= read -r -d '' file; do
    ALL_FILES+=("${file}")
  done < <(git ls-files -z --cached --others --exclude-standard)
else
  while IFS= read -r -d '' file; do
    ALL_FILES+=("${file#./}")
  done < <(find . -type f -not -path './.git/*' -not -path './node_modules/*' -not -path './dist/*' -not -path './out/*' -print0)
fi

declare -A SELECTED=()
FILES=()

add_file() {
  local file="$1"
  [[ -n "${SELECTED[${file}]:-}" ]] && return 0
  [[ -f "${file}" ]] || return 0
  SELECTED["${file}"]=1
  FILES+=("${file}")
}

add_exact() {
  local file
  for file in "${ALL_FILES[@]}"; do
    if [[ "${file}" == "$1" ]]; then
      add_file "${file}"
    fi
  done
  return 0
}

add_pattern() {
  local pattern="$1"
  local file
  for file in "${ALL_FILES[@]}"; do
    [[ "${file}" == docs/listing/* ]] && continue
    if [[ "${file}" =~ ${pattern} ]]; then
      add_file "${file}"
    fi
  done
}

add_exact README.md
add_exact AGENTS.md
add_exact package.json
add_exact electron-builder.yml
add_exact electron.vite.config.ts
add_exact playwright.config.ts
add_exact vitest.config.ts
add_exact tsconfig.json
add_exact tsconfig.node.json
add_exact tsconfig.web.json
add_exact build/icon.svg
add_exact docs/changelog.md

add_pattern '^docs/prds/[^/]+\.md$'
add_pattern '^scripts/sh/[^/]+\.sh$'
add_pattern '^src/main/.*\.ts$'
add_pattern '^src/preload/.*\.ts$'
add_pattern '^src/shared/.*\.ts$'
add_pattern '^src/renderer/.*\.(ts|tsx|html|css)$'
add_pattern '^tests/.*\.ts$'

if [[ "${#FILES[@]}" -eq 0 ]]; then
  printf '[x] No files were selected for the listing\n' >&2
  exit 1
fi

BRANCH="unknown"
COMMIT="unknown"
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  BRANCH="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo unknown)"
  COMMIT="$(git rev-parse --short HEAD 2>/dev/null || echo unknown)"
fi

VERSION="unknown"
if command -v node >/dev/null 2>&1; then
  VERSION="$(node -p "require('./package.json').version" 2>/dev/null || echo unknown)"
fi

GENERATED_AT="$(date -u '+%Y-%m-%dT%H:%M:%SZ')"
TOTAL_BYTES=0
for file in "${FILES[@]}"; do
  size="$(wc -c < "${file}" | tr -d ' ')"
  TOTAL_BYTES=$((TOTAL_BYTES + size))
done

{
  printf '%s\n' '# Generated source code listing for repository inspection.'
  printf '%s\n' '================================================================================'
  printf '%s\n' 'MAYACODE SOURCE LISTING'
  printf 'Generated at: %s\n' "${GENERATED_AT}"
  printf 'Repository: mayastranawalokanusantara/mayacode\n'
  printf 'Branch: %s\n' "${BRANCH}"
  printf 'Commit: %s\n' "${COMMIT}"
  printf 'Version: %s\n' "${VERSION}"
  printf 'Files: %s\n' "${#FILES[@]}"
  printf 'Total bytes: %s\n' "${TOTAL_BYTES}"
  printf 'Regenerate: bash scripts/sh/generate-listing.sh\n'
  printf '%s\n\n' '================================================================================'
  printf '%s\n' 'This file is generated automatically during every build. It contains the'
  printf '%s\n' 'primary application source, build and packaging scripts, configuration,'
  printf '%s\n' 'tests, product requirement documents, and the project README.'
  printf '%s\n' 'Do not edit by hand.'
  printf '%s\n\n' '================================================================================'
  printf '%s\n' 'TABLE OF CONTENTS'
  index=1
  for file in "${FILES[@]}"; do
    printf '%03d. %s\n' "${index}" "${file}"
    index=$((index + 1))
  done
  printf '%s\n\n' '================================================================================'

  for file in "${FILES[@]}"; do
    printf '%s\n' '================================================================================'
    printf 'FILE: %s\n' "${file}"
    printf '%s\n' '--------------------------------------------------------------------------------'
    cat "${file}"
    if [[ -n "$(tail -c 1 "${file}" 2>/dev/null || true)" ]]; then
      printf '\n'
    fi
    printf '\n'
  done
} > "${TEMP_FILE}"

mv "${TEMP_FILE}" "${OUTPUT}"
trap - EXIT

SIZE="$(du -h "${OUTPUT}" | cut -f1)"
printf '[OK] Listing: docs/listing/listing.txt (%s files, %s)\n' "${#FILES[@]}" "${SIZE}"

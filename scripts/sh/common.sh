#!/usr/bin/env bash

set -euo pipefail

BANNER_WIDTH=64

log() { printf '[*] %s\n' "$1"; }
ok() { printf '[OK] %s\n' "$1"; }
warn() { printf '[!] %s\n' "$1"; }
die() { printf '[x] %s\n' "$1" >&2; exit 1; }

banner() {
  local title="$1"
  local line
  line="$(printf '%*s' "${BANNER_WIDTH}" '' | tr ' ' '=')"
  printf '\n%s\n%s\n%s\n\n' "${line}" "  ${title}" "${line}"
}

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || die "Required command not found: $1"
}

repo_root() {
  local script_dir
  script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
  printf '%s\n' "${script_dir}"
}

assert_not_root() {
  if [[ "${EUID}" -eq 0 ]]; then
    die "Run this script as a normal user. It elevates only for package installation."
  fi
}

node_major() {
  node -p 'process.versions.node.split(".")[0]'
}

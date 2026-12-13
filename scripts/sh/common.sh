#!/usr/bin/env bash

set -euo pipefail

UI_BAR_WIDTH=22
UI_LABEL_WIDTH=34
UI_HEADER_PRINTED=0

if [[ -z "${MAYACODE_UI_LOG:-}" ]]; then
  MAYACODE_UI_LOG="${TMPDIR:-/tmp}/mayacode-install-$(date +%Y%m%d-%H%M%S).log"
  export MAYACODE_UI_LOG
fi

if [[ -t 1 ]]; then
  UI_TTY=1
else
  UI_TTY=0
fi

ui_init() {
  mkdir -p "$(dirname "${MAYACODE_UI_LOG}")" 2>/dev/null || true
  if [[ ! -f "${MAYACODE_UI_LOG}" ]]; then
    : > "${MAYACODE_UI_LOG}" 2>/dev/null || MAYACODE_UI_LOG="${TMPDIR:-/tmp}/mayacode-install.log"
  fi
  export MAYACODE_UI_LOG
}

ui_header() {
  if [[ "${UI_HEADER_PRINTED}" -eq 1 ]]; then
    return 0
  fi
  printf 'Mayacode\n'
  printf 'local-first AI coding harness\n\n'
  UI_HEADER_PRINTED=1
}

ui_section() {
  printf '  %s\n' "$1"
}

log() { printf '  %s\n' "$1"; }
ok() { printf '  ok   %s\n' "$1"; }
warn() { printf '  warn %s\n' "$1"; }
die() {
  printf '  fail %s\n' "$1" >&2
  if [[ -n "${MAYACODE_UI_LOG:-}" ]]; then
    printf '       log  %s\n' "${MAYACODE_UI_LOG}" >&2
  fi
  exit 1
}

ui_note() {
  printf '         %-8s %s\n' "$1" "$2"
}

ui_finish() {
  printf '\n  done   %s\n' "$1"
}

ui_bar() {
  local pct="$1"
  local filled=$((pct * UI_BAR_WIDTH / 100))
  local empty=$((UI_BAR_WIDTH - filled))
  local full blank
  printf -v full '%*s' "${filled}" ''
  printf -v blank '%*s' "${empty}" ''
  full="${full// /#}"
  blank="${blank// /-}"
  printf '%s%s' "${full}" "${blank}"
}

ui_duration() {
  local started="$1"
  local ended="$2"
  local ms=$((ended - started))
  if [[ "${ms}" -lt 0 ]]; then
    ms=0
  fi
  printf '%d.%ds' "$((ms / 1000))" "$(((ms % 1000) / 100))"
}

run_step() {
  local label="$1"
  shift
  local started ended status pid pct=8
  started="$(date +%s%3N)"

  if [[ "${MAYACODE_VERBOSE:-0}" -eq 1 ]]; then
    printf '  ..   %s\n' "${label}"
    set +e
    "$@"
    status=$?
    set -e
  elif [[ "${UI_TTY}" -eq 1 ]]; then
    "$@" >>"${MAYACODE_UI_LOG}" 2>&1 &
    pid=$!
    while kill -0 "${pid}" 2>/dev/null; do
      printf '\r\033[K  ..   %-*.*s [%s] %3d%%' "${UI_LABEL_WIDTH}" "${UI_LABEL_WIDTH}" "${label}" "$(ui_bar "${pct}")" "${pct}"
      sleep 0.12
      pct=$((pct + 3))
      if [[ "${pct}" -gt 92 ]]; then
        pct=92
      fi
    done
    set +e
    wait "${pid}"
    status=$?
    set -e
    printf '\r\033[K'
  else
    printf '  ..   %s\n' "${label}"
    set +e
    "$@" >>"${MAYACODE_UI_LOG}" 2>&1
    status=$?
    set -e
  fi

  ended="$(date +%s%3N)"
  if [[ "${status}" -eq 0 ]]; then
    printf '  ok   %-*.*s %s\n' "${UI_LABEL_WIDTH}" "${UI_LABEL_WIDTH}" "${label}" "$(ui_duration "${started}" "${ended}")"
    return 0
  fi

  printf '  fail %-*.*s\n' "${UI_LABEL_WIDTH}" "${UI_LABEL_WIDTH}" "${label}" >&2
  printf '       log  %s\n' "${MAYACODE_UI_LOG}" >&2
  tail -n 24 "${MAYACODE_UI_LOG}" >&2 || true
  exit 1
}

banner() {
  ui_header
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

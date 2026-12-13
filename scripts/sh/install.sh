#!/usr/bin/env bash
set -euo pipefail

SCRIPT_PATH="${BASH_SOURCE[0]:-}"
SCRIPT_DIR=""
ROOT_DIR=""
if [[ -n "${SCRIPT_PATH}" && -f "${SCRIPT_PATH}" ]]; then
  SCRIPT_DIR="$(cd "$(dirname "${SCRIPT_PATH}")" && pwd)"
  ROOT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
fi

SOURCE_TEMP=""
CLEANUP_TEMP=0
HEADER_PRINTED=0
cleanup() {
  if [[ "${CLEANUP_TEMP}" -eq 1 && -n "${SOURCE_TEMP}" && -d "${SOURCE_TEMP}" ]]; then
    rm -rf "${SOURCE_TEMP}"
  fi
}
trap cleanup EXIT

REPO_URL="https://github.com/mayastranawalokanusantara/mayacode.git"
REPO_SLUG="mayastranawalokanusantara/mayacode"
REF="${MAYACODE_VERSION:-main}"

SKIP_BUILD="${MAYACODE_SKIP_BUILD:-0}"
FORCE=0
LAUNCH=0
SKIP_AGENTICWAY=0
AGENTICWAY_DIR=""
DEB_PATH=""

usage() {
  cat <<'HELP'
Mayacode installer

Usage:
  bash scripts/sh/install.sh [options]

Options:
  --deb <path>            Install a specific .deb file
  --skip-build            Do not build when no package is present
  --no-agenticway         Skip the Mayaagenticway bootstrap
  --agenticway-dir <dir>  Install Mayaagenticway from a local checkout
  --force                 Reinstall even when the same version is present
  --launch                Launch Mayacode after installation
  --help                  Show this message

Environment:
  MAYACODE_VERSION        Git ref to build in piped mode, defaults to main
  MAYACODE_DEB_URL        Download a .deb directly instead of building
  MAYACODE_SUDO_PASSWORD  Non interactive sudo password, never stored on disk
  MAYACODE_AGENTICWAY_SOURCE  Local Mayaagenticway checkout
  MAYACODE_VERBOSE        Set to 1 to show command output live
HELP
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --deb)
      DEB_PATH="${2:-}"
      shift 2
      ;;
    --skip-build) SKIP_BUILD=1; shift ;;
    --no-agenticway) SKIP_AGENTICWAY=1; shift ;;
    --agenticway-dir)
      AGENTICWAY_DIR="${2:-}"
      shift 2
      ;;
    --force) FORCE=1; shift ;;
    --launch) LAUNCH=1; shift ;;
    --help | -h)
      usage
      exit 0
      ;;
    *)
      printf '  fail Unknown argument: %s\n' "$1" >&2
      exit 1
      ;;
  esac
done

if [[ -z "${MAYACODE_UI_LOG:-}" ]]; then
  MAYACODE_UI_LOG="${TMPDIR:-/tmp}/mayacode-install-$(date +%Y%m%d-%H%M%S).log"
  export MAYACODE_UI_LOG
fi

bootstrap_header() {
  if [[ "${HEADER_PRINTED}" -eq 1 ]]; then
    return 0
  fi
  printf 'Mayacode\n'
  printf 'local-first AI coding harness\n\n'
  HEADER_PRINTED=1
}

bootstrap_bar() {
  local pct="$1"
  local width=22 filled empty full blank
  filled=$((pct * width / 100))
  empty=$((width - filled))
  printf -v full '%*s' "${filled}" ''
  printf -v blank '%*s' "${empty}" ''
  full="${full// /#}"
  blank="${blank// /-}"
  printf '%s%s' "${full}" "${blank}"
}

bootstrap_step() {
  local label="$1"
  shift
  local started ended status pid pct=8
  started="$(date +%s%3N)"
  if [[ -t 1 ]]; then
    "$@" >"${MAYACODE_UI_LOG}" 2>&1 &
    pid=$!
    while kill -0 "${pid}" 2>/dev/null; do
      printf '\r\033[K  ..   %-34.34s [%s] %3d%%' "${label}" "$(bootstrap_bar "${pct}")" "${pct}"
      sleep 0.12
      pct=$((pct + 3))
      [[ "${pct}" -gt 92 ]] && pct=92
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
  local elapsed=$((ended - started))
  if [[ "${elapsed}" -lt 0 ]]; then
    elapsed=0
  fi
  if [[ "${status}" -eq 0 ]]; then
    printf '  ok   %-34.34s %d.%ds\n' "${label}" "$((elapsed / 1000))" "$(((elapsed % 1000) / 100))"
  else
    printf '  fail %-34.34s\n' "${label}" >&2
    printf '       log  %s\n' "${MAYACODE_UI_LOG}" >&2
    tail -n 24 "${MAYACODE_UI_LOG}" >&2 || true
    exit 1
  fi
}

prepare_source() {
  if [[ -n "${ROOT_DIR}" && -f "${ROOT_DIR}/package.json" && -f "${ROOT_DIR}/scripts/sh/build.sh" ]]; then
    return 0
  fi
  command -v git >/dev/null 2>&1 || {
    printf '  fail git is required for a terminal install\n' >&2
    exit 1
  }
  if [[ -n "${MAYACODE_INSTALL_DIR:-}" ]]; then
    SOURCE_TEMP="${MAYACODE_INSTALL_DIR}"
    mkdir -p "${SOURCE_TEMP}"
    CLEANUP_TEMP=0
  else
    SOURCE_TEMP="$(mktemp -d "${TMPDIR:-/tmp}/mayacode-install.XXXXXX")"
    CLEANUP_TEMP=1
  fi
  bootstrap_header
  bootstrap_step "Fetch source" git clone --quiet --depth 1 --branch "${REF}" "${REPO_URL}" "${SOURCE_TEMP}/mayacode"
  ROOT_DIR="${SOURCE_TEMP}/mayacode"
}

prepare_source
# shellcheck source=scripts/sh/common.sh
source "${ROOT_DIR}/scripts/sh/common.sh"
# shellcheck source=scripts/sh/sudo.sh
source "${ROOT_DIR}/scripts/sh/sudo.sh"

ui_init
if [[ "${HEADER_PRINTED}" -eq 1 ]]; then
  UI_HEADER_PRINTED=1
fi
if [[ "${UI_HEADER_PRINTED}" -eq 0 ]]; then
  ui_header
fi

assert_not_root
command -v dpkg >/dev/null 2>&1 || die "This installer targets Debian based Linux"
require_cmd apt-get
init_sudo

CURRENT_VERSION=""
if dpkg -s mayacode >/dev/null 2>&1; then
  CURRENT_VERSION="$(dpkg-query -W -f='${Version}' mayacode 2>/dev/null || true)"
fi

if [[ -z "${DEB_PATH}" ]]; then
  DEB_PATH="$(find "${ROOT_DIR}/dist" -maxdepth 1 -name 'mayacode_*_amd64.deb' -type f 2>/dev/null | head -n 1 || true)"
fi

if [[ -z "${DEB_PATH}" && -n "${MAYACODE_DEB_URL:-}" ]]; then
  require_cmd curl
  mkdir -p "${ROOT_DIR}/dist"
  DEB_PATH="${ROOT_DIR}/dist/mayacode-download.deb"
  download_package() {
    curl -fsSL "${MAYACODE_DEB_URL}" -o "${DEB_PATH}"
  }
  run_step "Download package" download_package
fi

if [[ -z "${DEB_PATH}" ]]; then
  if [[ "${SKIP_BUILD}" -eq 1 ]]; then
    die "No .deb available and --skip-build was passed"
  fi
  run_step "Build application" bash "${ROOT_DIR}/scripts/sh/build.sh" --minimal
  DEB_PATH="$(find "${ROOT_DIR}/dist" -maxdepth 1 -name 'mayacode_*_amd64.deb' -type f | head -n 1)"
fi

[[ -f "${DEB_PATH}" ]] || die "Package file not found: ${DEB_PATH}"
DEB_ABS="$(cd "$(dirname "${DEB_PATH}")" && pwd)/$(basename "${DEB_PATH}")"

stop_running_app() {
  if pgrep -f '^/opt/Mayacode/mayacode( |$)' >/dev/null 2>&1; then
    pkill -f '^/opt/Mayacode/mayacode( |$)' || true
    sleep 1
  fi
}

remove_previous_package() {
  if dpkg -s mayacode >/dev/null 2>&1; then
    run_sudo apt-get remove -y mayacode
  fi
}

install_package() {
  run_sudo apt-get install -y "${DEB_ABS}"
}

log "Requesting administrator access"
run_sudo -v || die "Administrator authentication failed"

run_step "Stop running app" stop_running_app
if [[ "${FORCE}" -eq 1 ]]; then
  run_step "Remove previous package" remove_previous_package
elif [[ -n "${CURRENT_VERSION}" ]]; then
  run_step "Remove previous package" remove_previous_package
fi
run_step "Install package" install_package

[[ -x /opt/Mayacode/mayacode ]] || die "Installation verification failed: /opt/Mayacode/mayacode is missing"

if [[ "${SKIP_AGENTICWAY}" -eq 0 ]]; then
  BOOTSTRAP_ARGS=(--minimal)
  if [[ -n "${AGENTICWAY_DIR}" ]]; then
    BOOTSTRAP_ARGS+=(--dir "${AGENTICWAY_DIR}")
  fi
  bash "${ROOT_DIR}/scripts/sh/agenticway.sh" "${BOOTSTRAP_ARGS[@]}"
else
  warn "Skipping Mayaagenticway bootstrap"
fi

ui_finish "Installation complete"
ui_note "Launch" "mayacode"
ui_note "Binary" "/opt/Mayacode/mayacode"
ui_note "Log" "${MAYACODE_UI_LOG}"
printf '\n'

if [[ "${LAUNCH}" -eq 1 ]]; then
  if [[ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]]; then
    log "Launching Mayacode"
    nohup /opt/Mayacode/mayacode >/dev/null 2>&1 &
  else
    warn "No display detected, skipping launch"
  fi
fi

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
  cat <<'EOF'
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
EOF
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
      printf '[x] Unknown argument: %s\n' "$1" >&2
      exit 1
      ;;
  esac
done

log() { printf '[*] %s\n' "$1"; }
ok() { printf '[OK] %s\n' "$1"; }
warn() { printf '[!] %s\n' "$1"; }
die() { printf '[x] %s\n' "$1" >&2; exit 1; }

banner() {
  local line
  line="$(printf '%*s' 64 '' | tr ' ' '=')"
  printf '\n%s\n%s\n%s\n\n' "${line}" "  $1" "${line}"
}

prepare_source() {
  if [[ -n "${ROOT_DIR}" && -f "${ROOT_DIR}/package.json" && -f "${ROOT_DIR}/scripts/sh/build.sh" ]]; then
    return 0
  fi
  command -v git >/dev/null 2>&1 || die "git is required for a terminal install"
  if [[ -n "${MAYACODE_INSTALL_DIR:-}" ]]; then
    SOURCE_TEMP="${MAYACODE_INSTALL_DIR}"
    mkdir -p "${SOURCE_TEMP}"
    CLEANUP_TEMP=0
  else
    SOURCE_TEMP="$(mktemp -d "${TMPDIR:-/tmp}/mayacode-install.XXXXXX")"
    CLEANUP_TEMP=1
  fi
  log "Cloning ${REPO_SLUG} at ${REF}"
  git clone --depth 1 --branch "${REF}" "${REPO_URL}" "${SOURCE_TEMP}/mayacode"
  ROOT_DIR="${SOURCE_TEMP}/mayacode"
}

prepare_source
# shellcheck source=scripts/sh/common.sh
source "${ROOT_DIR}/scripts/sh/common.sh"
# shellcheck source=scripts/sh/sudo.sh
source "${ROOT_DIR}/scripts/sh/sudo.sh"

assert_not_root
banner "Mayacode installer"

command -v dpkg >/dev/null 2>&1 || die "This installer targets Debian based Linux"
require_cmd apt-get
init_sudo

CURRENT_VERSION=""
if dpkg -s mayacode >/dev/null 2>&1; then
  CURRENT_VERSION="$(dpkg-query -W -f='${Version}' mayacode 2>/dev/null || true)"
  log "Existing Mayacode package detected: ${CURRENT_VERSION}"
fi

if [[ -z "${DEB_PATH}" ]]; then
  DEB_PATH="$(find "${ROOT_DIR}/dist" -maxdepth 1 -name 'mayacode_*_amd64.deb' -type f 2>/dev/null | head -n 1 || true)"
fi

if [[ -z "${DEB_PATH}" && -n "${MAYACODE_DEB_URL:-}" ]]; then
  require_cmd curl
  mkdir -p "${ROOT_DIR}/dist"
  DEB_PATH="${ROOT_DIR}/dist/mayacode-download.deb"
  log "Downloading package from MAYACODE_DEB_URL"
  curl -fsSL "${MAYACODE_DEB_URL}" -o "${DEB_PATH}"
fi

if [[ -z "${DEB_PATH}" ]]; then
  if [[ "${SKIP_BUILD}" -eq 1 ]]; then
    die "No .deb available and --skip-build was passed"
  fi
  log "No package found, building from source"
  bash "${ROOT_DIR}/scripts/sh/build.sh"
  DEB_PATH="$(find "${ROOT_DIR}/dist" -maxdepth 1 -name 'mayacode_*_amd64.deb' -type f | head -n 1)"
fi

[[ -f "${DEB_PATH}" ]] || die "Package file not found: ${DEB_PATH}"
DEB_ABS="$(cd "$(dirname "${DEB_PATH}")" && pwd)/$(basename "${DEB_PATH}")"
ok "Package ready: ${DEB_ABS}"

if pgrep -f '^/opt/Mayacode/mayacode( |$)' >/dev/null 2>&1; then
  log "Stopping a running Mayacode instance"
  pkill -f '^/opt/Mayacode/mayacode( |$)' || true
  sleep 1
fi

if dpkg -s mayacode >/dev/null 2>&1 && [[ "${FORCE}" -eq 0 ]]; then
  log "Removing the previous Mayacode package"
  run_sudo apt-get remove -y mayacode
elif [[ "${FORCE}" -eq 1 ]]; then
  log "Force reinstall requested"
  if dpkg -s mayacode >/dev/null 2>&1; then
    run_sudo apt-get remove -y mayacode
  fi
fi

log "Installing the package"
run_sudo apt-get install -y "${DEB_ABS}"

[[ -x /opt/Mayacode/mayacode ]] || die "Installation verification failed: /opt/Mayacode/mayacode is missing"
ok "Mayacode installed at /opt/Mayacode/mayacode"

if [[ "${SKIP_AGENTICWAY}" -eq 0 ]]; then
  BOOTSTRAP_ARGS=()
  if [[ -n "${AGENTICWAY_DIR}" ]]; then
    BOOTSTRAP_ARGS=(--dir "${AGENTICWAY_DIR}")
  fi
  bash "${ROOT_DIR}/scripts/sh/agenticway.sh" "${BOOTSTRAP_ARGS[@]}"
else
  warn "Skipping Mayaagenticway bootstrap"
fi

printf '\n'
ok "Installation complete"
printf '    Launch: mayacode\n'
printf '    Binary: /opt/Mayacode/mayacode\n'
printf '\n'

if [[ "${LAUNCH}" -eq 1 ]]; then
  if [[ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]]; then
    log "Launching Mayacode"
    nohup /opt/Mayacode/mayacode >/dev/null 2>&1 &
  else
    warn "No display detected, skipping launch"
  fi
fi

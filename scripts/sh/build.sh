#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
# shellcheck source=scripts/sh/common.sh
source "${SCRIPT_DIR}/common.sh"

SKIP_TESTS=0
FRESH_INSTALL=0
RUN_INSTALL=0
MINIMAL=0

for arg in "$@"; do
  case "${arg}" in
    --skip-tests) SKIP_TESTS=1 ;;
    --fresh) FRESH_INSTALL=1 ;;
    --install) RUN_INSTALL=1 ;;
    --minimal) MINIMAL=1 ;;
    --help | -h)
      cat <<'HELP'
Mayacode build pipeline

Usage:
  bash scripts/sh/build.sh [options]

Options:
  --skip-tests   Skip the Vitest phase for fast local iteration
  --fresh        Remove node_modules and reinstall from the frozen lockfile
  --install      Chain into install.sh after a successful build
  --minimal      Skip the header and final summary for nested installs
  --help         Show this message
HELP
      exit 0
      ;;
    *) die "Unknown argument: ${arg}" ;;
  esac
done

cd "${ROOT_DIR}"
ui_init
if [[ "${MINIMAL}" -eq 0 ]]; then
  ui_header
  ui_section "build"
fi

assert_not_root
require_cmd node
require_cmd npm
require_cmd git
require_cmd dpkg-deb
require_cmd fakeroot

NODE_MAJOR="$(node_major)"
if [[ "${NODE_MAJOR}" -lt 22 ]]; then
  die "Node 22 or newer is required, found $(node -v)"
fi
if ! node -e "const p=require('./package.json'); if (p.name !== 'mayacode') process.exit(1)"; then
  die "This directory is not a Mayacode checkout"
fi

clean_artifacts() {
  rm -rf dist out node_modules/.vite
}

install_dependencies() {
  if [[ "${FRESH_INSTALL}" -eq 1 ]]; then
    rm -rf node_modules
  fi
  if [[ ! -d node_modules ]]; then
    npm ci --ignore-scripts --no-audit --no-fund
  fi
}

prepare_electron() {
  if [[ ! -x node_modules/electron/dist/electron ]]; then
    node node_modules/electron/install.js
  fi
}

scan_secrets() {
  if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    if git grep -nIE '(oc_sk_[A-Za-z0-9_-]{20,}|sk-[A-Za-z0-9]{32,}|ghp_[A-Za-z0-9]{30,}|BEGIN [A-Z ]*PRIVATE KEY)' -- . ':!package-lock.json'; then
      return 1
    fi
  fi
}

audit_dependencies() {
  npm audit --audit-level=high --omit=dev
}

build_bundles() {
  npm run build
}

package_deb() {
  npx electron-builder --linux deb --x64
}

write_checksum() {
  ( cd dist && sha256sum "$(basename "${DEB_FILE}")" > SHA256SUMS )
}

refresh_listing() {
  bash "${SCRIPT_DIR}/generate-listing.sh"
}

run_step "Clean previous build" clean_artifacts
run_step "Install dependencies" install_dependencies
run_step "Prepare Electron runtime" prepare_electron
run_step "Scan secrets" scan_secrets
run_step "Audit dependencies" audit_dependencies
run_step "Type check" npm run typecheck

if [[ "${SKIP_TESTS}" -eq 0 ]]; then
  run_step "Unit tests" npm test
else
  warn "Unit tests skipped"
fi

run_step "Build bundles" build_bundles
run_step "Package .deb" package_deb

DEB_FILE="$(find dist -maxdepth 1 -name 'mayacode_*_amd64.deb' -type f | head -n 1 || true)"
[[ -n "${DEB_FILE}" ]] || die "The Debian package was not produced"

run_step "Write checksum" write_checksum
run_step "Refresh source listing" refresh_listing

DEB_SIZE="$(du -h "${DEB_FILE}" | cut -f1)"
if [[ "${MINIMAL}" -eq 0 ]]; then
  ui_finish "Build complete"
  ui_note "Package" "${DEB_FILE} (${DEB_SIZE})"
  ui_note "Checksum" "dist/SHA256SUMS"
  ui_note "Log" "${MAYACODE_UI_LOG}"
  printf '\n  Next     bash scripts/sh/install.sh\n\n'
else
  ok "Package $(basename "${DEB_FILE}") (${DEB_SIZE})"
fi

if [[ "${RUN_INSTALL}" -eq 1 ]]; then
  bash "${SCRIPT_DIR}/install.sh" --deb "${DEB_FILE}"
fi

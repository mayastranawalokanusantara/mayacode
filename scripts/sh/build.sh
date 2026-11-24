#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
# shellcheck source=scripts/sh/common.sh
source "${SCRIPT_DIR}/common.sh"

SKIP_TESTS=0
FRESH_INSTALL=0
RUN_INSTALL=0

for arg in "$@"; do
  case "${arg}" in
    --skip-tests) SKIP_TESTS=1 ;;
    --fresh) FRESH_INSTALL=1 ;;
    --install) RUN_INSTALL=1 ;;
    --help | -h)
      cat <<'EOF'
Mayacode build pipeline

Usage:
  bash scripts/sh/build.sh [options]

Options:
  --skip-tests   Skip the Vitest phase for fast local iteration
  --fresh        Remove node_modules and reinstall from the frozen lockfile
  --install      Chain into install.sh after a successful build
  --help         Show this message
EOF
      exit 0
      ;;
    *) die "Unknown argument: ${arg}" ;;
  esac
done

cd "${ROOT_DIR}"
assert_not_root
banner "Mayacode build"

require_cmd node
require_cmd npm
require_cmd git
require_cmd dpkg-deb
require_cmd fakeroot

NODE_MAJOR="$(node_major)"
if [[ "${NODE_MAJOR}" -lt 22 ]]; then
  die "Node 22 or newer is required, found $(node -v)"
fi
ok "Node $(node -v), npm $(npm -v)"

if ! node -e "const p=require('./package.json'); if (p.name !== 'mayacode') process.exit(1)"; then
  die "This directory is not a Mayacode checkout"
fi

log "Cleaning previous build artefacts"
rm -rf dist out node_modules/.vite
ok "Removed dist, out, and Vite cache"

if [[ "${FRESH_INSTALL}" -eq 1 ]]; then
  log "Removing node_modules for a fresh install"
  rm -rf node_modules
fi

if [[ ! -d node_modules ]]; then
  log "Installing dependencies from the frozen lockfile (lifecycle scripts disabled)"
  npm ci --ignore-scripts --no-audit --no-fund
fi

if [[ ! -x node_modules/electron/dist/electron ]]; then
  log "Downloading the Electron runtime"
  node node_modules/electron/install.js
fi
ok "Electron runtime present at node_modules/electron/dist/electron"

log "Scanning the working tree for committed secrets"
if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  if git grep -nIE '(oc_sk_[A-Za-z0-9_-]{20,}|sk-[A-Za-z0-9]{32,}|ghp_[A-Za-z0-9]{30,}|BEGIN [A-Z ]*PRIVATE KEY)' -- . ':!package-lock.json' >/tmp/mayacode-secret-scan.$$.txt 2>/dev/null; then
    cat /tmp/mayacode-secret-scan.$$.txt
    rm -f /tmp/mayacode-secret-scan.$$.txt
    die "Potential secret material found in the repository"
  fi
  rm -f /tmp/mayacode-secret-scan.$$.txt
  ok "Secret scan clean"
else
  warn "Not a git checkout, skipping the committed secret scan"
fi

log "Running the dependency audit"
if npm audit --audit-level=high --omit=dev >/tmp/mayacode-audit.$$.txt 2>&1; then
  ok "No high or critical production advisories"
else
  cat /tmp/mayacode-audit.$$.txt
  rm -f /tmp/mayacode-audit.$$.txt
  die "Dependency audit failed"
fi
rm -f /tmp/mayacode-audit.$$.txt

log "Type checking"
npm run typecheck
ok "TypeScript is clean"

if [[ "${SKIP_TESTS}" -eq 0 ]]; then
  log "Running unit tests"
  npm test
  ok "Unit tests passed"
else
  warn "Skipping tests because --skip-tests was passed"
fi

log "Building the application bundles"
npm run build
ok "Main, preload, and renderer bundles are ready"

log "Packaging the Debian artefact"
npx electron-builder --linux deb --x64
ok "Debian package created"

DEB_FILE="$(find dist -maxdepth 1 -name 'mayacode_*_amd64.deb' -type f | head -n 1)"
[[ -n "${DEB_FILE}" ]] || die "The Debian package was not produced"
SHA_FILE="dist/SHA256SUMS"
( cd dist && sha256sum "$(basename "${DEB_FILE}")" > "$(basename "${SHA_FILE}")" )
ok "Package: ${DEB_FILE} ($(du -h "${DEB_FILE}" | cut -f1))"
ok "Checksum: ${SHA_FILE}"

log "Generating the source listing"
bash "${SCRIPT_DIR}/generate-listing.sh"
ok "Source listing refreshed at docs/listing/listing.txt"

printf '\n'
printf 'Next step: bash scripts/sh/install.sh\n'
printf '\n'

if [[ "${RUN_INSTALL}" -eq 1 ]]; then
  bash "${SCRIPT_DIR}/install.sh"
fi

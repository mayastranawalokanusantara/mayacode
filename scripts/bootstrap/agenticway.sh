#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=scripts/lib/common.sh
source "${SCRIPT_DIR}/../lib/common.sh"

REPO_SLUG="mayastranawalokanusantara/mayaagenticway"
TARGET="${MAYAAGENTICWAY_HOME:-${XDG_DATA_HOME:-$HOME/.local/share}/mayaagenticway}"
SOURCE_DIR=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dir)
      SOURCE_DIR="${2:-}"
      shift 2
      ;;
    --help | -h)
      printf 'Usage: agenticway.sh [--dir <mayaagenticway checkout>]\n'
      exit 0
      ;;
    *)
      die "Unknown argument: $1"
      ;;
  esac
done

verify_bundle() {
  local path="$1"
  [[ -f "${path}/AGENTS.md" ]] || return 1
  local count
  count="$(find "${path}/skills" -mindepth 2 -maxdepth 2 -name SKILL.md -type f 2>/dev/null | wc -l | tr -d ' ')"
  [[ "${count}" -gt 0 ]]
}

banner "Mayaagenticway bootstrap"

if [[ -z "${SOURCE_DIR}" && -n "${MAYACODE_AGENTICWAY_SOURCE:-}" ]]; then
  SOURCE_DIR="${MAYACODE_AGENTICWAY_SOURCE}"
fi

if [[ -z "${SOURCE_DIR}" ]]; then
  SIBLING="$(cd "${SCRIPT_DIR}/../../.." && pwd)/mayaagenticway"
  if [[ -f "${SIBLING}/install.sh" ]]; then
    SOURCE_DIR="${SIBLING}"
  fi
fi

run_installer() {
  local command="$1"
  local failed=0
  if [[ "${command}" == "remote" ]]; then
    set +e
    curl -fsSL "https://raw.githubusercontent.com/${REPO_SLUG}/main/install.sh" | bash
    failed=$?
    set -e
  else
    set +e
    bash "${SOURCE_DIR}/install.sh"
    failed=$?
    set -e
  fi

  if verify_bundle "${TARGET}"; then
    if [[ "${failed}" -ne 0 ]]; then
      warn "The Mayaagenticway installer returned ${failed}, but the bundle verified successfully"
    fi
    return 0
  fi
  if [[ "${failed}" -ne 0 ]]; then
    return "${failed}"
  fi
  die "Mayaagenticway installation could not be verified at ${TARGET}"
}

if [[ -n "${SOURCE_DIR}" ]]; then
  [[ -f "${SOURCE_DIR}/install.sh" ]] || die "No install.sh found in ${SOURCE_DIR}"
  log "Installing Mayaagenticway from ${SOURCE_DIR}"
  run_installer local || die "Mayaagenticway installation failed"
else
  log "Installing Mayaagenticway from ${REPO_SLUG}"
  run_installer remote || die "Mayaagenticway installation failed"
fi

verify_bundle "${TARGET}" || die "Mayaagenticway bundle is incomplete at ${TARGET}"
SKILLS="$(find "${TARGET}/skills" -mindepth 2 -maxdepth 2 -name SKILL.md -type f | wc -l | tr -d ' ')"
ok "Rules active at ${TARGET} with ${SKILLS} skills"

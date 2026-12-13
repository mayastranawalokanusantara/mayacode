#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=scripts/sh/common.sh
source "${SCRIPT_DIR}/common.sh"

REPO_SLUG="mayastranawalokanusantara/mayaagenticway"
TARGET="${MAYAAGENTICWAY_HOME:-${XDG_DATA_HOME:-$HOME/.local/share}/mayaagenticway}"
SOURCE_DIR=""
MINIMAL=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dir)
      SOURCE_DIR="${2:-}"
      shift 2
      ;;
    --minimal)
      MINIMAL=1
      shift
      ;;
    --help | -h)
      printf 'Usage: agenticway.sh [--dir <mayaagenticway checkout>] [--minimal]\n'
      exit 0
      ;;
    *)
      die "Unknown argument: $1"
      ;;
  esac
done

ui_init
if [[ "${MINIMAL}" -eq 0 ]]; then
  ui_header
  ui_section "rules"
fi

verify_bundle() {
  local path="$1"
  [[ -f "${path}/AGENTS.md" ]] || return 1
  local count
  count="$(find "${path}/skills" -mindepth 2 -maxdepth 2 -name SKILL.md -type f 2>/dev/null | wc -l | tr -d ' ')"
  [[ "${count}" -gt 0 ]]
}

if [[ -z "${SOURCE_DIR}" && -n "${MAYACODE_AGENTICWAY_SOURCE:-}" ]]; then
  SOURCE_DIR="${MAYACODE_AGENTICWAY_SOURCE}"
fi

if [[ -z "${SOURCE_DIR}" ]]; then
  SIBLING="$(cd "${SCRIPT_DIR}/../../.." && pwd)/mayaagenticway"
  if [[ -f "${SIBLING}/install.sh" ]]; then
    SOURCE_DIR="${SIBLING}"
  fi
fi

install_bundle() {
  local failed=0
  if [[ -n "${SOURCE_DIR}" ]]; then
    set +e
    bash "${SOURCE_DIR}/install.sh"
    failed=$?
    set -e
  else
    set +e
    curl -fsSL "https://raw.githubusercontent.com/${REPO_SLUG}/main/install.sh" | bash
    failed=$?
    set -e
  fi

  if verify_bundle "${TARGET}"; then
    if [[ "${failed}" -ne 0 ]]; then
      warn "Installer returned ${failed}, but the bundle verified"
    fi
    return 0
  fi
  return 1
}

if [[ -n "${SOURCE_DIR}" ]]; then
  [[ -f "${SOURCE_DIR}/install.sh" ]] || die "No install.sh found in ${SOURCE_DIR}"
else
  require_cmd curl
fi

run_step "Install rules bundle" install_bundle

SKILLS="$(find "${TARGET}/skills" -mindepth 2 -maxdepth 2 -name SKILL.md -type f | wc -l | tr -d ' ')"
ok "Rules active (${SKILLS} skills)"

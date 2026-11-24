#!/usr/bin/env bash
set -euo pipefail

PURGE=0
PURGE_AGENTICWAY=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --purge) PURGE=1; shift ;;
    --purge-agenticway) PURGE_AGENTICWAY=1; shift ;;
    --help | -h)
      printf 'Usage: uninstall.sh [--purge] [--purge-agenticway]\n'
      exit 0
      ;;
    *) printf '[x] Unknown argument: %s\n' "$1" >&2; exit 1 ;;
  esac
done

printf '[*] Uninstalling Mayacode\n'
if dpkg -s mayacode >/dev/null 2>&1; then
  if [[ "${EUID}" -eq 0 ]]; then
    apt-get remove -y mayacode
  else
    sudo apt-get remove -y mayacode
  fi
  printf '[OK] Package removed\n'
else
  printf '[!] Package mayacode is not installed\n'
fi

if [[ "${PURGE}" -eq 1 ]]; then
  DATA_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/mayacode"
  CONFIG_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/Mayacode"
  rm -rf "${DATA_DIR}" "${CONFIG_DIR}"
  printf '[OK] Removed application data and configuration\n'
else
  printf '[!] User data kept. Pass --purge to remove it.\n'
fi

if [[ "${PURGE_AGENTICWAY}" -eq 1 ]]; then
  TARGET="${MAYAAGENTICWAY_HOME:-${XDG_DATA_HOME:-$HOME/.local/share}/mayaagenticway}"
  rm -rf "${TARGET}"
  printf '[OK] Removed Mayaagenticway from %s\n' "${TARGET}"
else
  printf '[!] Mayaagenticway kept. Pass --purge-agenticway to remove it.\n'
fi

#!/usr/bin/env bash

SUDO=()
SUDO_ASKPASS_DIR=""

sudo_cleanup() {
  if [[ -n "${SUDO_ASKPASS_DIR}" && -d "${SUDO_ASKPASS_DIR}" ]]; then
    rm -rf "${SUDO_ASKPASS_DIR}"
  fi
}

init_sudo() {
  if [[ "${EUID}" -eq 0 ]]; then
    SUDO=()
    return 0
  fi

  command -v sudo >/dev/null 2>&1 || die "sudo is required to install the package"

  if [[ -n "${MAYACODE_SUDO_PASSWORD:-}" ]]; then
    SUDO_ASKPASS_DIR="$(mktemp -d "${TMPDIR:-/tmp}/mayacode-askpass.XXXXXX")"
    chmod 700 "${SUDO_ASKPASS_DIR}"
    cat > "${SUDO_ASKPASS_DIR}/askpass.sh" <<'ASKPASS'
#!/usr/bin/env sh
printf '%s\n' "${MAYACODE_SUDO_PASSWORD}"
ASKPASS
    chmod 700 "${SUDO_ASKPASS_DIR}/askpass.sh"
    export SUDO_ASKPASS="${SUDO_ASKPASS_DIR}/askpass.sh"
    trap sudo_cleanup EXIT
    SUDO=(sudo -A)
    return 0
  fi

  if [[ -n "${SUDO_ASKPASS:-}" ]]; then
    SUDO=(sudo -A)
    return 0
  fi

  SUDO=(sudo)
}

run_sudo() {
  "${SUDO[@]}" "$@"
}

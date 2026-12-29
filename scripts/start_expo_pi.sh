#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"

# Prepend nvm Node >= 22 if installed under the user's home directory.
for node_bin in "$HOME"/.nvm/versions/node/v22*/bin "$HOME"/.nvm/versions/node/v24*/bin; do
  if [[ -d "$node_bin" ]]; then
    export PATH="$node_bin:$PATH"
    break
  fi
done

# Wait up to 30 seconds for a non-loopback LAN IPv4 address after boot.
LAN_IP=""
for _ in $(seq 1 30); do
  LAN_IP="$(hostname -I 2>/dev/null | awk '{for(i=1;i<=NF;i++) if ($i ~ /^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$/ && $i !~ /^127\./) {print $i; exit}}')"
  if [[ -n "$LAN_IP" ]]; then
    break
  fi
  sleep 1
done

if [[ -n "$LAN_IP" ]]; then
  export REACT_NATIVE_PACKAGER_HOSTNAME="$LAN_IP"
  echo "[blindassist-expo] Using LAN IP: $LAN_IP"
fi

cd "$ROOT_DIR/mobile-app"
exec npx expo start -c

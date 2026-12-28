#!/usr/bin/env bash
# Deux commandes lourdes au plus à la fois sur ce PC (essais, build, Playwright, Godot, Blender) : la mémoire vive est comptée.
# La deuxième place ne s’ouvre qu’avec 3,5 Go de mémoire libres et 2,5 Go de fichier d’échange. Usage : bash outils/lourd.sh <commande> [arguments…]
set -euo pipefail
VERROU="${XDG_RUNTIME_DIR:-/tmp}/blink-lourd"
libre() { awk '/MemAvailable/ {print int($2/1024)}' /proc/meminfo; }
echange() { awk '/SwapFree/ {print int($2/1024)}' /proc/meminfo; }
if [ "$(df --output=avail -m / | tail -1)" -lt 3000 ]; then
  echo "[lourd] moins de 3 Go de disque libre : commande refusée." >&2
  exit 75
fi
exec 9>"$VERROU.lock"
debut=$SECONDS
# Premier arrivé, premier servi : chacun dépose un ticket, seul le plus ancien encore en vie tente sa chance.
mkdir -p "$VERROU.file"
ticket="$VERROU.file/$(date +%s%N)-$$"
: >"$ticket"
trap 'rm -f "$ticket"' EXIT
premier() {
  local t
  for t in "$VERROU.file"/*; do
    if kill -0 "${t##*-}" 2>/dev/null; then [ "$t" = "$ticket" ]; return; fi
    rm -f "$t"
  done
}
while true; do
  if ! premier; then :
  elif flock -n 9; then
    [ "$(libre)" -ge 1200 ] && break
    flock -u 9
  elif [ "$(libre)" -ge 3500 ] && [ "$(echange)" -ge 2500 ]; then
    exec 7>"$VERROU-2.lock"
    if flock -n 7; then break; fi
  fi
  if [ $((SECONDS - debut)) -gt 5400 ]; then echo "[lourd] 90 minutes d’attente : abandon." >&2; exit 75; fi
  sleep "$((1 + RANDOM % 3))"
done
rm -f "$ticket"
nice -n 10 "$@" 9>&- 7>&-

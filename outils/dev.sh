#!/usr/bin/env bash
# Un seul serveur d’essai pour tout le monde (Next refuse deux « next dev » dans le même dossier, et la mémoire est comptée).
# Usage : bash outils/dev.sh [port] [secondes]
#   Un serveur tourne déjà : affiche « PORT=xxxx » et rend la main ; s’en servir, sans l’arrêter (d’autres le regardent).
#   Sinon : le lance, 40 minutes par défaut, puis il s’arrête tout seul.
set -euo pipefail
PORT="${1:-3210}"; DUREE="${2:-2400}"
exec 8>"${XDG_RUNTIME_DIR:-/tmp}/blink-dev.lock"
for _ in $(seq 1 40); do
  for p in 3210 3211 3212 3213 3214 3215 3216; do
    if curl -s -o /dev/null -m 5 "http://localhost:$p/apercu"; then echo "PORT=$p"; echo "[dev] serveur déjà ouvert sur le port $p : sers-t’en, ne l’arrête pas." >&2; exit 0; fi
  done
  if flock -n 8; then
    libre=$(awk '/MemAvailable/ {print int($2/1024)}' /proc/meminfo)
    if [ "$libre" -lt 2000 ]; then echo "[dev] ${libre} Mo libres seulement : refusé, réessaie plus tard." >&2; exit 75; fi
    cd "$(dirname "$0")/../apps/web"
    echo "PORT=$PORT"; echo "[dev] serveur sur le port $PORT pour $DUREE s" >&2
    exec nice -n 10 timeout --signal=INT "$DUREE" npx next dev --webpack -p "$PORT"
  fi
  sleep 5
done
echo "[dev] un autre serveur démarre mais ne répond pas : réessaie." >&2; exit 75

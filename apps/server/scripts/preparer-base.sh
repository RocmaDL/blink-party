#!/usr/bin/env bash
# Prépare la base avant de lancer le serveur : génère le client Prisma si besoin, puis applique les migrations.
# Sans DATABASE_URL, le serveur démarre quand même (persistance en mémoire) et ce script ne fait rien.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -f src/generated/prisma/client.ts ]; then
  echo "[base] Génération du client Prisma…"
  npx prisma generate
fi

if [ -n "${DATABASE_URL:-}" ]; then
  echo "[base] Application des migrations…"
  # La base peut mettre quelques secondes à démarrer : on réessaie.
  for essai in 1 2 3 4 5 6 7 8 9 10; do
    if npx prisma migrate deploy; then
      exit 0
    fi
    echo "[base] Base indisponible (essai $essai/10), nouvelle tentative dans 3 s…"
    sleep 3
  done
  echo "[base] Impossible d’appliquer les migrations." >&2
  exit 1
else
  echo "[base] DATABASE_URL absente : persistance en mémoire seulement."
fi

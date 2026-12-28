#!/usr/bin/env bash
# Prépare la base puis lance la commande donnée en arguments (ex. : bash scripts/preparer-base.sh tsx src/index.ts).
# Génère le client Prisma si besoin, puis applique les migrations.
# Jamais bloquant : sans DATABASE_URL, ou si la base reste injoignable, le serveur démarre quand même
# avec la persistance en mémoire (DATABASE_URL est alors retirée de l’environnement de la commande lancée).
# Conséquence : aucun historique durable tant que le serveur n’est pas relancé avec une base joignable.
set -uo pipefail
cd "$(dirname "$0")/.."

if [ ! -f src/generated/prisma/client.ts ] || [ prisma/schema.prisma -nt src/generated/prisma/client.ts ]; then
  echo "[base] Génération du client Prisma…"
  npx prisma generate || echo "[base] AVERTISSEMENT : génération du client Prisma impossible." >&2
fi

if [ -n "${DATABASE_URL:-}" ]; then
  echo "[base] Application des migrations…"
  appliquees=false
  # La base peut mettre quelques secondes à démarrer : on réessaie.
  for essai in 1 2 3 4 5 6 7 8 9 10; do
    if npx prisma migrate deploy; then
      appliquees=true
      break
    fi
    echo "[base] Base indisponible (essai $essai/10), nouvelle tentative dans 3 s…"
    sleep 3
  done
  if [ "$appliquees" != true ]; then
    echo "[base] ############################################################" >&2
    echo "[base] AVERTISSEMENT : base injoignable, migrations non appliquées." >&2
    echo "[base] Le serveur démarre en MÉMOIRE : rien ne sera sauvegardé ni repris" >&2
    echo "[base] après un arrêt. Relancez le serveur une fois la base revenue." >&2
    echo "[base] ############################################################" >&2
    unset DATABASE_URL
  fi
else
  echo "[base] DATABASE_URL absente : persistance en mémoire seulement."
fi

if [ "$#" -gt 0 ]; then
  exec "$@"
fi

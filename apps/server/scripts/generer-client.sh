#!/usr/bin/env bash
# Génère le client Prisma s’il manque ou si le schéma a changé (nécessaire au typecheck). Aucune base n’est utilisée.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ ! -f src/generated/prisma/client.ts ] || [ prisma/schema.prisma -nt src/generated/prisma/client.ts ]; then
  npx prisma generate >/dev/null
fi

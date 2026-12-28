#!/usr/bin/env bash
# Sauvegarde la base PostgreSQL (pg_dump) dans sauvegardes/AAAA-MM-JJ-HHMM.sql (dossier ignoré par git).
# Usage : bash scripts/sauvegarder.sh [--silencieux-si-absente]
# Avec --silencieux-si-absente : sort sans erreur si aucune base ne tourne (utilisé par soiree.sh et arreter.sh).
# Restaurer : docker exec -i <conteneur db> psql -U blink -d blink < sauvegardes/FICHIER.sql
set -euo pipefail
cd "$(dirname "$0")/.."

tolerant=false
[[ "${1:-}" == "--silencieux-si-absente" ]] && tolerant=true

if ! command -v docker >/dev/null 2>&1; then
  printf 'Docker est introuvable : sauvegarde impossible.\n' >&2
  exit 1
fi

# Conteneur db de la pile de développement ou de la pile de production (même volume blink-db).
conteneur=""
for fichier in docker-compose.yml docker-compose.prod.yml; do
  id=$(docker compose -f "$fichier" ps -q --status running db 2>/dev/null || true)
  if [[ -n "$id" ]]; then conteneur="$id"; break; fi
done
if [[ -z "$conteneur" ]]; then
  if [[ "$tolerant" == true ]]; then
    printf 'Sauvegarde ignorée : la base ne tourne pas.\n'
    exit 0
  fi
  printf 'Aucune base en cours d’exécution : rien à sauvegarder.\n' >&2
  exit 1
fi

mkdir -p sauvegardes
fichier="sauvegardes/$(date +%Y-%m-%d-%H%M).sql"
# Les identifiants sont lus dans le conteneur : ils suivent donc .env.
if docker exec "$conteneur" sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' > "$fichier.partiel"; then
  mv "$fichier.partiel" "$fichier"
  printf 'Sauvegarde écrite : %s (%s)\n' "$fichier" "$(du -h "$fichier" | cut -f1)"
else
  rm -f "$fichier.partiel"
  printf 'Échec de pg_dump : aucune sauvegarde écrite.\n' >&2
  exit 1
fi

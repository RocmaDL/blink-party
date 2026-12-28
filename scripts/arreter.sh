#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

tout_effacer=false
if [[ "$#" -gt 0 ]]; then
  if [[ "$#" -ne 1 || "$1" != "--tout-effacer" ]]; then
    printf 'Usage : %s [--tout-effacer]\n' "$0" >&2
    exit 2
  fi
  tout_effacer=true
fi

if ! command -v docker >/dev/null 2>&1 || ! docker compose version >/dev/null 2>&1; then
  printf 'Docker avec le plug-in Compose est nécessaire pour arrêter Blink Party.\n' >&2
  exit 1
fi

if [[ "$tout_effacer" == true ]]; then
  printf 'Cela arrêtera les services et supprimera le volume blink-db ainsi que les données de partie. Confirmer ? [o/N] '
  read -r confirmation
  if [[ ! "$confirmation" =~ ^([oO]|[oO][uU][iI])$ ]]; then
    printf 'Annulé : les services et les données sont conservés.\n'
    exit 0
  fi
  printf 'Sauvegarde de la base avant effacement…\n'
  if ! bash scripts/sauvegarder.sh --silencieux-si-absente; then
    printf 'La sauvegarde a échoué : rien n’est effacé.\n' >&2
    exit 1
  fi
  docker compose down --volumes
else
  docker compose down
fi

#!/usr/bin/env bash
# Exporte le plateau Godot en web (sans threads) vers apps/web/public/plateau/.
# Copie aussi le rythme partagé dans res://donnees/rythme.json avant l’export.
set -euo pipefail

RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
PROJET="$RACINE/apps/plateau-godot"
SORTIE="$RACINE/apps/web/public/plateau"
GODOT="${GODOT:-$HOME/.local/bin/godot}"

# Source de vérité du rythme : @blink/shared
if [ -f "$RACINE/packages/shared/src/rythme.json" ]; then
  cp "$RACINE/packages/shared/src/rythme.json" "$PROJET/donnees/rythme.json"
fi

mkdir -p "${SORTIE:?}"
find "${SORTIE:?}" -maxdepth 1 -type f -delete

# Importe les ressources (nécessaire sur un dépôt fraîchement cloné).
"$GODOT" --headless --path "$PROJET" --import >/dev/null 2>&1 || true

"$GODOT" --headless --path "$PROJET" --export-release "Web" "$SORTIE/index.html"

echo "Export web : $SORTIE"
du -sh "$SORTIE"
ls -la "$SORTIE"

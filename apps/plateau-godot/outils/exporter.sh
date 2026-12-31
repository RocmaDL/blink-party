#!/usr/bin/env bash
# Exporte le plateau Godot en web (sans threads) vers apps/web/public/plateau/.
# Copie aussi le rythme et le plateau partagés dans res://donnees/ avant l’export.
set -euo pipefail

RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
PROJET="$RACINE/apps/plateau-godot"
SORTIE="$RACINE/apps/web/public/plateau"
GODOT="${GODOT:-$HOME/.local/bin/godot}"

# Source de vérité du rythme : @blink/shared
if [ -f "$RACINE/packages/shared/src/rythme.json" ]; then
  cp "$RACINE/packages/shared/src/rythme.json" "$PROJET/donnees/rythme.json"
fi

# Les plateaux, partagés avec le serveur : un thème pour chacun dans scripts/plateau/themes/
for plateau in potager port-brume potager-saturne; do
  if [ -f "$RACINE/packages/shared/src/plateaux/$plateau.json" ]; then
    cp "$RACINE/packages/shared/src/plateaux/$plateau.json" "$PROJET/donnees/$plateau.json"
  fi
done

# Sons générés par l’agent du son (manifeste + .ogg), si présents
if [ -f "$RACINE/assets-son/manifeste.json" ]; then
  mkdir -p "$PROJET/assets/son"
  cp "$RACINE/assets-son/manifeste.json" "$PROJET/assets/son/manifeste.json"
fi

mkdir -p "${SORTIE:?}"
find "${SORTIE:?}" -maxdepth 1 -type f -delete

# Importe les ressources (nécessaire sur un dépôt fraîchement cloné).
"$GODOT" --headless --path "$PROJET" --import >/dev/null 2>&1 || true

"$GODOT" --headless --path "$PROJET" --export-release "Web" "$SORTIE/index.html"

echo "Export web : $SORTIE"
du -sh "$SORTIE"
ls -la "$SORTIE"

#!/usr/bin/env bash
# Exporte l’exemple Godot (télé) en web, sans threads, vers apps/web/exemples/godot-cibles/ (ignoré par git, servi en
# développement par /dev/exemples). Usage : bash outils/mini-jeu-godot/exporter.sh
set -euo pipefail
ICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RACINE="$(cd "$ICI/../.." && pwd)"
SORTIE="$RACINE/apps/web/exemples/godot-cibles"
GODOT="${GODOT:-$(command -v godot || echo "$HOME/.local/bin/godot")}"
mkdir -p "$SORTIE"
find "$SORTIE" -maxdepth 1 -type f -delete
"$GODOT" --headless --path "$ICI" --import >/dev/null 2>&1 || true
"$GODOT" --headless --path "$ICI" --export-release "Web" "$SORTIE/index.html"
echo "Export web : $SORTIE"
du -sh "$SORTIE"

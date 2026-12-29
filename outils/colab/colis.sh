#!/usr/bin/env bash
# Prépare le colis à envoyer sur une machine Colab : ce qu’il faut pour découper la voix et monter les films, rien d’autre.
# Usage : bash outils/colab/colis.sh <sortie.tgz>   puis, sur Colab : tar xzf colis.tgz -C /content/blink && bash /content/blink/outils/colab/travail.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
sortie="${1:?chemin du colis}"
cache="$HOME/.cache/blinkparty-films"
[ -s "$cache/lettres.json" ] || "${BLINK_PYTHON:-$HOME/.config/VoiceStudio/runtime/project/.venv/bin/python}" outils/films/moteur/polices.py "$cache/lettres.json"
versions="$(node -p '["esbuild","sharp","react","react-dom","d3-geo","topojson-client","world-atlas"].map((p) => p + "@" + require("./node_modules/" + p + "/package.json").version).join(" ")')"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
echo "$versions" >"$tmp/versions.txt"
cp "$cache/lettres.json" "$tmp/"
tar czf "$sortie" --exclude='*.ipynb' --exclude='*.test.ts*' --exclude=__pycache__ \
  outils/colab outils/voix outils/films packages/shared/package.json packages/shared/src direction-artistique/system/tokens.css \
  apps/web/src/styles apps/web/src/da apps/web/src/composants apps/web/src/lib apps/web/src/mini-jeux apps/server/src/mini-jeux apps/server/src/moteur \
  apps/web/public/son apps/web/public/objets apps/web/public/da apps/web/public/mini-jeux/compte-juste \
  -C "$tmp" versions.txt lettres.json
ls -l "$sortie" | awk '{printf "%.1f Mo\n", $5 / 1e6}'

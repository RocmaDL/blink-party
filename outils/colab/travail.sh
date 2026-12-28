#!/usr/bin/env bash
# Sur la machine Colab, après `colis.sh` : découpe la voix, monte les films demandés, puis range tout dans /content/retour.zip.
# Usage : bash travail.sh [voix] [films [id…]]   sans argument : les deux, tous les films. /content/prises-voix.zip doit être là pour la voix.
set -euo pipefail
racine="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$racine"
quoi="${1:-tout}"; [ $# -eq 0 ] || shift
export BLINK_PYTHON=python3 BLINK_FILMS_LOURD=1
if [ ! -d node_modules/sharp ]; then
  pip -q install faster-whisper soundfile nvidia-cublas-cu12 nvidia-cudnn-cu12 2>&1 | tail -2
  [ -f package.json ] || echo '{"private":true}' >package.json
  # shellcheck disable=SC2046
  npm install --no-audit --no-fund --silent $(cat versions.txt)
  mkdir -p node_modules/@blink && ln -sfn "$racine/packages/shared" node_modules/@blink/shared
  mkdir -p "$HOME/.cache/blinkparty-films" "$HOME/.cache/blinkparty-voix" && cp lettres.json "$HOME/.cache/blinkparty-films/"
fi
# ctranslate2 cherche les bibliothèques de CUDA 12, que l’image de Colab n’a plus.
LD_LIBRARY_PATH="$(python3 -c 'import glob, site; print(":".join(p for s in site.getsitepackages() for p in glob.glob(s + "/nvidia/*/lib")))'):${LD_LIBRARY_PATH:-}"
export LD_LIBRARY_PATH
if nvidia-smi >/dev/null 2>&1; then export BLINK_WHISPER=cuda; fi
echo "machine : $(nproc) cœurs, $(free -g | awk '/Mem/ {print $2}') Go, node $(node -v), voix par ${BLINK_WHISPER:-cpu}"
if [ "$quoi" != films ]; then
  python3 -I outils/voix/colab.py /content/prises-voix.zip
  debut=$SECONDS
  BLINK_WHISPER_MODELE=small python3 outils/voix/decouper.py
  echo "VOIX_FINIE en $((SECONDS - debut)) s"
fi
if [ "$quoi" != voix ]; then
  debut=$SECONDS
  bash outils/films/monter.sh "$@"
  echo "FILMS_FINIS en $((SECONDS - debut)) s"
fi
rm -rf /content/retour /content/retour.zip; mkdir -p /content/retour/films-voix
cp -r apps/web/public/voix /content/retour/ 2>/dev/null || true
cp -r apps/web/public/presentations /content/retour/ 2>/dev/null || true
cp packages/shared/src/voix.json packages/shared/src/presentations.json /content/retour/
cp "$HOME"/.cache/blinkparty-voix/films/*.wav "$HOME/.cache/blinkparty-voix/films.json" /content/retour/films-voix/ 2>/dev/null || true
cp "$HOME/.cache/blinkparty-films/mots.json" /content/retour/ 2>/dev/null || true
(cd /content/retour && zip -qr ../retour.zip .)
ls -l /content/retour.zip | awk '{printf "RETOUR_PRET %.1f Mo\n", $5 / 1e6}'

#!/usr/bin/env bash
# Monte un film, plusieurs ou tous : durées des voix, repères, son, images, assemblage, contrôle. Usage : bash outils/films/monter.sh [--images] [id…]
# Le calcul passe seul par outils/lourd.sh. Sans la voix d’une réplique, le film sort quand même, calé sur une durée estimée.
# --images : ne refait que l’image et garde le son du film en place. Ni voix, ni Python particulier, mais les répliques n’ont pas changé.
set -euo pipefail
ici="$(cd "$(dirname "$0")" && pwd)"
racine="$(cd "$ici/../.." && pwd)"
cache="${HOME:?}/.cache/blinkparty-films"
if [ -z "${BLINK_FILMS_LOURD:-}" ]; then
  cd "$racine"
  exec env BLINK_FILMS_LOURD=1 bash outils/lourd.sh bash "$ici/monter.sh" "$@"
fi
py="${BLINK_PYTHON:-$HOME/.config/VoiceStudio/runtime/project/.venv/bin/python}"
images=
if [ "${1:-}" = --images ]; then images=1; py=python3; shift; fi
sortie="$racine/apps/web/public/presentations"
films=(intro objets ca-va-sauter tout-pour-ma-pomme roulette-a-tartes balade-mystere blind-test meme-pas-peur trait-pour-trait compte-juste)
[ $# -eq 0 ] || films=("$@")
mkdir -p "$cache" "$sortie"

monter() {
  local id="$1" duree
  # « set -e » ne vaut pas dans une fonction testée par « if » : chaque étape s’enchaîne donc par &&.
  node "$ici/moteur/lancer.mjs" "$id" --reperes &&
    # Les mots entendus déplacent les gestes : on relit les repères après la transcription.
    "$py" "$ici/moteur/mots.py" "$cache/$id-reperes.json" &&
    node "$ici/moteur/lancer.mjs" "$id" --reperes >/dev/null &&
    "$py" "$ici/moteur/son.py" "$id" &&
    nice -n 5 node "$ici/moteur/lancer.mjs" "$id" --rendre &&
    duree="$(node -p "JSON.parse(require('fs').readFileSync('$cache/$id-reperes.json')).duree")" &&
    ffmpeg -y -v error -i "$cache/$id-muet.mp4" -i "$cache/$id.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 128k -t "$duree" -movflags +faststart -map_metadata -1 "$cache/$id-fini.mp4" &&
    "$py" "$ici/moteur/verifier.py" "$id" "$cache/$id-fini.mp4" &&
    mv "$cache/$id-fini.mp4" "$sortie/$id.mp4"
}

# La nouvelle image et l’ancien son, recopié tel quel.
monter_images() {
  local id="$1"
  nice -n 5 node "$ici/moteur/lancer.mjs" "$id" --rendre &&
    ffmpeg -y -v error -i "$cache/$id-muet.mp4" -i "$sortie/$id.mp4" -map 0:v -map 1:a -c copy -movflags +faststart -map_metadata -1 "$cache/$id-fini.mp4" &&
    "$py" "$ici/moteur/verifier.py" "$id" "$cache/$id-fini.mp4" &&
    mv "$cache/$id-fini.mp4" "$sortie/$id.mp4"
}

rates=()
for id in "${films[@]}"; do
  echo "== $id"
  "monter${images:+_images}" "$id" || rates+=("$id")
  rm -f "${cache:?}/${id:?}-muet.mp4" "${cache:?}/${id:?}-fini.mp4" "${cache:?}/${id:?}.wav" "${cache:?}/${id:?}-reperes.json"
done
if [ ${#rates[@]} -gt 0 ]; then
  echo "À reprendre : ${rates[*]}" >&2
  exit 1
fi

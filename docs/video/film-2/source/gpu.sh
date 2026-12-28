#!/usr/bin/env bash
# Godot dans un labwc sans écran, sur la carte graphique : rien ne s’affiche chez Rocma.
#   gpu.sh images p01 1,3,5      images fixes dans vues/
#   gpu.sh film p01              vidéo sans son dans rendus/p01.mp4
set -euo pipefail
F=~/.cache/blinkparty-film; G=~/.local/bin/godot
MODE=$1; PLAN=$2; shift 2
mkdir -p $F/vues $F/rendus $F/wl
COMMUN=(--audio-driver Dummy --path $F/godot --display-driver wayland --rendering-driver opengl3 --resolution 1920x1080 --fixed-fps 30)
if [ "$MODE" = images ]; then FIN=$(python3 -c "print(int((max(map(float,'$1'.split(',')))+2)*30)+20)"); CMD=("$G" "${COMMUN[@]}" --quit-after $FIN res://film/Film.tscn -- --plan=$PLAN "--images=$F/vues/${NOM:-$PLAN}:$1" "${@:2}")
else CMD=("$G" "${COMMUN[@]}" --quit-after ${IMAGES_MAX:-1200} --write-movie $F/rendus/$PLAN.avi res://film/Film.tscn -- --plan=$PLAN "$@"); fi
S=$(cat $F/wl/${PRISE:-socket})    # labwc sans écran, ouvert par labwc.sh
env -u DISPLAY WAYLAND_DISPLAY=$S nice -n 5 timeout ${LIMITE:-600} "${CMD[@]}" > $F/wl/$PLAN.log 2>&1 || true
grep -E 'FILM_|SCRIPT ERROR|ERROR|Parse|error|OpenGL' $F/wl/$PLAN.log | grep -vE 'leaked|still in use|ObjectDB' | head -${LIGNES:-14}

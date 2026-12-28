#!/usr/bin/env bash
# Capture 1920 x 1080 prise par la caméra du jeu, sous xvfb (JAMAIS --headless : rendu factice).
#   capturer.sh <scene.tscn> <sortie.png> [secondes]
#   capturer.sh <scene.tscn> --serie <base> t1,t2,...     plusieurs images
#   capturer.sh <scene.tscn> --video <sortie.avi> [secondes]   vidéo par --write-movie (30 i/s)
# Arguments supplémentaires pour la scène : variable ARGS_SCENE (ex. ARGS_SCENE="--vue=ensemble").
set -euo pipefail

PROJET="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
GODOT="${GODOT:-$HOME/.local/bin/godot}"
SCENE="${1:?scène .tscn requise}"
MODE="${2:?sortie requise}"
EXTRA="${ARGS_SCENE:-}"

XV=(xvfb-run -a -s "-screen 0 1920x1080x24")
COMMUN=(--audio-driver Dummy --path "$PROJET" --rendering-driver opengl3 --resolution 1920x1080)

case "$MODE" in
  --video)
    SORTIE="${3:?sortie vidéo requise}"; SECONDES="${4:-60}"
    IMAGES=$(( SECONDES * 30 ))
    "${XV[@]}" "$GODOT" "${COMMUN[@]}" "$SCENE" --write-movie "$SORTIE" --fixed-fps 30 --quit-after "$IMAGES" -- $EXTRA
    ;;
  --serie)
    BASE="${3:?base requise}"; INSTANTS="${4:?instants requis}"
    "${XV[@]}" "$GODOT" "${COMMUN[@]}" "$SCENE" -- "--serie=$BASE:$INSTANTS" $EXTRA
    ;;
  *)
    SECONDES="${3:-3}"
    "${XV[@]}" "$GODOT" "${COMMUN[@]}" "$SCENE" -- "--capture=$MODE" "--apres=$SECONDES" $EXTRA
    ;;
esac

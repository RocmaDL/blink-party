#!/usr/bin/env bash
# Tourne les plans demandés l’un après l’autre : rendus/<plan>.mp4, images de début coupées.
set -uo pipefail
cd ~/.cache/blinkparty-film
V=~/.cache/blinkparty-session/pomme/vues
for p in "$@"; do
  de=0; fin=""; opt=()
  case $p in
    p0[4-79]) opt=(--sans-partie);;
    p08c) de=329; fin=401; opt=(--duree=13.5 --demo-roulette=8 --jeu=tout-pour-ma-pomme --serre=0.3 --vues=$V/partie-8-tele.jsonl --joueurs=$V/partie-8-joueurs.json --lignes=2-3,12-13,22-24);;
    p08d) de=137; fin=331; opt=(--duree=11.15 --demo-roulette=8 --seulement=tir,verdict);;
  esac
  rm -f rendus/$p.avi
  LIMITE=150 ./gpu.sh film $p "${opt[@]}" | grep -v OpenGL
  n=$(grep -oP 'FILM_DEBUT \K\d+' wl/$p.log | head -1)
  a=$((n + de)); c="trim=start_frame=$a"; [ -n "$fin" ] && c="$c:end_frame=$((n + fin))"
  ffmpeg -v error -y -i rendus/$p.avi -vf "$c,setpts=PTS-STARTPTS,scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p" -an -c:v libx264 -preset fast -crf 13 -r 30 -colorspace bt709 -color_primaries bt709 -color_trc bt709 rendus/$p.mp4 && rm -f rendus/$p.avi
  echo "$p $(ffprobe -v error -select_streams v -count_packets -show_entries stream=nb_read_packets -of csv=p=0 rendus/$p.mp4) images"
done
echo TOURNAGE_FINI

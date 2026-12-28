#!/usr/bin/env bash
# Monte les plans et la bande son : sortie/film.mp4
set -euo pipefail
cd ~/.cache/blinkparty-film; mkdir -p sortie
ffmpeg -v error -y -f concat -safe 0 -i montage.txt -i son/film.wav -map 0:v -map 1:a -c:v libx264 -preset ${PRESET:-medium} -crf ${CRF:-18} -pix_fmt yuv420p -r 30 -g 60 \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -movflags +faststart -shortest -metadata title="Blink Party" sortie/film.mp4
ffprobe -v error -show_entries format=duration,size -of default=nw=1 sortie/film.mp4

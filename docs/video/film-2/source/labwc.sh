#!/usr/bin/env bash
# Compositeur sans écran, sur la carte graphique. Écrit le nom de sa prise dans wl/socket.
F=~/.cache/blinkparty-film
exec env -u DISPLAY -u WAYLAND_DISPLAY WLR_BACKENDS=headless WLR_LIBINPUT_NO_DEVICES=1 WLR_RENDERER=gles2 \
  labwc -C $F/wl -s "bash -c 'echo \$WAYLAND_DISPLAY > $F/wl/${PRISE:-socket}'"

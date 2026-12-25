#!/usr/bin/env bash
# Fabrique les modèles 3D du plateau avec Blender, sans interface, puis les importe dans Godot.
#   modeler.sh                 tous les modèles de outils/blender/modeles/
#   modeler.sh arrosoir quai   seulement ceux-là
# Blender vient de Flathub (org.blender.Blender). Cette version ne voit pas /tmp : tout reste dans le projet.
set -euo pipefail
ICI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PLATEAU="$ICI/../../apps/plateau-godot"
flatpak run org.blender.Blender --background --factory-startup --python-exit-code 1 --python "$ICI/fabriquer.py" -- "$@" 2>&1 \
  | grep -E '^\[atelier\]|Error|error|Traceback|File "|^[A-Za-z]+Error' || true
test "${PIPESTATUS[0]}" -eq 0
"${GODOT:-$HOME/.local/bin/godot}" --headless --path "$PLATEAU" --import >/dev/null 2>&1

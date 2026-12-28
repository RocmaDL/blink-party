"""Repère l’instant de chaque mot dans les répliques d’un ou plusieurs films, avec faster-whisper déjà installé sur ce PC.
Usage : python3 mots.py <id-reperes.json> […]   complète ~/.cache/blinkparty-films/mots.json. Une réplique inchangée n’est pas refaite."""
import json
import os
import subprocess
import sys
from pathlib import Path

import numpy as np

CACHE = Path.home() / ".cache/blinkparty-films"
sortie, signes = CACHE / "mots.json", CACHE / "mots-dates.json"
mots = json.loads(sortie.read_text()) if sortie.exists() else {}
dates = json.loads(signes.read_text()) if signes.exists() else {}
modele = None
for f in sys.argv[1:]:
    for v in json.loads(Path(f).read_text())["voix"]:
        if not v["fichier"]:
            continue
        date = Path(v["fichier"]).stat().st_mtime
        if dates.get(v["cle"]) == date and v["cle"] in mots:
            continue
        if modele is None:
            from faster_whisper import WhisperModel
            puce = os.environ.get("BLINK_WHISPER", "cpu")
            modele = WhisperModel("base", device=puce, compute_type="int8" if puce == "cpu" else "float16", cpu_threads=4, local_files_only=puce == "cpu")
        # Lu par ffmpeg, comme decouper.py : la lecture intégrée de faster-whisper casse avec certaines versions de PyAV.
        son = subprocess.run(["ffmpeg", "-v", "error", "-i", v["fichier"], "-ar", "16000", "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout
        morceaux, _ = modele.transcribe(np.frombuffer(son, np.float32), language="fr", word_timestamps=True, beam_size=3)
        mots[v["cle"]] = [{"mot": m.word.strip(), "debut": round(m.start, 3)} for s in morceaux for m in s.words]
        dates[v["cle"]] = date
        print(v["cle"], ":", " ".join(m["mot"] for m in mots[v["cle"]]))
sortie.write_text(json.dumps(mots, ensure_ascii=False))
signes.write_text(json.dumps(dates))

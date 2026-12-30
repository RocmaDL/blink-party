"""Contrôle un film fini, puis écrit sa durée exacte dans packages/shared/src/presentations.json.
Usage : python3 verifier.py <id> <film.mp4>"""
import json
import re
import subprocess
import sys
from pathlib import Path

film, f = sys.argv[1], Path(sys.argv[2])
fiche = Path(__file__).resolve().parents[3] / "packages/shared/src/presentations.json"
p = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(f)]))
v = next(s for s in p["streams"] if s["codec_type"] == "video")
a = next((s for s in p["streams"] if s["codec_type"] == "audio"), None)
octets, tete = f.stat().st_size, f.read_bytes()
ms = round(int(v["nb_frames"]) * 1000 / 30)  # les images : la durée du conteneur, chaque ffmpeg l’arrondit à sa façon
ebu = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(f), "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr.rsplit("Summary:", 1)[-1]
niveau, crete = float(re.search(r"I:\s+(-?[\d.]+|-inf)", ebu)[1]), float(re.search(r"Peak:\s+(-?[\d.]+|-inf)", ebu)[1])
fautes = [nom for nom, bon in {
    "image h264 yuv420p": (v["codec_name"], v["pix_fmt"]) == ("h264", "yuv420p"),
    "1280 × 720 à 30 i/s": (v["width"], v["height"], v["r_frame_rate"]) == (1280, 720, "30/1"),
    "son AAC": a is not None and a["codec_name"] == "aac",
    "lecture sans attendre la fin du fichier": 0 < tete.find(b"moov") < tete.find(b"mdat"),
    "son aussi long que l’image": a is not None and abs(float(a["duration"]) - float(v["duration"])) < 0.06,
    "4 Mo au plus": octets <= 4_000_000,
}.items() if not bon]
print(f"{film} : {ms / 1000:.2f} s, {octets / 1e6:.2f} Mo, {niveau:.1f} LUFS, crête {crete:.1f} dBTP, {'conforme' if not fautes else 'À REVOIR : ' + ', '.join(fautes)}")
if fautes:
    sys.exit(1)
# La fiche est partagée : on ne change que cette durée, sans toucher au reste du texte.
texte = fiche.read_text()
neuf, n = re.subn(rf'("{re.escape(film)}": \{{[^}}]*?"dureeMs": )\d+', rf"\g<1>{ms}", texte)
if n != 1:
    sys.exit(f"{film} : durée introuvable dans {fiche}")
if neuf != texte:
    fiche.write_text(neuf)

#!/usr/bin/env python3
"""Copie MP3 de chaque son et de chaque réplique de la page, pour Safari : il ne lit l’Ogg (Vorbis, Opus) que depuis la version 18.4.

    python3 outils/son/mp3.py            # ceux qui manquent ou qui ont vieilli
    python3 outils/son/mp3.py --tout     # tous

La page choisit toute seule (`apps/web/src/lib/fichier-son.ts`). Un MP3 commence et finit par un peu de silence : une boucle ferait un trou à
chaque tour. Les boucles sont donc écrites avec 0,1 s de leur fin devant et 0,1 s de leur début derrière, et la page tourne à l’intérieur.
"""
from __future__ import annotations

import json
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

PUBLIC = Path(__file__).resolve().parents[2] / "apps/web/public"
MARGE_S = 0.1


def convertir(ogg: Path, duree_boucle: float | None) -> int:
    filtre = ["-map", "0:a"]
    if duree_boucle:
        filtre = ["-filter_complex", f"[0:a]asplit=3[x][y][z];[x]atrim=start={duree_boucle - MARGE_S:.4f},asetpts=PTS-STARTPTS[a];"
                  f"[z]atrim=end={MARGE_S},asetpts=PTS-STARTPTS[c];[a][y][c]concat=n=3:v=0:a=1[s]", "-map", "[s]"]
    mp3 = ogg.with_suffix(".mp3")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(ogg), *filtre, "-c:a", "libmp3lame", "-q:a", "4", "-map_metadata", "-1", str(mp3)], check=True)
    return mp3.stat().st_size


def main(tout: bool = False) -> None:
    manifeste = json.loads((PUBLIC / "son/manifeste.json").read_text(encoding="utf-8"))
    boucles = {e["fichier"]: e["duree_s"] for e in manifeste.values() if e.get("boucle")}
    oggs = sorted([*(PUBLIC / "son").glob("*.ogg"), *(PUBLIC / "voix").glob("*.ogg")])
    # Un MP3 dont l’original a disparu ne sert plus à personne.
    for mp3 in [*(PUBLIC / "son").glob("*.mp3"), *(PUBLIC / "voix").glob("*.mp3")]:
        if not mp3.with_suffix(".ogg").exists():
            mp3.unlink()
    a_faire = [o for o in oggs if tout or not o.with_suffix(".mp3").exists() or o.with_suffix(".mp3").stat().st_mtime < o.stat().st_mtime]
    with ThreadPoolExecutor(3) as ouvriers:
        poids = sum(ouvriers.map(lambda o: convertir(o, boucles.get(o.name) if o.parent.name == "son" else None), a_faire))
    print(f"[mp3] {len(a_faire)} fichiers écrits sur {len(oggs)}, {poids / 1e6:.1f} Mo")


if __name__ == "__main__":
    main("--tout" in sys.argv)

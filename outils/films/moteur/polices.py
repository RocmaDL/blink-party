"""Tire des polices du jeu les contours des lettres, pour écrire dans les films sans police installée.
Usage : python3 polices.py sortie.json"""
import json, sys
from pathlib import Path
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

POLICES = Path(__file__).resolve().parents[3] / "direction-artistique/system/fonts"
SIGNES = "".join(chr(c) for c in range(32, 127)) + "ÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŒÆàâäçéèêëîïôöùûüœæ’‘“”«»–—−×…·°€\u00a0→←↑↓✓"
VOULUES = {"titre": ("Unbounded-wght.woff2", 800), "titre7": ("Unbounded-wght.woff2", 700), "texte": ("AtkinsonHyperlegibleNext-Roman.woff2", 700), "texte4": ("AtkinsonHyperlegibleNext-Roman.woff2", 400)}

sortie = {}
for nom, (fichier, graisse) in VOULUES.items():
    f = instantiateVariableFont(TTFont(POLICES / fichier), {"wght": graisse})
    jeu, table, u = f.getGlyphSet(), f.getBestCmap(), f["head"].unitsPerEm
    traces = {}
    for c in SIGNES:
        g = table.get(ord(c))
        if g is None:
            continue
        s = SVGPathPen(jeu, ntos=lambda v: f"{v:.0f}")
        jeu[g].draw(s)
        traces[c] = [round(jeu[g].width), s.getCommands()]
    os2 = f["OS/2"]
    sortie[nom] = {"em": u, "capitale": os2.sCapHeight, "x": os2.sxHeight, "signes": traces}
Path(sys.argv[1]).write_text(json.dumps(sortie, ensure_ascii=False, separators=(",", ":")))
print({k: len(v["signes"]) for k, v in sortie.items()})

"""Tire des polices du jeu les contours des lettres, pour écrire dans les films sans police installée : outils/films/lettres.json.
À relancer seulement quand une police du jeu change. Demande fontTools et brotli. Usage : python3 outils/films/moteur/polices.py"""
import json
from pathlib import Path
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

RACINE = Path(__file__).resolve().parents[3]
SIGNES = "".join(chr(c) for c in range(32, 127)) + "ÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŒÆàâäçéèêëîïôöùûüœæ’‘“”«»–—−×…·°€\u00a0→←↑↓"


def tracer(fichier, graisse=None, signes=SIGNES):
    f = TTFont(RACINE / "apps/web/src/styles/fonts" / fichier)
    if graisse:
        f = instantiateVariableFont(f, {"wght": graisse})
    jeu, table = f.getGlyphSet(), f.getBestCmap()
    e = 1000 / f["head"].unitsPerEm   # Grandstander est dessinée sur 2000
    traces = {}
    for c in sorted(signes):
        g = table.get(ord(c))
        if g is None:
            continue
        s = SVGPathPen(jeu, ntos=lambda v: f"{v:.0f}")
        jeu[g].draw(TransformPen(s, (e, 0, 0, e, 0, 0)))
        traces[c] = [round(jeu[g].width * e), s.getCommands()]
    return {"em": 1000, "capitale": round(f["OS/2"].sCapHeight * e), "x": round(f["OS/2"].sxHeight * e), "signes": traces}


sortie = {"titre": tracer("BlinkTitre.woff2"), "texte": tracer("WinkySans-jeu.woff2", 800), "texte4": tracer("WinkySans-jeu.woff2", 500)}
# Comme à l’écran (apps/web/src/styles/polices.css) : + − × viennent de Grandstander.
sortie["titre"]["signes"] |= tracer("Grandstander-signes.woff2", 800, "+−×")["signes"]
sortie["texte"]["signes"] |= tracer("Grandstander-signes.woff2", 800, "+−×")["signes"]
sortie["texte4"]["signes"] |= tracer("Grandstander-signes.woff2", 500, "+−×")["signes"]
(RACINE / "outils/films/lettres.json").write_text(json.dumps(sortie, ensure_ascii=False, separators=(",", ":")) + "\n")
print({k: len(v["signes"]) for k, v in sortie.items()})

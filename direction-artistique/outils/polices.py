#!/usr/bin/env python3
"""Fabrique les polices du jeu à partir des fichiers officiels de Google Fonts (licence SIL OFL 1.1).

  python3 -I direction-artistique/outils/polices.py LilitaOne-Regular.ttf WinkySans[wght].ttf Grandstander[wght].ttf <dossier de sortie>

Demande fontTools et brotli. Écrit BlinkTitre.woff2, WinkySans-jeu.woff2 et Grandstander-signes.woff2.

- Lilita One (tout ce qui est court) : son nom est réservé par sa licence, une version modifiée doit en porter un autre : « Blink Titre ».
  Un peu agrandie (capitales à 0,73 du corps), chiffres à largeur fixe ajoutés sous `tnum`, espace un peu élargie (« 1 150 » se lisait
  « 1150 ») et espaces insécables, qu’elle n’a pas. Ses signes + − × sont maigres à côté de ses chiffres : ils viennent de Grandstander.

- Winky Sans dessine par défaut des chiffres « à l’ancienne », qui montent et descendent. Ses chiffres alignés existent
  (option `case`) : ils passent par défaut, avec un peu d’air, et une version à largeur fixe s’ajoute sous `tnum`,
  pour les compteurs qui défilent.
- Ses signes + − × sont maigres à côté d’un chiffre gras : ils viennent de Grandstander, avec un peu d’air (« +15 » se collait).
"""

import sys
from copy import deepcopy

from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphComponent
from fontTools.ttLib.tables.TupleVariation import TupleVariation

CHIFFRES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"]
SIGNES = [0x2B, 0x2212, 0xD7]
# Latin de base, latin 1 et étendu A (pseudos), ponctuation française, flèches, euro.
LATIN = [*range(0x20, 0x7F), *range(0xA0, 0x180), 0x192, 0x218, 0x219, 0x21A, 0x21B, *range(0x2010, 0x2016), *range(0x2018, 0x201F),
         0x2020, 0x2022, 0x2026, 0x202F, 0x2030, 0x2032, 0x2033, 0x2039, 0x203A, 0x2044, 0x20AC, 0x2122, *range(0x2190, 0x2194), 0x2248, 0x2260, 0x2264, 0x2265]
AIR = 24          # espace ajouté autour de chaque chiffre (millièmes de cadratin)
LARGE_FIXE = 16   # largeur fixe : celle du « 4 », le plus large, plus ceci
TITRE_CADRATIN = 960        # au lieu de 1000 : tout grandit de 4 %
TITRE_LIGNE = (950, -246)   # au-dessus et au-dessous de la ligne : le milieu tombe au milieu des capitales
TITRE_CHIFFRE = 600         # largeur fixe d’un chiffre : celle du « 4 »
TITRE_ZERO = 0.92           # le « 0 », seul plus large, se resserre d’autant : à sa largeur, tous les scores s’écartaient
TITRE_ESPACE = 215
TITRE_FINE = 165            # l’espace fine des milliers : « 1 150 » reste un seul nombre
AIR_SIGNE = 60    # de chaque côté d’un signe de Grandstander, dessinée sur 2000


def decouper(police, points, sortie):
    o = Options()
    o.flavor = "woff2"
    o.layout_features = ["*"]
    o.name_IDs = ["*"]
    o.notdef_outline = True
    o.hinting = False
    o.glyph_names = False
    s = Subsetter(o)
    s.populate(unicodes=points)
    s.subset(police)
    police.flavor = "woff2"
    police.save(sortie)


def regions(police, nom):
    """Écart de largeur d’un glyphe dans chaque région de l’axe de graisse."""
    points = police["gvar"].variations.get(nom, [])
    res = {}
    for v in points:
        droite = v.coordinates[-3] or (0, 0)
        gauche = v.coordinates[-4] or (0, 0)
        res[tuple(sorted(v.axes.items()))] = (v.axes, droite[0] - gauche[0])
    return res


def chiffres_du_jeu(police):
    glyf, hmtx, gvar = police["glyf"], police["hmtx"], police["gvar"]
    if "HVAR" in police:
        del police["HVAR"]    # les largeurs viennent alors de gvar, seule table à tenir à jour ici
    for nom in CHIFFRES:
        g = glyf[f"{nom}.lf"]
        if g.isComposite():
            for c in g.components:
                c.x += AIR // 2
        else:
            g.coordinates.translate((AIR // 2, 0))
        g.recalcBounds(glyf)
        hmtx[f"{nom}.lf"] = (hmtx[f"{nom}.lf"][0] + AIR, g.xMin)
    fixe = hmtx["four.lf"][0] + LARGE_FIXE
    modele = regions(police, "four.lf")
    ordre = list(police.getGlyphOrder())
    for nom in CHIFFRES:
        source, cible = f"{nom}.lf", f"{nom}.tf"
        c = GlyphComponent()
        c.glyphName, c.x, c.y, c.flags = source, round((fixe - hmtx[source][0]) / 2), 0, 0x4
        g = Glyph()
        g.numberOfContours = -1
        g.components = [c]
        glyf[cible] = g
        g.recalcBounds(glyf)
        hmtx[cible] = (fixe, g.xMin)
        siennes = regions(police, source)
        gvar.variations[cible] = []
        for cle in {**modele, **siennes}:
            axes = (modele.get(cle) or siennes[cle])[0]
            large = modele.get(cle, (None, 0))[1]
            decale = round((large - siennes.get(cle, (None, 0))[1]) / 2)
            gvar.variations[cible].append(TupleVariation(deepcopy(axes), [(decale, 0), (0, 0), (large, 0), (0, 0), (0, 0)]))
        ordre.append(cible)
    police.setGlyphOrder(ordre)
    for table in police["cmap"].tables:
        for i, nom in enumerate(CHIFFRES):
            if table.isUnicode():
                table.cmap[0x30 + i] = f"{nom}.lf"
    regles = "\n".join(f"  sub {n}.lf by {n}.tf;" for n in CHIFFRES)
    addOpenTypeFeaturesFromString(police, f"feature tnum {{\n{regles}\n}} tnum;", tables=["GSUB"])


def titres(police):
    haut, bas = TITRE_LIGNE
    h, o = police["hhea"], police["OS/2"]
    police["head"].unitsPerEm = TITRE_CADRATIN
    h.ascent = o.sTypoAscender = o.usWinAscent = haut
    h.descent = o.sTypoDescender = bas
    o.usWinDescent = -bas
    h.lineGap = o.sTypoLineGap = 0
    glyphes, noms, hmtx, ordre = police.getGlyphSet(), police.getBestCmap(), police["hmtx"], list(police.getGlyphOrder())
    regles = []
    for c in "0123456789":
        source, cible = noms[ord(c)], f"chiffre{c}.tf"
        bords = BoundsPen(glyphes)
        glyphes[source].draw(bords)
        large = TITRE_ZERO if c == "0" else 1
        gauche, droite = bords.bounds[0] * large, bords.bounds[2] * large
        decale = round((TITRE_CHIFFRE - (droite - gauche)) / 2 - gauche)
        crayon = TTGlyphPen(None)
        glyphes[source].draw(TransformPen(crayon, (large, 0, 0, 1, decale, 0)))
        police["glyf"].glyphs[cible] = crayon.glyph()
        hmtx.metrics[cible] = (TITRE_CHIFFRE, round(gauche + decale))
        ordre.append(cible)
        regles.append(f"  sub {source} by {cible};")
    police["glyf"].glyphs["fine"] = TTGlyphPen(None).glyph()
    hmtx.metrics["fine"] = (TITRE_FINE, 0)
    ordre.append("fine")
    police.setGlyphOrder(ordre)
    police["glyf"].glyphOrder = ordre
    espace = noms[0x20]
    hmtx.metrics[espace] = (TITRE_ESPACE, 0)
    for table in police["cmap"].tables:
        if table.isUnicode():
            table.cmap[0xA0] = espace
            table.cmap[0x202F] = "fine"
    for i, nom in {1: "Blink Titre", 3: "Blink Titre, d’après Lilita One", 4: "Blink Titre", 6: "BlinkTitre"}.items():
        police["name"].setName(nom, i, 3, 1, 0x409)
    police["name"].removeNames(platformID=1)
    addOpenTypeFeaturesFromString(police, "feature tnum {\n" + "\n".join(regles) + "\n} tnum;", tables=["GSUB"])


def aerer(police):
    glyf, hmtx, noms = police["glyf"], police["hmtx"], police.getBestCmap()
    for c in SIGNES:
        g = glyf[noms[c]]
        g.coordinates.translate((AIR_SIGNE, 0))
        g.recalcBounds(glyf)
        hmtx[noms[c]] = (hmtx[noms[c]][0] + 2 * AIR_SIGNE, g.xMin)


def principal(lilita, winky, grandstander, dossier):
    t = TTFont(lilita)
    titres(t)
    decouper(t, [c for c in LATIN if c not in SIGNES], f"{dossier}/BlinkTitre.woff2")
    # Les options d’origine sont perdues (une seule table GSUB peut être écrite) : ni ligatures ni variantes ne servent au jeu.
    w = TTFont(winky)
    chiffres_du_jeu(w)
    decouper(w, [c for c in LATIN if c not in SIGNES], f"{dossier}/WinkySans-jeu.woff2")
    g = TTFont(grandstander)
    aerer(g)
    decouper(g, SIGNES, f"{dossier}/Grandstander-signes.woff2")


if __name__ == "__main__":
    if len(sys.argv) != 5:
        sys.exit(__doc__)
    principal(*sys.argv[1:])

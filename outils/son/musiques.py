"""Musiques de Blink Party (do majeur, couleur lydienne) : lobby, plateau et ses couches, podium, ambiance.

Troisième version : les thèmes et les accords de la première, joués par un petit orchestre (voir `instruments.py`,
`batterie.py`), avec une forme en quatre parties : thème, variation, pont, reprise.

Les couches du plateau (un quartier, ou la tension des deux derniers tours) durent huit mesures et tournent sur la musique
principale, qui en dure trente-deux. Règles qui les font tenir ensemble :
- même longueur de temps, à l’échantillon près (`TEMPS_PLATEAU`, divisible par 3 pour rester entière à 32 kHz) ;
- dans une couche, chaque mesure n’emploie que des notes communes à l’accord du thème et à celui du pont.
"""
from __future__ import annotations

import numpy as np

import batterie as bt
import instruments as ins
from mixage import Console
from partition import DO, FA, LAM, MIM, RE7, REM, SOL, SOLSUS, Jeu, octave, voix_dessous
from synth import SR, cloche, filtre, fr, marimba

TEMPS_PLATEAU = 31200  # échantillons par temps : 92,3 temps par minute
TEMPS_LOBBY = 26730    # 107,7
TEMPS_PODIUM = 28800   # 100
TEMPS_COMPTE = 24960   # 115,4
PLACE = (900, -4.0, .75)  # creux des accompagnements là où chante la mélodie
BPM = {"plateau": 60 * SR / TEMPS_PLATEAU, "lobby": 60 * SR / TEMPS_LOBBY, "podium": 60 * SR / TEMPS_PODIUM, "compte": 60 * SR / TEMPS_COMPTE}

ETOILES = ["G6", "A6", "C7", "E6", "D7", "E7"]

# -------------------------------------------------------------- partitions
GRILLE_THEME = [DO, LAM, FA, SOL, DO, MIM, FA, SOLSUS]
GRILLE_PONT = [FA, MIM, REM, SOL, LAM, MIM, RE7, SOLSUS]
GRILLE_PLATEAU = GRILLE_THEME * 2 + GRILLE_PONT + GRILLE_THEME

# le thème du plateau, note pour note celui de la première version
THEME_A = {0: [(0, "E5", 1.5), (2, "G5", .5), (2.5, "A5", 1.5)],
           1: [(0, "G5", 1), (1.5, "E5", 1), (2.5, "C5", 1.5)],
           2: [(0, "A5", 1.5), (2, "C6", 2)],
           3: [(0, "D6", 1), (1.5, "C6", .5), (2, "A5", .5), (3, "G5", 1)],
           4: [(0, "E5", 1), (1, "G5", 1), (2, "C6", 2)],
           5: [(0.5, "A5", 1), (1.5, "G5", 1), (2.5, "E5", 1), (3.5, "D5", .5)],
           6: [(0, "A5", 1), (1, "C6", 1), (2, "D6", 2)],
           7: [(0, "E6", 1), (1.5, "D6", 1), (2.5, "C6", 1.5)]}
THEME_B = {0: [(0, "G5", 1.5), (2, "C6", 2)],
           1: [(0, "E6", 1.5), (2, "D6", .5), (2.5, "C6", 1.5)],
           2: [(0, "C6", 1), (1.5, "A5", 1), (2.5, "B5", 1.5)],
           3: [(0, "D6", 2), (2, "G5", 2)],
           4: [(0.5, "E5", 1), (1.5, "G5", 1), (2.5, "A5", 1.5)],
           5: [(0, "B5", 1.5), (2, "G5", 1), (3, "E5", 1)],
           6: [(0, "F5", 1), (1, "A5", 1), (2, "C6", 1), (3, "E6", 1)],
           7: [(0, "D6", 1.5), (2, "G5", 1), (3, "G5", .5), (3.5, "B5", .5)]}
# le pont développe la signature du jeu : sol, do, mi
THEME_PONT = {0: [(1, "G5", .5), (1.5, "C6", .5), (2, "E6", 2)],
              1: [(0, "D6", 1.5), (2, "B5", 1), (3, "G5", 1)],
              2: [(1, "F5", .5), (1.5, "A5", .5), (2, "D6", 2)],
              3: [(0, "E6", 1), (1, "D6", 1), (2, "B5", 1.5)],
              4: [(1, "C6", .5), (1.5, "E6", .5), (2, "G6", 2)],
              5: [(0, "E6", 1.5), (2, "D6", 1), (3, "B5", 1)],
              6: [(0, "C6", 1), (1, "A5", 1), (2, "F#5", 1), (3, "A5", 1)],
              7: [(0, "G5", 2.5), (3, "G5", .5), (3.5, "D5", .5)]}
CONTRECHANT = {0: [(0, "E4", 2), (2, "G4", 2)], 1: [(0, "A4", 3), (3, "G4", 1)], 2: [(0, "F4", 2), (2, "A4", 2)],
               3: [(0, "B4", 2), (2, "A4", 1), (3, "G4", 1)], 4: [(0, "G4", 2), (2, "E4", 2)],
               5: [(0, "G4", 2), (2, "B4", 2)], 6: [(0, "C5", 2), (2, "A4", 2)], 7: [(0, "C5", 3), (3, "B4", .9)]}

COMPTAGES = ([(0, 1.35, .62), (1.5, .45, .44), (2.75, 1.1, .50)], [(0, 2.2, .60), (2.5, 1.3, .46)],
             [(0, .9, .60), (1.75, .5, .46), (2.5, 1.35, .50)], [(0.5, 1.3, .52), (2.5, .45, .44), (3.25, .7, .46)])


def _graine(rng) -> int:
    return int(rng.integers(1 << 30))


def _joindre(theme, debut):
    return {debut + b: n for b, n in theme.items()}


def musique_plateau(rng, partition_seule=False):
    """Trente-deux mesures : thème au marimba, variation à la flûte, pont, reprise à tout l’orchestre."""
    c = Console(32 * 4 * TEMPS_PLATEAU, True, _graine(rng), TEMPS_PLATEAU / SR)
    j = Jeu(c, rng, GRILLE_PLATEAU, 0.575)
    c.piste("theme", -17.5, bas=170, piece=.16, salle=.12, echo=.05, comp=.6, cloches=((2600, 1.5, .8),))
    c.piste("lame", -27, bas=200, salle=.26, echo=.10, largeur=1.3)
    c.piste("flute", -17.5, bas=220, haut=9000, piece=.10, salle=.24, echo=.08, comp=.8)
    c.piste("violons", -30, bas=170, haut=7500, salle=.32, largeur=1.25, pompe=.8, cloches=(PLACE,))
    c.piste("nappe", -31, bas=150, haut=5200, salle=.22, largeur=1.5, pompe=1.6, cloches=(PLACE,))
    c.piste("claviers", -26, bas=130, piece=.14, salle=.12, chaleur=.35, comp=.7, largeur=1.25, pompe=.8, cloches=((300, 1.0, .5), PLACE))
    c.piste("guitare", -30, bas=130, piece=.18, salle=.10, comp=.8, largeur=1.35, cloches=((3400, 2, .7), PLACE))
    c.piste("basse", -23.5, bas=38, haut=3800, piece=.03, chaleur=.55, comp=1.6, pompe=1.8, cloches=((220, 2.0, .7),))
    c.piste("caisse", -24.5, bas=42, piece=.05, chaleur=.4)
    c.piste("claire", -27.5, bas=140, piece=.24, salle=.06, comp=.6)
    c.piste("metal", -35.5, bas=3500, piece=.12, largeur=1.2)
    c.piste("oeuf", -35, bas=2500, piece=.16, largeur=1.2)
    c.piste("mains", -32, bas=180, piece=.26, salle=.08)
    c.piste("cymbales", -33, bas=500, salle=.20, largeur=1.2)
    c.piste("etoiles", -32, bas=700, salle=.42, echo=.34, largeur=1.4)

    parties = [(0, .74), (8, .92), (16, .74), (24, 1.0)]
    for debut, niveau in parties:
        j.niveau = niveau
        p = debut // 8
        for b in range(debut, debut + 8):
            a = GRILLE_PLATEAU[b]
            m = b - debut
            # claviers : un accompagnement différent d’une mesure à l’autre
            if p == 2:  # pont : arpèges montants
                for k, (t, i) in enumerate(((0, 0), (.5, 1), (1, 2), (1.5, 3), (2, 2), (2.5, 3), (3, 1), (3.5, 2))):
                    j.note("claviers", ins.piano_electrique, b, t, a.clavier[i], 1.1, .50 + .08 * (k == 0), pan=-.35 + .23 * i)
            else:
                for t, d, v in COMPTAGES[(m + (m // 4) + p) % 4]:
                    j.accord("claviers", ins.piano_electrique, b, t, a.clavier, d, v, etale=.45, egrene=9 if t % 1 else 14)
            # basse
            if p == 0:
                motif = [(0, 0, 1.4, .82), (2.5, 2 if m % 2 else 0, .6, .60), (3.5, ">", .42, .58)] if m % 4 != 3 else \
                        [(0, 0, 1.0, .82), (1.5, 1, .45, .60), (2.5, 0, .5, .66), (3.5, ">", .42, .60)]
            elif p == 2:
                motif = [(0, 0, 2.8, .74), (3.5, ">", .42, .52)] if m < 4 else [(0, 0, 1.6, .78), (2, 1, 1.2, .62), (3.5, ">", .42, .56)]
            else:
                motif = [[(0, 0, .85, .86), (1.5, 2, .4, .62), (2.5, 0, .55, .72), (3.25, 1, .2, .48), (3.5, ">", .42, .62)],
                         [(0, 0, 1.2, .86), (1.75, 1, .2, .46), (2, 2, .45, .66), (2.5, 0, .8, .72), (3.5, ">", .42, .62)]][m % 2]
            j.basse(ins.basse, b, motif)
            # nappe d’archets : discrète au thème, présente ensuite
            if p > 0 or m >= 4:
                for k, nom in enumerate(a.cordes[1:]):
                    j.note("nappe", ins.cordes, b, 0, nom, 3.95, .34 if p == 0 else .55, pan=-.4 + .4 * k, ecart=12, att=.45, rel=.7, voix=3)
            # guitare en croches aux doigts, variation et reprise
            if p in (1, 3):
                ordre = [(0, 0), (.5, 2), (.75, 3), (1.5, 1), (2, 2), (2.5, 3), (2.75, 1), (3.5, 2)] if m % 2 == 0 else \
                        [(0, 1), (.5, 3), (1, 2), (1.75, 3), (2.25, 0), (2.5, 2), (3, 3), (3.5, 1)]
                for t, i in ordre:
                    j.note("guitare", ins.guitare, b, t, a.clavier[i], .9, .46 + .14 * (t % 1 == 0), pan=.55, ecart=7)

    # ---- mélodies
    j.niveau = .92
    for b, notes in {**_joindre(THEME_A, 0), **_joindre(THEME_A, 24)}.items():
        plein = b >= 24
        for t, nom, d in notes:
            v = .76 + .08 * (d >= 1.5) + .10 * plein
            j.note("theme", ins.marimba, b, t, nom, d, v, pan=.10, ecart=6, dur=.55)
            if d >= 1:
                j.note("lame", ins.vibraphone, b, t, octave(nom, -1) if not plein else nom, d, .50, pan=-.25, ecart=6, retard=6)
            if plein:
                j.note("theme", ins.marimba, b, t, voix_dessous(nom, GRILLE_PLATEAU[b]), d, .36, pan=-.35, ecart=8, retard=5, dur=.4)
        if plein:   # la flûte double le marimba : la reprise est le sommet du morceau
            j.phrase("flute", ins.flute, b, notes, .66, pan=.18, retard=4)
        if plein and b in (24, 28):   # petite note avant la première
            j.note("theme", ins.marimba, b, -.12, "D5", .1, .40, pan=.10)
    for b, notes in _joindre(THEME_B, 8).items():
        for t, nom, d in notes:
            j.note("theme", ins.marimba, b, t, octave(nom, -1), d, .36, pan=-.35, ecart=7, dur=.4)
        j.phrase("flute", ins.flute, b, notes, .80, pan=.14)
    for b, notes in _joindre(THEME_PONT, 16).items():
        j.phrase("flute", ins.flute, b, notes, .72, pan=.14)
        if b % 2:
            for t, nom, d in notes[:2]:
                j.note("lame", ins.vibraphone, b, t, octave(nom, -1), d + .5, .45, pan=-.3)
    j.niveau = 1.0
    for b, notes in {**_joindre(CONTRECHANT, 8), **_joindre(CONTRECHANT, 24)}.items():
        j.phrase("violons", ins.violons, b, notes, .55 if b < 24 else .62, pan=-.2)
    # réponses de petites cloches dans les silences de la mélodie
    for b, t, noms in ((3, 2.5, ("E6", "A6")), (7, 3.0, ("G6", "A6", "C7")), (11, 3.0, ("B6", "D7")), (16, 0, ("C7",)), (17, 3.5, ("E7",)),
                       (18, 0, ("A6",)), (20, 0, ("E7",)), (22, 2.5, ("C7", "A6", "F#6")), (24, 0, ("G6", "C7", "E7")), (27, 1.75, ("E7", "D7")),
                       (30, 3.0, ("E6", "A6", "C7")), (31, 1.0, ("G6",))):
        for k, nom in enumerate(noms):
            j.note("etoiles", ins.celesta, b, t + k * .25, nom, .8, .58 - .06 * k, pan=rng.uniform(-.7, .7), ecart=9)

    # ---- rythme
    for b in range(32):
        p, m = b // 8, b % 8
        j.niveau = (.76, .94, .74, 1.0)[p]
        dernier = m == 7
        if p == 0:
            j.rythme("caisse", bt.grosse_caisse, b, "9.........6....." if m % 2 == 0 else "9......4..6.....", .85)
            j.rythme("claire", bt.baguette, b, "....6.......7...", .85, pan=-.18, retard=6)
            j.rythme("oeuf", bt.oeuf, b, "6.4.7.4.6.4.7.45" if m > 1 else "5.3.6.3.5.3.6.3.", 1, pan=.45, ecart=6)
            if m >= 4:
                j.rythme("mains", bt.bongo, b, "...3..4.....4.3.", .8, pan=-.5, ecart=7)
                j.rythme("mains", bt.bongo, b, ".......4..5....3", .8, pan=-.42, ecart=7, aigu=True)
        elif p == 1:
            j.rythme("caisse", bt.grosse_caisse, b, "9.....4...8....." if m % 2 == 0 else "9......5..8..3..", .92)
            j.rythme("claire", bt.balais, b, "....8..2.2..8..3" if not dernier else "....8..2.2..8.56", .95, pan=-.08, retard=7)
            j.rythme("metal", bt.charleston, b, "7.4.6.4.7.4.6.44", .9, pan=.38, ecart=4)
            j.rythme("oeuf", bt.oeuf, b, "4353435343534353", .9, pan=-.5, ecart=6)
        elif p == 2:
            j.rythme("claire", bt.claquement, b, "....7.......7...", .9, pan=-.12, retard=4)
            if m % 4 == 0:
                j.coup("etoiles", bt.triangle(rng, .55), b, 0, pan=.5)
            if m >= 4:
                j.rythme("caisse", bt.grosse_caisse, b, "7.........5.....", .85)
                j.rythme("mains", bt.bongo, b, "5..3..4..3..5.3.", .9, pan=-.45, ecart=7)
                j.rythme("mains", bt.bongo, b, "..4..4.5..4..4.5", .9, pan=-.35, ecart=7, aigu=True)
                j.rythme("oeuf", bt.oeuf, b, "4.3.5.3.4.3.5.3.", .9, pan=.5, ecart=6)
        else:
            j.rythme("caisse", bt.grosse_caisse, b, "9..4..5...8..4.." if m % 2 == 0 else "9......5..8...4.", 1)
            j.rythme("claire", bt.balais, b, "....9..2.3..9..3" if not dernier else "....9..3.45678..", 1, pan=-.08, retard=6)
            j.rythme("metal", bt.charleston, b, "8.5.7.5.8.5.7.55", 1, pan=.38, ecart=4)
            j.rythme("oeuf", bt.oeuf, b, "5353535353535353", .9, pan=-.5, ecart=6)
            j.rythme("mains", bt.tambourin, b, "....7.......7...", .9, pan=.30, retard=5)
            if m % 2:
                j.rythme("metal", bt.charleston, b, "..............7.", .8, pan=.38, ouvert=True)
    for k, (t, f) in enumerate(((2.0, 147), (2.5, 147), (3.0, 110), (3.25, 110), (3.5, 82))):
        j.coup("mains", bt.tom(rng, .5 + .08 * k, f), 31, t, 1.3, pan=-.5 + .22 * k)
    j.coup("cymbales", bt.montee_cymbale(rng, 4 * j.sb, 1.0), 23, 0)
    j.coup("cymbales", bt.crash(rng, .75), 24, 0, pan=.2)
    j.coup("cymbales", bt.montee_cymbale(rng, 2 * j.sb, .7), 7, 2)
    j.coup("cymbales", bt.ride(rng, .8), 8, 0, 1.4, pan=.35)
    if partition_seule:
        return j
    return c.mixer(piece=(.42, .006), salle=(1.75, .024), echo=(.75, .36))


# ------------------------------------------------------ couches du plateau
def _couche(rng, balance=0.575):
    c = Console(8 * 4 * TEMPS_PLATEAU, True, _graine(rng), TEMPS_PLATEAU / SR)
    return c, Jeu(c, rng, GRILLE_THEME, balance)


def couche_potager(rng, partition_seule=False):
    """Potager : kalimba et cordes pincées, petits bois. Ça pousse, ça gratte la terre."""
    c, j = _couche(rng)
    c.piste("kalimba", -24, bas=200, piece=.2, salle=.14, echo=.14, largeur=1.3, comp=.4)
    c.piste("pizz", -27, bas=120, piece=.24, salle=.10, largeur=1.2)
    c.piste("bois", -31, bas=300, piece=.22)
    motifs = [("C5", "E5", "G5", "E5", "A5", "G5"), ("E5", "G5", "B5", "G5", "D5", "E5"), ("C5", "A5", "F5", "A5", "C6", "A5"),
              ("D5", "G5", "B5", "A5", "E5", "D5"), ("E5", "G5", "C6", "G5", "E5", "D5"), ("E5", "B5", "G5", "D5", "G5", "E5"),
              ("A5", "C6", "E6", "C6", "A5", "E5"), ("D5", "G5", "A5", "C6", "A5", "G5")]
    for b in range(8):
        for k, (t, nom) in enumerate(zip((0, .75, 1.5, 2.25, 2.75, 3.5), motifs[b])):
            j.note("kalimba", ins.kalimba, b, t, nom, .8, .78 if k % 3 == 0 else .58, pan=-.35 + .14 * k, ecart=6)
        a = GRILLE_THEME[b]
        commun = {0: ("C3", "G3"), 1: ("E3", "G3"), 2: ("A3", "C4"), 3: ("G3", "D3"), 4: ("C3", "E3"), 5: ("E3", "B3"), 6: ("A3", "E3"), 7: ("G3", "D3")}[b]
        for t, i, v in ((.5, 0, .55), (1, 1, .62), (2, 0, .66), (2.5, 1, .5), (3, 1, .6)):
            j.note("pizz", ins.pizz, b, t, commun[i], .4, v, pan=.4)
        j.rythme("bois", bt.bois, b, "3..5..3.4..5.3..", .8, pan=.55, ecart=6, f=1250 if a in (DO, FA) else 1420)
        if b % 4 == 3:
            j.rythme("bois", bt.bois, b, "............5.67", .8, pan=-.5, f=980)
    return j if partition_seule else c.mixer(salle=(1.4, .02))


def couche_verger(rng, partition_seule=False):
    """Verger : guitare nylon en arpèges, flûte qui répond en fin de phrase, feuilles qui bruissent."""
    c, j = _couche(rng)
    c.piste("guitare", -24, bas=110, piece=.18, salle=.16, comp=.7, largeur=1.35, cloches=((2800, 2, .8),))
    c.piste("flute", -27, bas=250, salle=.38, echo=.22)
    c.piste("feuilles", -36, bas=2500, salle=.2, largeur=1.5)
    arp = [("C4", "G4", "E5", "G4"), ("E4", "G4", "D5", "B4"), ("A3", "F4", "C5", "A4"), ("G3", "D4", "B4", "E4"),
           ("C4", "E4", "B4", "G4"), ("E4", "B4", "G5", "D5"), ("A3", "E4", "C5", "E5"), ("G3", "D4", "A4", "C5")]
    for b in range(8):
        for k in range(16):
            if k in (3, 11) and b % 2:
                continue
            nom = arp[b][(0, 1, 2, 3, 1, 2, 3, 2)[k % 8]]
            j.note("guitare", ins.guitare, b, k / 4, nom, .7, (.70 if k % 8 == 0 else .56 if k % 4 == 0 else .42), pan=-.45 + .3 * (k % 4) / 3, ecart=6)
        j.rythme("feuilles", bt.oeuf, b, "..4...5...4...55", .8, pan=.6, ecart=12, long=True)
    j.phrase("flute", ins.flute, 1, [(2.5, "D5", .5), (3, "E5", .5), (3.5, "G5", .5)], .55, pan=.5)
    j.phrase("flute", ins.flute, 3, [(1.5, "G5", .5), (2, "A5", .5), (2.5, "B5", 1.4)], .60, pan=.5)
    j.phrase("flute", ins.flute, 5, [(2, "B5", .5), (2.5, "A5", .5), (3, "G5", 1)], .55, pan=.5)
    j.phrase("flute", ins.flute, 7, [(1, "A5", .5), (1.5, "G5", .5), (2, "D5", 1.8)], .55, pan=.5)
    return j if partition_seule else c.mixer(salle=(1.6, .022))


def couche_port(rng, partition_seule=False):
    """Port : accordéon à contretemps, cloche de bouée, cordage qui grince en rythme."""
    c, j = _couche(rng, .60)
    c.piste("accordeon", -24.5, bas=190, haut=7000, piece=.18, salle=.16, comp=.6, largeur=1.2)
    c.piste("bouee", -30, bas=250, salle=.45, echo=.18)
    c.piste("bois", -32, bas=200, piece=.25)
    acc = [("G4", "C5", "E5"), ("G4", "B4", "E5"), ("A4", "C5", "F5"), ("G4", "B4", "D5"), ("G4", "C5", "E5"), ("G4", "B4", "D5"),
           ("A4", "C5", "E5"), ("G4", "C5", "D5")]
    chant = {1: [(2.5, "G5", .5), (3, "A5", .45), (3.5, "B5", .5)], 3: [(2.5, "D5", .5), (3, "E5", .45), (3.5, "G5", .5)],
             5: [(2, "B5", .5), (2.5, "A5", .45), (3, "G5", .9)], 7: [(2, "C6", .5), (2.5, "A5", .45), (3, "G5", .9)]}
    for b in range(8):
        for t, d, v in ((.5, .30, .62), (1.5, .30, .70), (2.5, .30, .60), (3.5, .30, .66)) if b not in chant else ((.5, .30, .62), (1.5, .30, .68)):
            j.accord("accordeon", ins.accordeon, b, t, acc[b], d, v * .8, pan=-.3, etale=.2, egrene=3)
        for t, nom, d in chant.get(b, ()):
            j.note("accordeon", ins.accordeon, b, t, nom, d, .72, pan=-.05, att=.03)
        j.rythme("bois", bt.bongo, b, "6.......5..3....", .7, pan=.45)
        j.rythme("bois", bt.bois, b, "......4.......4.", .7, pan=.5, f=820)
        if b % 2 == 0:
            j.note("bouee", ins.vibraphone, b, 0, {0: "G5", 2: "A5", 4: "E5", 6: "A5"}[b], 2.4, .5, pan=.6)
            j.note("bouee", ins.vibraphone, b, 1.02, {0: "E5", 2: "C5", 4: "G5", 6: "E5"}[b], 2.4, .35, pan=.6)
    return j if partition_seule else c.mixer(salle=(1.5, .02))


def couche_observatoire(rng, partition_seule=False):
    """Observatoire : verre frotté, célesta en étoiles filantes, et une onde qui glisse."""
    c, j = _couche(rng, .5)
    c.piste("celesta", -26, bas=400, salle=.42, echo=.42, largeur=1.4)
    c.piste("verre", -28.5, bas=220, salle=.35, largeur=1.4)
    c.piste("onde", -27.5, bas=220, haut=6000, salle=.40, echo=.20)
    nappe = [("C5", "G5"), ("E5", "B5"), ("A4", "C5"), ("D5", "B5"), ("E5", "G5"), ("D5", "G5"), ("C5", "E5"), ("D5", "A5")]
    etoiles = [("G5", "C6", "E6", "G6"), ("B5", "E6", "G6", "D7"), ("A5", "C6", "F6", "A6"), ("B5", "D6", "G6", "A6"),
               ("G5", "B5", "E6", "C7"), ("B5", "D6", "G6", "E6"), ("C6", "E6", "A6", "C7"), ("A5", "D6", "G6", "C7")]
    for b in range(8):
        for k, nom in enumerate(nappe[b]):
            j.note("verre", ins.verre, b, 0, nom, 3.6, .5, pan=-.3 + .6 * k, ecart=10, att=.9, rel=1.4)
        depart = 0.0 if b % 2 == 0 else 1.5
        for k, nom in enumerate(etoiles[b] if b % 4 != 3 else etoiles[b] + etoiles[b][::-1][1:]):
            j.note("celesta", ins.celesta, b, depart + k * .25, nom, .7, .62 - .05 * k, pan=-.6 + .3 * (k % 5), ecart=6)
    j.phrase("onde", ins.siffleur, 1, [(3, "E5", 1), (4, "A5", 2.5)], .5, pan=-.35)
    j.phrase("onde", ins.siffleur, 3, [(2.5, "G5", 1.5), (4, "E5", 3)], .5, pan=-.35)
    j.phrase("onde", ins.siffleur, 5, [(3, "D5", 1), (4, "E5", 1), (5, "A5", 2.5)], .5, pan=-.35)
    return j if partition_seule else c.mixer(salle=(2.4, .03), echo=(.75, .5))


def couche_tension(rng, partition_seule=False):
    """Deux derniers tours : horloge, cordes serrées, basse et toms qui poussent. Le thème continue par-dessus."""
    c, j = _couche(rng, .53)
    c.piste("horloge", -27, bas=500, piece=.20)
    c.piste("serrees", -25, bas=140, haut=7000, piece=.18, salle=.18, largeur=1.3, comp=.6)
    c.piste("graves", -25, bas=45, haut=2500, piece=.05, chaleur=.6, comp=1.2, cloches=((180, 2, .6),))
    c.piste("toms", -26, bas=60, piece=.20, salle=.08, comp=.6)
    c.piste("oeuf", -32, bas=2500, piece=.12, largeur=1.2)
    c.piste("souffle", -33, bas=500, salle=.2)
    ost = [("C4", "G4"), ("E4", "G4"), ("A3", "C4"), ("G3", "D4"), ("C4", "E4"), ("E4", "B4"), ("A3", "E4"), ("G3", "D4")]
    for b in range(8):
        monte = .72 + .28 * (b % 4) / 3
        j.niveau = monte
        for k in range(8):
            bas, haut = ost[b]
            nom = haut if k in (3, 6) else bas
            for ec in (0, 1):  # deux pupitres, l’octave du dessus plus discrète
                j.note("serrees", ins.pizz if k % 2 else ins.cordes, b, k / 2, octave(nom, ec), .26, (.80 if k % 4 == 0 else .62) * (1 - .3 * ec),
                       pan=-.35 + .7 * ec, ecart=5, **({} if k % 2 else dict(att=.02, rel=.07, voix=3, clair=.8)))
        fond = {0: "C2", 1: "E2", 2: "A2", 3: "G2", 4: "C2", 5: "E2", 6: "A2", 7: "G2"}[b]
        for k in range(8):
            j.note("graves", ins.basse, b, k / 2, fond, .32, .78 if k in (0, 3, 6) else .52, ecart=3)
        j.rythme("horloge", lambda r, v: bt.horloge(r, True, v), b, "7.......7.......", .9, pan=-.25, ecart=1.5)
        j.rythme("horloge", lambda r, v: bt.horloge(r, False, v), b, "....6.......6...", .9, pan=.25, ecart=1.5)
        j.rythme("oeuf", bt.oeuf, b, "7454745474547454", .9, pan=.4, ecart=5)
        j.rythme("toms", bt.tom, b, "8.....6...7....." if b % 4 != 3 else "8.....6...7.5678", .85, pan=-.2, f0=98)
        j.rythme("toms", bt.tom, b, "...5.....4....5." if b % 4 != 3 else "...5.....4......", .75, pan=.35, f0=147)
    j.niveau = 1
    for b in (3, 7):
        j.coup("souffle", bt.montee_cymbale(rng, 4 * j.sb, .9), b, 0)
    return j if partition_seule else c.mixer(salle=(1.2, .018))


# ----------------------------------------------------------- Compte juste
GRILLE_COMPTE = ([LAM, LAM, REM, MIM, LAM, FA, RE7, MIM] * 2 + [FA, SOL, MIM, LAM, REM, SOL, RE7, MIM]
                 + [LAM, LAM, REM, MIM, LAM, FA, RE7, MIM])
# le thème compte : une note, puis deux, puis trois, puis quatre
THEME_COMPTE = {0: [(0, "A4", 1.0)],
                1: [(0, "C5", .8), (1, "E5", 1.0)],
                2: [(0, "F5", .8), (1, "E5", .8), (2, "D5", 1.0)],
                3: [(0, "E5", .8), (1, "G5", .8), (2, "B5", .8), (3, "G5", .8)],
                4: [(0, "A5", 1.0), (2.5, "E5", .4), (3, "G5", .8)],
                5: [(0, "A5", .8), (1, "G5", .4), (1.5, "F5", .4), (2, "E5", 1.0)],
                6: [(0, "F#5", .8), (1, "A5", .8), (2, "C6", .8), (3, "A5", .8)],
                7: [(0, "B5", 1.0), (2, "G5", .4), (2.5, "E5", 1.0)]}
PONT_COMPTE = {0: [(0, "C6", 1.5), (2, "A5", 1.5)], 1: [(0, "B5", 1.5), (2, "D6", 1.5)], 2: [(0, "B5", 1.5), (2, "G5", 1.5)],
               3: [(0, "A5", 2.5)], 4: [(0, "A5", 1.5), (2, "F5", 1.5)], 5: [(0, "G5", 1.5), (2, "B5", 1.5)],
               6: [(0, "A5", 1.5), (2, "F#5", 1.5)], 7: [(0, "G5", 1.0), (2, "B5", 1.5)]}


def musique_compte_juste(rng, partition_seule=False):
    """Compte juste, trente-deux mesures : une basse qui marche sur la pointe des pieds, des cordes pincées et une horloge.

    On compte des pièces pendant qu’elle joue : ni cloches ni tintements, rien qui se prenne pour une pièce qui tombe."""
    c = Console(32 * 4 * TEMPS_COMPTE, True, _graine(rng), TEMPS_COMPTE / SR)
    j = Jeu(c, rng, GRILLE_COMPTE, 0.60)
    c.piste("theme", -19.5, bas=180, piece=.18, salle=.10, comp=.6, cloches=((2600, 1.5, .8),))
    c.piste("sifflet", -20.5, bas=300, haut=8000, piece=.12, salle=.20, echo=.06, comp=.8)
    c.piste("pizz", -23.5, bas=120, piece=.24, salle=.10, largeur=1.3, comp=.5)
    c.piste("claviers", -28, bas=140, piece=.14, salle=.12, chaleur=.35, comp=.7, largeur=1.25, pompe=.8, cloches=(PLACE,))
    c.piste("violons", -30, bas=170, haut=7000, salle=.28, largeur=1.3, pompe=.8, cloches=(PLACE,))
    c.piste("basse", -22, bas=38, haut=3800, piece=.03, chaleur=.55, comp=1.6, pompe=1.2, cloches=((220, 2.0, .7),))
    c.piste("caisse", -24.5, bas=42, piece=.05, chaleur=.4)
    c.piste("claire", -28, bas=160, piece=.26, salle=.06, comp=.5)
    c.piste("horloge", -28, bas=500, piece=.20)
    c.piste("oeuf", -35, bas=2500, piece=.14, largeur=1.2)
    c.piste("mains", -31, bas=180, piece=.24, salle=.08)
    for b in range(32):
        a, p, m = GRILLE_COMPTE[b], b // 8, b % 8
        j.niveau = (.76, .92, .72, 1.0)[p]
        # la basse marche à la noire, une note de passage avant chaque accord
        if p == 2:
            motif = [(0, 0, 1.6, .74), (2, 1, 1.2, .62), (3.5, ">", .4, .54)]
        else:
            motif = [(0, 0, .6, .86), (1, 1, .5, .64), (2, 2, .55, .74), (3, ">", .5, .64)] if m % 2 == 0 else \
                    [(0, 0, .6, .86), (1, 2, .5, .62), (2, 1, .55, .72), (3, 0, .3, .54), (3.5, ">", .35, .60)]
        j.basse(ins.basse, b, motif)
        # cordes pincées à contretemps : elles laissent le temps à la basse et à l’horloge
        for k, t in enumerate((.5, 1.5, 2.5, 3.5) if p != 2 else (1, 3)):
            for i in ((1, 3) if k % 2 == 0 else (0, 2)):
                j.note("pizz", ins.pizz, b, t, a.clavier[i], .3, .66 - .06 * (k % 2), pan=-.45 + .9 * (i / 3), ecart=5)
        if p in (1, 3):
            for t, d, v in ((.5, .4, .46), (2.5, .7, .50)):
                j.accord("claviers", ins.piano_electrique, b, t, a.clavier, d, v, etale=.45, egrene=8)
        if p >= 2:
            for k, nom in enumerate(a.cordes[1:]):
                j.note("violons", ins.cordes, b, 0, nom, 3.95, .5, pan=-.4 + .4 * k, ecart=12, att=.35, rel=.6, voix=3)
        # rythme : l’horloge ne s’arrête jamais
        j.rythme("horloge", lambda r, v: bt.horloge(r, True, v), b, "7.......7.......", .9, pan=-.25, ecart=1.5)
        j.rythme("horloge", lambda r, v: bt.horloge(r, False, v), b, "....6.......6...", .9, pan=.25, ecart=1.5)
        if p != 2 or m >= 4:
            j.rythme("caisse", bt.grosse_caisse, b, "8.......7......." if p in (0, 2) else "9.....4.8.......", .9)
        j.rythme("claire", bt.claquement, b, "....7.......7..." if m != 7 else "....7.....5.7.67", .9, pan=-.1, retard=4)
        if p in (1, 3):
            j.rythme("oeuf", bt.oeuf, b, "5.6.5.6.5.6.5.65", .9, pan=.45, ecart=6)
        if p == 3 or (p == 1 and m >= 4):
            j.rythme("mains", bt.bongo, b, "...4..5....4..5.", .85, pan=-.45, ecart=7)
            j.rythme("mains", bt.bongo, b, ".......5......4.", .85, pan=-.36, ecart=7, aigu=True)
    j.niveau = .95
    for b, notes in {**_joindre(THEME_COMPTE, 0), **_joindre(THEME_COMPTE, 8), **_joindre(THEME_COMPTE, 24)}.items():
        plein = b >= 24
        for t, nom, d in notes:
            j.note("theme", ins.marimba, b, t, nom, d, .74 + .08 * plein - .26 * (8 <= b < 16), pan=.08, ecart=5, dur=.4)
            if plein:
                j.note("theme", ins.marimba, b, t, voix_dessous(nom, GRILLE_COMPTE[b]), d, .40, pan=-.32, ecart=7, retard=5, dur=.35)
        if 8 <= b < 16:   # variation : quelqu’un sifflote en comptant
            j.phrase("sifflet", ins.siffleur, b, notes, .70, pan=.14)
    for b, notes in _joindre(PONT_COMPTE, 16).items():
        j.phrase("sifflet", ins.siffleur, b, notes, .62, pan=.14)
    if partition_seule:
        return j
    # le raccord de la boucle tombe 12 ms avant le premier temps : l’encodage y laisserait un clic, au beau milieu de l’attaque
    return np.roll(c.mixer(piece=(.40, .006), salle=(1.4, .020)), int(.012 * SR), axis=1)


# ------------------------------------------------------------------- lobby
GRILLE_LOBBY = [DO, LAM, RE7, SOL, DO, LAM, FA, SOL] * 2 + [FA, MIM, REM, SOL, FA, MIM, RE7, SOLSUS] + [DO, LAM, RE7, SOL, DO, LAM, FA, SOL]
# l’arpège de la première version ; son fa dièse sonne maintenant sur un accord de ré, plus sur un accord de fa
ARPEGES = {DO: ["C5", "E5", "G5", "E5", "A5", "G5", "E5", "G5"], LAM: ["C5", "E5", "A5", "E5", "G5", "E5", "C5", "E5"],
           RE7: ["C5", "F#5", "A5", "C6", "A5", "F#5", "E5", "A5"], FA: ["C5", "F5", "A5", "C6", "A5", "G5", "E5", "A5"],
           SOL: ["D5", "G5", "A5", "D6", "A5", "G5", "E5", "G5"], MIM: ["D5", "E5", "G5", "B5", "G5", "E5", "D5", "G5"],
           REM: ["C5", "D5", "F5", "A5", "F5", "D5", "A4", "D5"], SOLSUS: ["C5", "D5", "G5", "A5", "D6", "A5", "G5", "D5"]}
THEME_LOBBY = {0: [(0, "G5", .5), (.5, "C6", .5), (1, "E6", 1.75), (3, "D6", .5), (3.5, "C6", .5)],
               1: [(0, "C6", 1.5), (1.5, "A5", .5), (2, "G5", 1.75)],
               2: [(0, "F#5", .5), (.5, "A5", .5), (1, "C6", 1.75), (3, "E6", .5), (3.5, "D6", .5)],
               3: [(0, "D6", 1.5), (1.5, "B5", .5), (2, "G5", 1.5)],
               4: [(0, "G5", .5), (.5, "C6", .5), (1, "E6", 1.75), (3, "D6", .5), (3.5, "E6", .5)],
               5: [(0, "G6", 1), (1, "E6", 1), (2, "C6", 1), (3, "A5", 1)],
               6: [(0, "A5", .5), (.5, "C6", .5), (1, "E6", 1), (2, "D6", 1), (3, "C6", 1)],
               7: [(0, "D6", 1), (1, "E6", .5), (1.5, "D6", .5), (2, "G5", 1.75)]}
PONT_LOBBY = {0: [(2, "G5", .5), (2.5, "C6", .5), (3, "E6", 1)], 2: [(2, "A5", .5), (2.5, "C6", .5), (3, "F6", 1)],
              4: [(2, "G5", .5), (2.5, "C6", .5), (3, "E6", 1)], 6: [(2, "F#5", .5), (2.5, "A5", .5), (3, "D6", 1)]}
REPONSES_LOBBY = {1: [(2, "G6", .5), (2.5, "E6", .5), (3, "D6", 1)], 3: [(2, "E6", .5), (2.5, "D6", .5), (3, "B5", 1)],
                  5: [(2, "G6", .5), (2.5, "E6", .5), (3, "B5", 1)]}


def musique_lobby(rng, partition_seule=False):
    """Trente-deux mesures : l’arpège de marimba, le ukulélé et la basse, puis la signature sifflée, un pont, tout le monde."""
    c = Console(32 * 4 * TEMPS_LOBBY, True, _graine(rng), TEMPS_LOBBY / SR)
    j = Jeu(c, rng, GRILLE_LOBBY, 0.56)
    c.piste("arpege", -24.5, bas=200, piece=.16, salle=.10, echo=.06, comp=.5, largeur=1.35, cloches=((2600, 1.5, .8),))
    c.piste("sifflet", -17, bas=300, haut=9000, piece=.12, salle=.20, echo=.08, comp=.8)
    c.piste("lame", -22, bas=250, salle=.24, echo=.12, largeur=1.3)
    c.piste("ukulele", -26, bas=190, piece=.18, comp=1.0, largeur=1.3, cloches=((3400, 2, .7), PLACE))
    c.piste("claviers", -28, bas=140, salle=.16, chaleur=.35, comp=.6, largeur=1.3, pompe=1.0, cloches=(PLACE,))
    c.piste("violons", -30.5, bas=170, haut=7500, salle=.30, largeur=1.3, pompe=1.0, cloches=(PLACE,))
    c.piste("basse", -23, bas=38, haut=3800, piece=.03, chaleur=.55, comp=1.6, pompe=1.8, cloches=((220, 2.0, .7),))
    c.piste("caisse", -23.5, bas=42, piece=.05, chaleur=.4)
    c.piste("claire", -26.5, bas=160, piece=.26, salle=.06, comp=.5)
    c.piste("metal", -34.5, bas=3500, piece=.12, largeur=1.2)
    c.piste("oeuf", -34, bas=2500, piece=.15, largeur=1.2)
    c.piste("bois", -32, bas=250, piece=.22)
    c.piste("cymbales", -32, bas=500, salle=.2, largeur=1.2)
    c.piste("etoiles", -31, bas=600, salle=.40, echo=.30, largeur=1.4)
    for b in range(32):
        a, p, m = GRILLE_LOBBY[b], b // 8, b % 8
        j.niveau = (.78, .92, .70, 1.0)[p]
        for k, nom in enumerate(ARPEGES[a]):
            if p == 2 and k % 2 and m < 4:
                continue
            j.note("arpege", ins.kalimba if p == 2 else ins.marimba, b, k / 2, nom, .45, (.82 if k % 4 == 0 else .70 if k % 2 == 0 else .52) * (.8 if p in (1, 3) else 1), pan=-.45 + .13 * k, ecart=5)
        for t, d, v in (((0, 1.6, .5), (2, 1.6, .46)) if p != 1 else ((0, .5, .5), (1.5, .5, .46), (3, .8, .46))):
            j.accord("claviers", ins.piano_electrique, b, t, a.clavier, d, v, etale=.5, egrene=11)
        # ukulélé : bas, bas-haut, haut-bas-haut
        if p in (1, 3) or (p == 0 and m >= 4):
            for t, haut, v in ((0, False, .62), (1, False, .74), (1.5, True, .46), (2.5, True, .50), (3, False, .74), (3.5, True, .46)):
                cordes_ = a.ukulele[::-1] if haut else a.ukulele
                j.accord("ukulele", ins.ukulele, b, t, cordes_ if not haut else cordes_[:3], .42 if t % 1 == 0 else .3, v, pan=.42, etale=.12, egrene=6 if haut else 8)
        motif = {0: [(0, 0, .8, .84), (1.5, 0, .4, .56), (2, 1, .9, .70), (3.5, ">", .42, .58)],
                 1: [(0, 0, .8, .88), (1, 2, .3, .54), (1.5, 0, .4, .62), (2, 1, .8, .74), (3, 2, .3, .56), (3.5, ">", .42, .62)],
                 2: [(0, 0, 2.6, .72), (3, 1, .5, .50), (3.5, ">", .4, .52)],
                 3: [(0, 0, .8, .88), (1, 2, .3, .56), (1.5, 0, .4, .64), (2, 1, .5, .74), (2.75, 0, .2, .5), (3, 2, .3, .58), (3.5, ">", .42, .64)]}[p]
        j.basse(ins.basse, b, motif)
        if p >= 1:
            for k, nom in enumerate(a.cordes[1:]):
                if p in (2, 3):
                    j.note("violons", ins.cordes, b, 0, nom, 3.95, .5, pan=-.4 + .4 * k, ecart=12, att=.35, rel=.6, voix=3)
        # rythme
        if p != 2 or m >= 4:
            j.rythme("caisse", bt.grosse_caisse, b, ("9.......8......." if p == 0 else "8.......7......." if p == 2 else "9.....4.8.....3."), .92)
        if p == 0:
            j.rythme("claire", bt.claquement, b, "....8.......8...", .9, pan=-.1, retard=4)
            j.rythme("bois", bt.bois, b, "..5...4...5..4..", .9, pan=.45, f=1700)
        elif p == 2:
            j.rythme("claire", bt.mains, b, "....7.......7..." if m != 7 else "....7...5.6.7.89", .9, retard=3)
            j.rythme("bois", bt.bois, b, "..5...4...5..4..", .8, pan=.45, f=1500)
        else:
            j.rythme("claire", bt.balais, b, "....8.......8..3" if m != 7 else "....8..3.3..8.67", .9, pan=-.06, retard=5)
            j.rythme("claire", bt.mains, b, "....7.......7...", .75, retard=6)
            j.rythme("metal", bt.charleston, b, "..7...7...7...7.", .85, pan=.35, ecart=4)
        j.rythme("oeuf", bt.oeuf, b, "6.4.7.4.6.4.7.4." if p in (0, 2) else "5363536353635363", .9, pan=-.45, ecart=6)
        if p == 3 and m % 2:
            j.rythme("metal", bt.charleston, b, "..............7.", .8, pan=.35, ouvert=True)
    j.niveau = .95
    # la signature sol, do, mi : aux cloches d’abord (comme avant), sifflée ensuite
    for b in (0, 4):
        for k, nom in enumerate(("G5", "C6", "E6")):
            j.note("lame", ins.vibraphone, b, 2 + k * .5, nom, 1.6 if k == 2 else .6, .74, pan=.2)
            j.note("etoiles", ins.celesta, b, 2 + k * .5, octave(nom, 1), .7, .5, pan=.35)
    for debut in (8, 24):
        for m, notes in THEME_LOBBY.items():
            j.phrase("sifflet", ins.siffleur if debut == 8 else ins.flute, debut + m, notes, .78, pan=.08)
            if debut == 24:
                for t, nom, d in notes:
                    j.note("lame", ins.vibraphone, debut + m, t, voix_dessous(nom, GRILLE_LOBBY[debut + m]), d, .40, pan=-.3, retard=5)
    for m, notes in PONT_LOBBY.items():
        for t, nom, d in notes:
            j.note("lame", ins.vibraphone, 16 + m, t, nom, d + .8, 1.0, pan=-.15)
        j.phrase("sifflet", ins.siffleur, 16 + m, notes, .62, pan=.12)
    for m, notes in REPONSES_LOBBY.items():
        for t, nom, d in notes:
            j.note("etoiles", ins.celesta, 16 + m, t, nom, d, .60, pan=.4)
    for m, notes in {**CONTRECHANT, 7: [(0, "D5", 3), (3, "B4", .9)]}.items():  # le lobby finit sur sol, sans quarte
        if m not in (2, 6):
            j.phrase("violons", ins.violons, 24 + m, notes, .6, pan=-.25)
    for b, t, nom in ((3, 3.5, "D7"), (7, 3, "G6"), (7, 3.5, "B6"), (11, 3.5, "D7"), (15, 3, "D7"), (24, 0, "C7"), (28, 0, "E7"), (31, 3, "G6"), (31, 3.5, "D7")):
        j.note("etoiles", ins.celesta, b, t, nom, .8, .5, pan=rng.uniform(-.6, .6), ecart=8)
    j.coup("cymbales", bt.montee_cymbale(rng, 4 * j.sb, 1.0), 23, 0)
    j.coup("cymbales", bt.crash(rng, .7), 24, 0, pan=-.2)
    j.coup("cymbales", bt.montee_cymbale(rng, 2 * j.sb, .7), 7, 2)
    if partition_seule:
        return j
    return c.mixer(piece=(.38, .005), salle=(1.4, .02), echo=(.75, .34))


# ------------------------------------------------------------------ podium
GRILLE_PODIUM = [DO, FA, SOL, DO, LAM, FA, SOLSUS, DO]
THEME_PODIUM = {0: [(0, "E6", 1), (1.5, "G6", .5), (2, "C7", 2)], 1: [(0, "A6", 1.5), (2, "G6", 1), (3, "E6", 1)],
                2: [(0, "D6", 1), (1, "G6", 1), (2, "B6", 2)], 3: [(0, "C7", 3)],
                4: [(0, "E6", 1), (1, "A6", 1), (2, "C7", 2)], 5: [(0, "A6", 1), (1, "C7", 1), (2, "E7", 2)],
                6: [(0, "D7", 1.5), (2, "C7", 1), (3, "B6", 1)], 7: [(0, "C7", 3)]}


def musique_podium(rng, partition_seule=False):
    """Écran de fin : cors, cordes, timbales et carillon. Une seule lecture, qui finit sur un accord tenu."""
    sb = TEMPS_PODIUM / SR
    c = Console(int(8 * 4 * TEMPS_PODIUM + 3.6 * SR), False, _graine(rng), sb)
    j = Jeu(c, rng, GRILLE_PODIUM, 0.5)
    j.resolutions[6] = (3, SOL)  # avant-dernière mesure : la quarte descend sur la tierce, avec la mélodie
    c.piste("chant", -16.5, bas=350, piece=.10, salle=.28, echo=.06, largeur=1.2, comp=.5)
    c.piste("violons", -20.5, bas=200, haut=8500, salle=.30, largeur=1.3)
    c.piste("cors", -23, bas=110, salle=.30, comp=.5, largeur=1.2, cloches=(PLACE,))
    c.piste("cordes", -27.5, bas=120, haut=7000, salle=.30, largeur=1.4, cloches=(PLACE,))
    c.piste("claviers", -28, bas=140, salle=.2, chaleur=.3)
    c.piste("basse", -24, bas=38, haut=3000, chaleur=.5, comp=1.2, cloches=((200, 2, .7),))
    c.piste("caisse", -25, bas=42, piece=.10, chaleur=.3)
    c.piste("timbales", -25, bas=55, salle=.28, chaleur=.2)
    c.piste("claire", -30, bas=160, piece=.22, salle=.18)
    c.piste("mains", -30, bas=180, piece=.28, salle=.1)
    c.piste("cymbales", -28, bas=450, salle=.25, largeur=1.2)
    c.piste("etoiles", -30, bas=600, salle=.42, echo=.25, largeur=1.4)
    voix_cors = [("C3", "G3", "E4", "G4"), ("F3", "C4", "F4", "A4"), ("G3", "D4", "G4", "B4"), ("C4", "E4", "G4", "C5"),
                 ("A3", "E4", "A4", "C5"), ("F3", "C4", "A4", "C5"), ("G3", "D4", "F4", "C5"), ("C3", "G3", "E4", "C5")]
    for b in range(8):
        a, fin = GRILLE_PODIUM[b], b == 7
        j.niveau = .66 + .34 * b / 7
        for k, nom in enumerate(voix_cors[b]):
            p = -.45 + .3 * k
            if fin:
                j.note("cors", ins.cor, b, 0, nom, 7.0, .85, pan=p, att=.09, rel=1.6)
            else:
                j.note("cors", ins.cor, b, 0, nom, 1.4, .80, pan=p, rel=.16)
                j.note("cors", ins.cor, b, 1.5, nom, .42, .66, pan=p, att=.04, rel=.12)
                if b == 6 and nom == "C5":
                    j.note("cors", ins.cor, b, 2, nom, 1.0, .84, pan=p, rel=.1)
                    j.note("cors", ins.cor, b, 3, "B4", .95, .80, pan=p, rel=.2)
                else:
                    j.note("cors", ins.cor, b, 2, nom, 1.9, .84, pan=p, rel=.2)
        for k, nom in enumerate(a.cordes):
            quarte = b == 6 and nom == "C4"
            j.note("cordes", ins.cordes, b, 0, octave(nom, 1) if k == 0 else nom, 7 if fin else 3.0 if quarte else 3.95, .7, pan=-.5 + .33 * k, att=.25, rel=1.8 if fin else .5, voix=3)
            if quarte:
                j.note("cordes", ins.cordes, b, 3, "B3", 1.0, .7, pan=-.5 + .33 * k, att=.12, rel=.4, voix=3)
        for t, i in ((0, 0), (.5, 1), (1, 2), (1.5, 3), (2, 2), (2.5, 3), (3, 1), (3.5, 2)):
            if not fin:
                j.note("claviers", ins.piano_electrique, b, t, octave(j.accord_en(b, t).clavier[i], 1), .8, .5, pan=-.4 + .26 * i)
        j.basse(ins.basse, b, [(0, 0, 6, .85)] if fin else [(0, 0, 1.3, .86), (1.5, 0, .4, .62), (2, 1, .9, .74), (3, 0, .45, .66), (3.5, ">", .4, .62)])
        t0 = {DO: "C3", FA: "F2", SOL: "G2", LAM: "A2", SOLSUS: "G2"}[a]
        for t, v in ((0, .9),) if fin else ((0, .85), (2, .55), (3.5, .5)):
            j.coup("timbales", bt.timbale(rng, fr(t0), v * j.niveau, 2.6 if fin else 1.4), b, t)
        if fin:
            j.rythme("caisse", bt.grosse_caisse, b, "9...............")
            continue
        j.rythme("caisse", bt.grosse_caisse, b, "9.....5.8.......", .95)
        j.rythme("claire", bt.caisse_claire, b, "....8..34...8.34" if b not in (3, 6) else "....8..345678989", .9, retard=3)
        j.rythme("mains", bt.tambourin, b, "..5...5...5...55", .9, pan=.4)
        if b >= 4:
            j.rythme("mains", bt.mains, b, "....8.......8...", .9)
    j.niveau = 1
    for b, notes in THEME_PODIUM.items():
        for t, nom, d in notes:
            j.note("chant", ins.celesta, b, t, nom, d + (2 if b == 7 else 0), .84, pan=.15, tau=.7)
            j.note("chant", ins.marimba, b, t, octave(nom, -1), d, .74, pan=-.1, dur=.7)
        j.phrase("violons", ins.violons, b, [(t, octave(n, -1), d + (3 if b == 7 else 0)) for t, n, d in notes], .82, pan=0)
    for k, nom in enumerate(("C6", "E6", "G6", "A6", "C7", "E7", "G7", "C7", "E7", "G6", "C7")):
        j.note("etoiles", ins.celesta, 7, .5 + k * .19, nom, 1.0, .66 - .03 * k, pan=-.7 + .14 * k, ecart=6)
    j.coup("cymbales", bt.crash(rng, .8), 0, 0, pan=-.2)
    j.coup("cymbales", bt.montee_cymbale(rng, 4 * sb, .9), 3, 0)
    j.coup("cymbales", bt.crash(rng, .7), 4, 0, pan=.2)
    j.coup("cymbales", bt.montee_cymbale(rng, 4 * sb, 1.1), 6, 0)
    j.coup("cymbales", bt.crash(rng, 1.0, 4.5), 7, 0)
    if partition_seule:
        return j
    return c.mixer(piece=(.5, .008), salle=(2.1, .028), echo=(.75, .3))


# ---------------------------------------------------------------- ambiance
def ambiance_plateau(rng):
    """Nuit d’été : air tiède qui va et vient, grillons lointains, une quinte à peine tenue, quelques étoiles.

    Presque sans hauteur précise : elle passe sous n’importe quel accord de la musique sans la salir."""
    T = 32
    c = Console(T * SR, True, _graine(rng), 1.0)
    c.piste("air", -28, bas=140, largeur=1.6)
    c.piste("grillons", -33, bas=2500, salle=.35, largeur=1.6)
    c.piste("quinte", -29, bas=120, haut=2200, salle=.35, largeur=1.5)
    c.piste("etoiles", -31, bas=500, salle=.6, echo=.4, largeur=1.5)
    n = T * SR
    t = np.arange(n) / SR
    for cote in (-1, 1):
        for bas, haut, cycles, g in ((160, 650, 3, 1.0), (600, 2200, 5, .32), (2200, 6500, 7, .10)):
            x = filtre(rng.standard_normal(n), bas=bas, haut=haut)
            x /= np.sqrt(np.mean(x ** 2))
            houle = .55 + .45 * np.sin(2 * np.pi * (cycles * t / T + rng.random())) * np.sin(2 * np.pi * (2 * t / T + rng.random()))
            c.poser("air", x * houle * g, 0, .2, .75 * cote)
    for i in range(4):  # quatre grillons, chacun sa note, sa cadence et sa place
        f, cadence, place = rng.uniform(4100, 5200), rng.uniform(.55, .95), (-.9, -.3, .4, .95)[i]
        t0 = rng.uniform(0, 1)
        while t0 < T - 1:
            for k in range(int(rng.integers(3, 5))):
                m = int(.028 * SR)
                g = np.sin(2 * np.pi * f * (1 + rng.normal(0, .002)) * np.arange(m) / SR) * np.hanning(m)
                c.poser("grillons", g, t0 + k * .046, rng.uniform(.5, 1) * (.5 + .25 * i % 1), place)
            t0 += cadence * rng.uniform(.9, 1.3) + (rng.uniform(2, 5) if rng.random() < .10 else 0)
    for nom, d, p in (("C3", 0, -.4), ("G3", 0, .4), ("C3", 16, .3), ("D4", 16, -.3)):
        c.poser("quinte", ins.cordes(fr(nom), 13, .3, rng, att=5, rel=6, voix=4, clair=.1), d, 1, p)
    for k in range(7):
        c.poser("etoiles", ins.celesta(fr(str(rng.choice(["G5", "C6", "D6", "G6", "A6", "E6"]))), 1.5, rng.uniform(.3, .6), rng, tau=.9),
                2 + k * 4.3 + rng.uniform(0, 2), 1, rng.uniform(-.9, .9))
    return c.mixer(salle=(2.6, .03), echo=(.9, .45))


# ---------------------------------------------- briques de la bande-annonce
# `bande_annonce.py` garde l’écriture de la deuxième version : accords historiques et mélodie au marimba simple.
# (basse, voicing)
CMAJ9 = ("C2", ["C3", "G3", "B3", "D4", "E4"])
AM9 = ("A1", ["A2", "E3", "G3", "B3", "C4"])
FMAJ7 = ("F2", ["F3", "C4", "E4", "A4", "B3"])
G69 = ("G2", ["B2", "D3", "E3", "A3", "D4"])
EM7 = ("E2", ["E3", "G3", "B3", "D4", "G4"])
GSUS = ("G2", ["D3", "G3", "C4", "D4", "F4"])
DM7 = ("D2", ["D3", "F3", "A3", "C4", "E4"])



def _melodie(m, phrases, sb, g, instr="marimba", rng=None):
    for b, notes in phrases.items():
        for beat, nn, d in notes:
            t = (b * 4 + beat) * sb
            if instr == "marimba":
                m.add(marimba(fr(nn), d * sb + 0.4, tau=0.22, rng=rng), t, g, 0.15, 0.3)
                m.add(cloche(fr(nn) * 2, 0.5, tau=0.1), t, g * 0.18, 0.3, 0.4)
            else:
                m.add(cloche(fr(nn), d * sb + 0.6, tau=0.4), t, g, 0.15, 0.35)

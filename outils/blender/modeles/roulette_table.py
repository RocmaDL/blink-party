"""La roulette à tartes : la table ronde du Potager. Un pied de pierres, un plateau de planches rayonnantes, une margelle de
pierre autour du plateau tournant. Le motif est le même tout autour : il va aussi bien à trois joueurs qu’à huit.

Pied à l’origine. Ancres : « Plateau » (l’axe du plateau tournant) et « Place_0 » à « Place_7 », Place_0 face à la caméra.
"""
import math

from atelier import Modele, hasard

FINITION = {"bas": 0.80, "occlusion": 0.50, "portee": 0.8}
HAUT, RAYON, PLACES = 0.90, 4.30, 3.45
PIERRES = ("9C97DC", "B9B4EC", "8580CC", "A9A4E4")
PLANCHES = ("CFA077", "BD8A60", "DAB08A", "C69469")


def construire():
    m = Modele("roulette_table")
    alea = hasard(11)
    bois = [PLANCHES[(i * 3 + i // 4) % 4] for i in range(32)]

    def dessus(c, n):
        r = math.hypot(c.x, c.y)
        if n.z < 0.5:
            return "7A4634" if c.z < HAUT - 0.14 else "A5694A"
        if r > 4.02:
            return "A5694A"
        return bois[int(((math.degrees(math.atan2(c.y, c.x)) + 360) % 360) / 360 * 32) % 32]

    m.revolution([(2.3, HAUT - 0.34), (4.08, HAUT - 0.34), (4.22, HAUT - 0.28), (RAYON, HAUT - 0.12), (RAYON - 0.02, HAUT), (RAYON - 0.10, HAUT + 0.05), (4.04, HAUT + 0.05), (4.00, HAUT), (3.0, HAUT), (2.25, HAUT)], dessus, cotes=64)
    # margelle de pierre, seize pavés, autour du plateau tournant
    teintes = [alea.choice(PIERRES) for _ in range(16)]
    for i in range(16):
        a0, a1 = math.tau * i / 16 + 0.018, math.tau * (i + 1) / 16 - 0.018
        r0, r1 = 1.92, 2.34 + alea.uniform(-0.02, 0.03)
        contour = [(r1 * math.cos(a0 + (a1 - a0) * k / 2), r1 * math.sin(a0 + (a1 - a0) * k / 2)) for k in range(3)] + [(r0 * math.cos(a1 + (a0 - a1) * k / 2), r0 * math.sin(a1 + (a0 - a1) * k / 2)) for k in range(3)]
        m.plaque(contour, 0.20, teintes[i] if teintes[i] != teintes[i - 1] else PIERRES[(PIERRES.index(teintes[i]) + 1) % 4], position=(0, 0, HAUT - 0.015 + alea.uniform(-0.008, 0.008)), biseau=0.03)
    # le fond du puits : le plateau tournant le couvre
    m.revolution([(2.0, HAUT - 0.12), (0, HAUT - 0.12)], "nuit", cotes=24)

    # pied de pierres : trois rangs, joints décalés
    def moellon(c, n):
        rang = int(c.z / 0.20)
        return PIERRES[(int((math.degrees(math.atan2(c.y, c.x)) + 360 + rang * 15) // 30) * 5 + rang * 3) % 4]

    m.revolution([(2.75, 0.0), (2.62, 0.18), (2.45, 0.20), (2.42, 0.38), (2.40, 0.40), (2.52, 0.60)], moellon, cotes=24)
    m.ancre("Plateau", (0, 0, HAUT))
    for i in range(8):
        a = math.tau * i / 8
        m.ancre("Place_%d" % i, (PLACES * math.sin(a), -PLACES * math.cos(a), HAUT))
    return m

"""Tout pour ma pomme : une grosse pièce en chocolat. Papier cuivre, tranche crantée, une pomme en relief, un coin déjà croqué.

Debout, face à la caméra, origine au centre. `piece()` sert aussi aux trois tas."""
import math

from atelier import Modele
from mathutils import Euler, Vector

FINITION = {"bas": 0.92, "occlusion": 0.25, "portee": 0.2}
CUIVRE, CUIVRE_CLAIR, CUIVRE_SOMBRE = "EE8A52", "FFC3A0", "A84B30"
CHOCOLAT, CHOCOLAT_CLAIR = "5E3123", "7D4634"
RELIEF = (0.86, 0.94, 0.82, 0.50, 0.82, 0.94, 0.86, 0.84, 0.86, 0.72, 0.86, 0.84)      # rayon d’une pomme tous les 30°, à partir de la droite
MORSURE = [(0.72, 0.28), (0.62, 0.42), (0.45, 0.43), (0.43, 0.61), (0.27, 0.70)]                 # trois coups de dents, en haut à droite
DECHIRURE = [(0.76, 0.04), (0.60, -0.08), (0.50, 0.17), (0.27, 0.13), (0.23, 0.40), (0.03, 0.44), (0.05, 0.72)]      # le papier s’arrête avant


def arc(r, debut, fin, n):
    return [(r * math.cos(a), r * math.sin(a)) for a in [math.radians(debut + (fin - debut) * i / n) for i in range(n + 1)]]


def piece(m, r, epais, position=(0, 0, 0), rotation=(0, 0, 0), mordue=False, corail=False, cotes=16):
    """Une pièce couchée, son dessus vers +Z avant rotation (X, puis Y, puis Z, en degrés)."""
    champ, relief = ("store", CUIVRE_CLAIR) if corail else (CUIVRE, CUIVRE_SOMBRE)
    tour = Euler([math.radians(a) for a in rotation]).to_matrix()

    def papier(c, n):
        if abs(n.z) > 0.5:
            return champ if mordue else CUIVRE_CLAIR        # le listel, clair, autour du champ
        return CUIVRE_SOMBRE if int((math.degrees(math.atan2(c.y, c.x)) % 360.0) * cotes / 360.0) % 2 else CUIVRE_CLAIR    # les crans

    def bombe(rayon, haut, creux, teinte, x=0.0, y=0.0, n=12, forme=None):
        """Un bombé posé sur la face, sans contour : le champ, la pomme en relief, sa feuille."""
        m.revolution([(1.0, 0.0), (0, creux)], teinte, position=Vector(position) + tour @ Vector((x * r, y * r, epais * 0.5 + haut)), rotation=rotation, cotes=n,
                     deformer=lambda v: Vector((v.x * rayon, v.y * rayon, v.z)) if v.xy.length < 0.5 or forme is None else forme(v) * rayon)
        m.aplats.append(m.pieces[-1][2:4])

    if mordue:
        reste = max(4, round(cotes * 0.68))
        m.plaque(arc(r * 0.95, 80, 376, reste) + [(r * x, r * y) for x, y in MORSURE], epais * 0.66, lambda c, n: CHOCOLAT_CLAIR if abs(n.z) > 0.5 else CHOCOLAT, position=position, rotation=rotation, biseau=0.0)
        m.plaque(arc(r, 90, 360, reste) + [(r * x, r * y) for x, y in DECHIRURE], epais, papier, position=position, rotation=rotation, biseau=0.0)
    else:
        m.plaque(arc(r, 0, 360, cotes)[:-1], epais, papier, position=position, rotation=rotation, biseau=0.0)
        bombe(r * 0.80, 0.006, 0.008, champ)
    k, x, y = (0.44, -0.27, -0.28) if mordue else (0.52, 0.0, -0.08)
    bombe(r * k, 0.012, 0.030, relief, x, y, 12, lambda v: v * RELIEF[round(math.degrees(math.atan2(v.y, v.x)) / 30.0) % 12])
    # la feuille, deux coups de ciseaux à droite de la queue
    bombe(r * k, 0.012, 0.012, relief, x + 0.30 * k, y + 0.98 * k, 4, lambda v: Vector((0.34 * v.x + 0.10 * v.y, 0.17 * v.y + 0.14 * v.x, 0.0)))


def construire():
    m = Modele("pomme_piece", sol=False)
    piece(m, 0.27, 0.095, rotation=(90, 0, 0), mordue=True, cotes=24)
    return m

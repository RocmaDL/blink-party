"""Tout pour ma pomme : le chocolat au coin des lèvres, après une première rafle. Les trois `pomme_chocolat_*` se cumulent et dessinent
peu à peu une bouche barbouillée, toujours sous les yeux.

Origine : le milieu entre les ancres `OeilG` et `OeilD` du pion, comme la crème de la roulette. Mesuré sur les huit pions : entre 0,24 et
0,52 m sous les yeux, leur ventre avance de 0,08 à 0,20 m ; la trace est assez épaisse pour mordre dedans et dépasser partout.
"""
import math

from atelier import Modele
from modeles.pomme_piece import CHOCOLAT

FINITION = {"bas": 0.94, "occlusion": 0.20, "portee": 0.2}
AVANT, BOUCHE = -0.145, -0.375


def trace(m, debut, fin, rayons, rx=0.185, rz=0.115):
    """Boudin de chocolat autour de la bouche, d’un angle à l’autre (degrés, 0 = coin droit, 90 = au-dessus)."""
    n = len(rayons) - 1
    pts = [(rx * math.cos(a), AVANT, BOUCHE + rz * math.sin(a)) for a in [math.radians(debut + (fin - debut) * i / n) for i in range(n + 1)]]
    m.tube(pts, rayons, CHOCOLAT, cotes=5)


def eclat(m, x, z, r, haut=1.0):
    m.sphere(r, CHOCOLAT, position=(x, AVANT + 0.02, z), cotes=6, etages=3, echelle=(1.0, 1.25 * 0.08 / r, haut))


def construire():
    m = Modele("pomme_chocolat_1", sol=False)
    trace(m, -62, 48, [0.040, 0.075, 0.085, 0.050])
    eclat(m, 0.285, -0.295, 0.045)
    return m

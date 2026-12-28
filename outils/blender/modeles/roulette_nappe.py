"""La roulette à tartes : la nappe à carreaux qui habille le bord de `roulette_table` (même origine). Elle tombe en festons ronds."""
import math

from atelier import Modele
from mathutils import Vector
from modeles.roulette_table import HAUT, RAYON

FINITION = {"bas": 0.86, "occlusion": 0.35, "portee": 0.5}
VICHY = {0: "lampe", 1: "FFB09C", 2: "store"}
CARREAUX, FESTONS = 96, 16


def construire():
    m = Modele("roulette_nappe")
    profil = [(4.10, HAUT + 0.03), (RAYON + 0.04, HAUT + 0.06), (RAYON + 0.09, HAUT - 0.09), (RAYON + 0.12, HAUT - 0.25), (RAYON + 0.13, HAUT - 0.42)]

    def festonner(v):
        """Le bord descend en lobes ronds, et chaque lobe bombe un peu vers l’extérieur."""
        a = math.atan2(v.y, v.x)
        t = min(max((HAUT - v.z) / 0.42, 0.0), 1.0)
        lobe = abs(math.sin(FESTONS * a / 2)) ** 0.6
        k = 1.0 + 0.022 * t * lobe
        return Vector((v.x * k, v.y * k, v.z - 0.20 * t * t * lobe))

    def carreau(c, n):
        i = int(((math.atan2(c.y, c.x) + math.tau) % math.tau) / math.tau * CARREAUX)
        r = math.hypot(c.x, c.y)
        j = 0 if r < RAYON - 0.02 else (1 if c.z > HAUT - 0.05 else (2 if c.z > HAUT - 0.21 else 3))
        return VICHY[i % 2 + j % 2]

    m.revolution(profil, carreau, cotes=CARREAUX, deformer=festonner)
    return m

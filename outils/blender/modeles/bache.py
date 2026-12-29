"""Bâche des attractions et des boutiques encore fermées : une toile plissée, nouée d’une corde claire. 2 m de côté, 1 m de haut ;
Godot la met aux mesures de ce qu’elle couvre (`Baches`)."""
import math

import bmesh
from mathutils import Matrix

from atelier import Modele

FINITION = {"bas": 0.70, "occlusion": 0.5, "portee": 0.4}
COTES = 26


def _tour(rayon, z, plis):
    """Entre le rond et le carré, pour couvrir aussi bien une estrade ronde qu’un étal."""
    points = []
    for i in range(COTES):
        a = math.tau * i / COTES
        c, s = math.cos(a), math.sin(a)
        k = (abs(c) ** 3.2 + abs(s) ** 3.2) ** (-1 / 3.2)
        r = rayon * k * (1.0 + (plis if i % 2 else -plis))
        points.append((r * c, r * s, z))
    return points


def _bande(m, tours, couleur, ferme):
    bm = bmesh.new()
    anneaux = [[bm.verts.new(p) for p in t] for t in tours]
    for a, b in zip(anneaux, anneaux[1:]):
        for i in range(COTES):
            j = (i + 1) % COTES
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if ferme:
        bm.faces.new(anneaux[0][::-1])
        bm.faces.new(anneaux[-1])
    m._ajouter(bm, couleur, Matrix.Identity(4))


def construire():
    m = Modele("bache")
    _bande(m, [_tour(1.0, 0.0, 0.045), _tour(0.96, 0.30, 0.03), _tour(0.93, 0.62, 0.02), _tour(0.80, 0.88, 0.012), _tour(0.42, 0.985, 0.0)], "trait", True)
    _bande(m, [_tour(0.985, 0.30, 0.02), _tour(1.01, 0.33, 0.02), _tour(1.005, 0.37, 0.02), _tour(0.97, 0.395, 0.02)], "lampe", True)
    return m

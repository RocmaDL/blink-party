"""Dé du jeu : cube crème aux arêtes bien rondes, points nuit en creux. Arête 1,25 m, centré sur l’origine.

Faces (repère Godot, voir de_3d.gd) : 1 haut, 6 bas, 3 droite (+X), 4 gauche, 2 vers la caméra (+Z), 5 à l’opposé.
"""
from atelier import Modele

FINITION = {"bas": 1.0, "occlusion": 0.35, "portee": 0.35}
C = 1.25
P = {
    1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, -1), (-1, 1), (1, 1)],
    5: [(-1, -1), (1, -1), (0, 0), (-1, 1), (1, 1)], 6: [(-1, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (1, 1)],
}
# rotation qui amène +Z de Blender sur la face voulue (Godot +Z = Blender −Y)
FACES = {1: (0, 0, 0), 6: (180, 0, 0), 3: (0, 90, 0), 4: (0, -90, 0), 2: (90, 0, 0), 5: (-90, 0, 0)}


def construire():
    import math

    from mathutils import Matrix, Vector

    m = Modele("de", sol=False)
    m.boite((C, C, C), "lampe", biseau=0.17, segments=3)
    for v, (rx, ry, rz) in FACES.items():
        r = Matrix.Rotation(math.radians(rz), 4, "Z") @ Matrix.Rotation(math.radians(ry), 4, "Y") @ Matrix.Rotation(math.radians(rx), 4, "X")
        rayon = 0.19 if v == 1 else 0.115
        for x, y in P[v]:
            p = r @ Vector((x * 0.27, y * 0.27, C / 2 - 0.004))
            m.revolution([(0, 0), (rayon + 0.03, 0), (rayon + 0.02, 0.012), (rayon, 0.014), (0, 0.014)], "nuit", position=tuple(p), rotation=(rx, ry, rz), cotes=16)
    return m

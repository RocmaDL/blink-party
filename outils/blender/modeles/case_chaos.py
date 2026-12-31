"""Case Chaos, pile ou face : coupée en deux de haut en bas. À gauche, le mauvais sort : fond noir rougeâtre, bord rouge sang à
dents de scie, une moitié de tête de mort. À droite, le bon sort : fond vert très sombre, bord vert lisse et rond, un trèfle à
quatre feuilles. La forme dit déjà les deux camps, sans la couleur."""
import math

import bmesh
from mathutils import Matrix, Vector

from atelier import Modele
from cases import FINITION, PROFIL, PROFONDEUR  # noqa: F401
from crane import crane_plat
from trefle import CHANCE, feuille

DENTS = 6          # sur la moitié gauche
RAYON = 1.10
ROND = 14          # segments du demi-cercle de droite
CHANCE_FOND = "06280F"
CHANCE_CREUX = "0C6B28"


def _contour():
    """Le tour de la case, vu d’en haut, dans le sens des aiguilles d’une montre depuis midi : le demi-cercle lisse à droite,
    les dents à gauche. Le premier point et le point `ROND` sont sur la couture."""
    points = [(RAYON * math.sin(math.pi * i / ROND), RAYON * math.cos(math.pi * i / ROND)) for i in range(ROND + 1)]
    for i in range(DENTS):
        for part, r in ((0.0, RAYON), (0.22, 0.93), (0.62, 0.93)):    # une dent couchée, puis le creux
            if i == 0 and part == 0.0:
                continue    # la pointe du bas est déjà le dernier point du demi-cercle
            a = math.pi * (1.0 + (i + part) / DENTS)
            points.append((r * math.sin(a), r * math.cos(a)))
    points[0], points[ROND] = (0.0, RAYON), (0.0, -RAYON)
    return points


def _socle():
    """Le gabarit des cases (`cases.socle`), mais deux dessus qui se partagent la couture : chaque moitié a ses trois teintes."""
    contour = _contour()
    n = len(contour)
    m = Modele("case_chaos", sol=False)
    m.pose = True
    bm = bmesh.new()
    anneaux = [[bm.verts.new((x * k, y * k, z)) for x, y in contour] for k, z in PROFIL]
    bm.faces.new(anneaux[0])
    bm.faces.new([anneaux[-1][i] for i in range(ROND, -1, -1)])          # moitié droite
    bm.faces.new([anneaux[-1][i % n] for i in range(n, ROND - 1, -1)])    # moitié gauche
    for a, b in zip(anneaux, anneaux[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[j], a[i], b[i], b[j]))

    def teinte(c, normale):
        couleur, clair, sombre = (CHANCE_FOND, CHANCE, "031508") if c.x > 0.0 else ("3A0A14", "FF2E3E", "1A0509")
        if c.z < -0.17:
            return sombre
        return clair if c.z > 0.012 or (c.z > 0.004 and normale.z < 0.4) else couleur

    m._ajouter(bm, teinte, Matrix.Identity(4))
    return m


def _moitie_gauche(m, source, k):
    """Ajoute à `m` les pièces de `source`, agrandies de `k` à plat et coupées net à la couture (x = 0)."""
    for debut, fin, f0, f1 in source.pieces:
        bm = bmesh.new()
        rang = bm.faces.layers.int.new("rang")
        sommets = [bm.verts.new((v.x * k, v.y * k, v.z)) for v in source.sommets[debut:fin]]
        for n, face in enumerate(source.faces[f0:f1]):
            bm.faces.new([sommets[i - debut] for i in face])[rang] = f0 + n
        bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces), plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_outer=True)
        if bm.faces:
            couleur = bm.faces[:][0][rang]
            for f in bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)["faces"]:
                f[rang] = couleur
            bm.verts.index_update()
            base, face0 = len(m.sommets), len(m.faces)
            m.sommets.extend(Vector(v.co) for v in bm.verts)
            for f in bm.faces:
                m.faces.append([base + v.index for v in f.verts])
                m.couleurs.append(source.couleurs[f[rang]])
            m.pieces.append((base, len(m.sommets), face0, len(m.faces)))
        bm.free()


def _trefle(m, centre, longueur, directions):
    cx, cy = centre
    m.tube([(cx, cy, 0.04), (cx + 0.02, cy - 0.34, 0.05), (cx + 0.14, cy - 0.62, 0.05)], 0.048, CHANCE, cotes=6)
    for d in directions:
        m.plaque(feuille(longueur, d, centre), 0.14, CHANCE, position=(0, 0, 0.068), biseau=0.0)
        c, s = math.cos(math.radians(d)), math.sin(math.radians(d))
        nervure = [(0.10, 0.0), (0.38, 0.032), (0.62, 0.0), (0.38, -0.032)]
        m.plaque([(cx + c * u * longueur - s * v, cy + s * u * longueur + c * v) for u, v in nervure], 0.02, CHANCE_CREUX, position=(0, 0, 0.14), biseau=0.0)


def construire():
    m = _socle()
    crane = Modele("crane_plat", sol=False)
    crane_plat(crane)
    _moitie_gauche(m, crane, 1.14)
    _trefle(m, (0.485, 0.05), 0.47, (45, 135, 225, 315))
    return m

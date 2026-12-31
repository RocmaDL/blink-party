"""Ponton de Port-Brume : 4,0 m de long (Y) sur 3,2 m de large, dessus à la hauteur 0, à poser bout à bout sous les cases.

Il se répète une cinquantaine de fois : peu de triangles, et rien au-dessus de 0 là où se posent cases et pions. Seules les
éclisses de cuivre, au bord, montent de 2 cm ; deux pontons bout à bout les réunissent. Tourné d’un demi-tour, il paraît différent.
Les poutres descendent à −0,70 m : elles cachent le long pied des cases, qui dépassait sous les planches vu de 40°.
"""
import bmesh
from mathutils import Matrix

from atelier import Modele, hasard

FINITION = {"bas": 0.80, "occlusion": 0.45, "portee": 0.35}
LONG, LARGE, PAS = 4.0, 3.2, 0.5
TEINTES = ("bois", "9C6A48", "bois", "7B4F35")    # bois, plus clair, plus sombre


def planche(m, x0, x1, y0, y1, teinte):
    """Planche dont seules les arêtes du dessus sont biseautées : 20 triangles au lieu de 44."""
    bm = bmesh.new()
    anneaux = [[bm.verts.new(p) for p in ((x0 + r, y0 + r, z), (x1 - r, y0 + r, z), (x1 - r, y1 - r, z), (x0 + r, y1 - r, z))]
               for r, z in ((0.0, -0.14), (0.0, -0.03), (0.03, 0.0))]
    bm.faces.new(anneaux[0][::-1])
    bm.faces.new(anneaux[-1])
    for a, b in zip(anneaux, anneaux[1:]):
        for i in range(4):
            bm.faces.new((a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]))
    m._ajouter(bm, teinte, Matrix.Identity(4))


def construire():
    m = Modele("port_ponton", sol=False)
    m.pose = True
    alea = hasard(7)
    for i in range(8):
        y = -LONG / 2 + PAS * (i + 0.5)
        # bouts irréguliers : la silhouette se lit de loin comme des planches, pas comme une route
        g, d = (LARGE / 2 - k for k in ((0.0, 0.16) if i % 4 == 1 else (0.20, 0.0) if i % 4 == 3 else (alea.uniform(0.04, 0.12), alea.uniform(0.04, 0.12))))
        planche(m, -g, d, y - 0.215, y + 0.215, TEINTES[(i * 3 + i // 4) % 4])
    for s in (-1, 1):
        m.boite((0.18, LONG, 0.32), "6A4630", position=(s * 1.31, 0, -0.29), biseau=0.0)
        m.boite((0.18, LONG, 0.27), "7B4F35", position=(s * 1.27, 0, -0.565), biseau=0.0)
        for t in (-1, 1):
            m.boite((0.24, 0.50, 0.05), "cuivre", position=(s * 1.30, t * (LONG / 2 - 0.25), -0.005), biseau=0.0)
    return m

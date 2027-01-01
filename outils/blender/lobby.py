"""Les pièces du lobby : l’îlot, le quai à deux étages, la fusée et sa tour, le phare du Blink, les bagages, le ciel.

Assemblées par `modeles/lobby.py`. Chaque pièce est modelée pied à l’origine, l’avant vers la caméra (−Y). Un pion fait
1,5 m, comme sur le plateau : arbres et légumes viennent des mêmes modèles, à la même échelle.
"""
import math

import bmesh
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

from atelier import Modele, _matrice, hasard, lineaire

# Teintes du plateau : sable du Potager et herbe du Verger (`terrain.gd`), allées (`chemins.gd`), estrade (`place_depart.gd`).
SABLE, SABLE_CLAIR, ROCHE, ROCHE_BASSE = "E8A87E", "F2BD97", "B8645A", "5E3550"
HERBE = "AAD284"
ALLEE, ALLEE_CLAIRE = "3446B0", "4B60D2"

# La scène n’est filmée que d’un point : `CameraQuai` (quai.gd) et `Lumiere.SOLEIL_ANGLE`, en repère de Godot. Le test
# `tests/test_quai.gd` compare ces valeurs aux vraies, grâce aux ancres « Vue » et « Soleil » de lobby.glb.
VUE = (-2.62, 9.873, 13.057)
SOLEIL = (-0.362, 0.809, 0.463)
# La fusée (`DecorQuai.ECHELLE_FUSEE`, ancre « Fusee ») : pied au-dessus du pas de tir.
FUSEE, HAUTEUR_FUSEE, ECHELLE_FUSEE = (3.10, 0.0, -5.55), 0.52, 1.08


def melange(a, b, t):
    """Mélange de deux couleurs hexadécimales, sur les composantes sRGB."""
    ca, cb = (tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) for h in (a, b))
    return "%02X%02X%02X" % tuple(round(x + (y - x) * min(max(t, 0.0), 1.0)) for x, y in zip(ca, cb))


# ---------------------------------------------------------------- îlot

class Ilot:
    """Contour, hauteur et couleur du sol, dans le repère de Godot (x, z), z vers la caméra."""

    def __init__(self, bord, bosses, herbes):
        self.bosses = bosses      # (x, z, rayon, hauteur)
        self.herbes = herbes      # (x, z, rayon)
        n = len(bord)
        self.contour = []
        for i in range(n):
            p0, p1, p2, p3 = (Vector(bord[(i + k) % n]) for k in (-1, 0, 1, 2))
            for j in range(9):
                t = j / 9
                p = 0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)
                k = len(self.contour)
                p += (p2 - p1).orthogonal().normalized() * (0.10 * math.sin(k * 0.9) + 0.07 * math.sin(k * 2.3 + 1.0))
                self.contour.append((p.x, p.y))

    def hauteur(self, x, z):
        h = 0.10 + 0.05 * math.sin(x * 0.9) * math.cos(z * 0.8) + 0.03 * math.sin(x * 1.9 + z * 1.3)
        for bx, bz, r, k in self.bosses:
            d2 = ((x - bx) ** 2 + (z - bz) ** 2) / (r * r)
            h += k * math.exp(-d2 * 1.6)
        return h

    def part_d_herbe(self, x, z):
        w = 0.0
        for hx, hz, r in self.herbes:
            d = math.hypot(x - hx, (z - hz) * 1.25) / r
            k = min(max((1.0 - d) / 0.55, 0.0), 1.0)
            w = max(w, k * k * (3.0 - 2.0 * k))    # fondu large, comme entre deux quartiers du plateau
        return w

    def modele(self, pas=0.36):
        """Dessus triangulé dans son contour, puis falaise en strates. L’opacité de sommet donne la force des sillons."""
        m = Modele("ilot", sol=False)
        n = len(self.contour)
        pts = [Vector(p) for p in self.contour]
        alea = hasard(7)
        xs, zs = [p.x for p in pts], [p.y for p in pts]
        x = min(xs)
        while x < max(xs):
            z = min(zs)
            while z < max(zs):
                p = (x + alea.uniform(-0.05, 0.05), z + alea.uniform(-0.05, 0.05))
                if self._dedans(p) and min((Vector(p) - q).length for q in pts[:n]) > pas * 0.55:
                    pts.append(Vector(p))
                z += pas
            x += pas
        coords, _, faces, *_ = delaunay_2d_cdt(pts, [(i, (i + 1) % n) for i in range(n)], [], 1, 1e-5)
        bm = bmesh.new()
        vs = [bm.verts.new((c.x, -c.y, self.hauteur(c.x, c.y))) for c in coords]
        for f in faces:
            bm.faces.new([vs[i] for i in f])
        self._ajouter(m, bm, self._couleur_dessus)
        m.teintes = {i: self._couleur_dessus(v) for i, v in enumerate(m.sommets)}    # l’herbe se fond dans le sable
        self._falaise(m)
        return m

    def _dedans(self, p):
        dedans, n = False, len(self.contour)
        for i in range(n):
            (ax, ay), (bx, by) = self.contour[i], self.contour[(i + 1) % n]
            if (ay > p[1]) != (by > p[1]) and p[0] < (bx - ax) * (p[1] - ay) / (by - ay) + ax:
                dedans = not dedans
        return dedans

    def _couleur_dessus(self, c):
        x, z = c.x, -c.y
        w = self.part_d_herbe(x, z)
        v = 0.3 * (0.5 + 0.5 * math.sin(x * 1.6 + 1.3) * math.cos(z * 1.4))
        teinte = lineaire(melange(melange(SABLE, SABLE_CLAIR, v), HERBE, w))
        return (*teinte[:3], 1.0 - w)

    def _ajouter(self, m, bm, couleur):
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if sum(f.normal.z for f in bm.faces) < 0 and couleur == self._couleur_dessus:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        base, f0 = len(m.sommets), len(m.faces)
        bm.verts.index_update()
        m.sommets.extend(Vector(v.co) for v in bm.verts)
        for f in bm.faces:
            m.faces.append([base + v.index for v in f.verts])
            m.couleurs.append(couleur(f.calc_center_median()))
        m.pieces.append((base, len(m.sommets), f0, len(m.faces)))
        bm.free()

    def _falaise(self, m):
        """[retrait, profondeur, bruit, teinte] : une lèvre qui déborde, puis des strates qui rentrent vers la pointe."""
        profil = [(0.0, 0.0, 0.0, 0.0), (-0.05, -0.16, 0.02, 0.0), (0.03, -0.42, 0.05, 0.08), (0.24, -0.86, 0.12, 0.28), (0.18, -1.02, 0.10, 0.22),
                  (0.70, -1.70, 0.22, 0.55), (0.62, -1.90, 0.18, 0.50), (1.45, -2.80, 0.32, 0.80), (2.5, -3.9, 0.4, 1.0), (3.6, -4.8, 0.3, 1.0)]
        cx = sum(p[0] for p in self.contour) / len(self.contour)
        cz = sum(p[1] for p in self.contour) / len(self.contour)
        n = len(self.contour)
        bm = bmesh.new()
        lignes = []
        for retrait, prof, bruit, _ in profil:
            ligne = []
            for i, (x, z) in enumerate(self.contour):
                v = Vector((cx - x, cz - z))
                d = v.length
                r = retrait + bruit * (math.sin(i * 1.7 + prof * 3.0) + 0.6 * math.sin(i * 0.7 - prof))
                q = Vector((x, z)) + v.normalized() * min(r, d * 0.92)
                ligne.append(bm.verts.new((q.x, -q.y, self.hauteur(x, z) * max(0.0, 1.0 + prof * 0.3) + prof)))
            lignes.append(ligne)
        teintes = {}
        for k in range(len(lignes) - 1):
            for i in range(n):
                j = (i + 1) % n
                f = bm.faces.new((lignes[k][i], lignes[k][j], lignes[k + 1][j], lignes[k + 1][i]))
                t = (profil[k][3] + profil[k + 1][3]) / 2
                teinte = melange(ROCHE, ROCHE_BASSE, t)
                if k == 0:
                    teinte = melange(SABLE, ROCHE, 0.35)
                teintes[f.calc_center_median().freeze()] = melange(teinte, ROCHE_BASSE, 0.10 if (i // 3 + k) % 2 else 0.0)
        bm.faces.new(lignes[-1])
        self._ajouter(m, bm, lambda c: (*lineaire(teintes.get(c.copy().freeze(), ROCHE_BASSE))[:3], 0.0))


# ---------------------------------------------------------------- rubans et dalles

def le_long(points, pas=0.12):
    """Ligne passant par `points` (Catmull-Rom), à pas à peu près régulier."""
    p = [Vector(q) for q in points]
    p = [2 * p[0] - p[1]] + p + [2 * p[-1] - p[-2]]
    res = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1], p[i], p[i + 1], p[i + 2]
        n = max(2, round((c - b).length / pas))
        for j in range(n):
            t = j / n
            res.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return res + [p[-2]]


def bande(axe, marge, bouts=9):
    """Contour arrondi à `marge` mètres autour d’une ligne ouverte (repère de Blender, dans le plan)."""
    n = len(axe)
    gauche, droite = [], []
    for i, p in enumerate(axe):
        t = (axe[min(i + 1, n - 1)] - axe[max(i - 1, 0)]).normalized()
        o = Vector((-t.y, t.x))
        gauche.append(p + o * marge)
        droite.append(p - o * marge)
    res = []
    for ligne, centre, depuis in ((droite, axe[-1], axe[-2]), (gauche[::-1], axe[0], axe[1])):
        res.extend(ligne)
        t = (centre - depuis).normalized()
        a0 = math.atan2(t.y, t.x) - math.pi / 2
        res.extend(centre + marge * Vector((math.cos(a0 + math.pi * i / bouts), math.sin(a0 + math.pi * i / bouts))) for i in range(1, bouts))
    return [(p.x, p.y) for p in res]


# ---------------------------------------------------------------- quai à deux étages

HAUT_BAS, HAUT_HAUT = 0.42, 1.34


def quai(places_bas, places_haut):
    """Deux estrades en arc, comme la place de départ du plateau : celle du haut se voit par-dessus les têtes de celle du bas."""
    m = Modele("quai", sol=False)
    bas = [Vector((x, -z)) for x, z in places_bas]
    haut = [Vector((x, -z)) for x, z in places_haut]
    axe_bas, axe_haut = le_long(bas), le_long(haut)
    # étage du bas : marche, plancher, filet clair au bord
    m.plaque(bande(axe_bas, 1.07), 0.60, "releve", position=(0, 0, 0.22 - 0.30), biseau=0.05)
    m.plaque(bande(axe_bas, 0.92), 0.30, ALLEE, position=(0, 0, HAUT_BAS - 0.15), biseau=0.05)
    # étage du haut : soubassement à panneaux, corniche, plancher
    m.plaque(bande(axe_haut, 0.84), 1.30, "releve", position=(0, 0, HAUT_HAUT - 0.16 - 0.65), biseau=0.04)
    m.plaque(bande(axe_haut, 0.95), 0.10, "trait", position=(0, 0, HAUT_HAUT - 0.21), biseau=0.03)
    m.plaque(bande(axe_haut, 0.90), 0.22, ALLEE, position=(0, 0, HAUT_HAUT - 0.11), biseau=0.05)
    # poteaux du soubassement
    n = len(axe_haut)
    for x in (-3.15, -2.35, -1.55, -0.75, 0.75, 1.55, 2.35, 3.15):
        i = min(max(min(range(n), key=lambda j: abs(axe_haut[j].x - x)), 1), n - 2)
        t = (axe_haut[i + 1] - axe_haut[i - 1]).normalized()
        o = Vector((t.y, -t.x))
        if o.y > 0:
            o = -o
        p = axe_haut[i] + o * 0.86
        m.boite((0.12, 0.10, 1.0), ALLEE_CLAIRE, position=(p.x, p.y, 0.62), rotation=(0, 0, math.degrees(math.atan2(t.y, t.x))), biseau=0.02)
    # un chevron par travée, tourné vers l’escalier du milieu
    for x in (-2.75, -1.95, -1.15, 1.15, 1.95, 2.75):
        k = min(range(n), key=lambda i: abs(axe_haut[i].x - x))
        t = (axe_haut[min(k + 1, n - 1)] - axe_haut[max(k - 1, 0)]).normalized()
        o = Vector((t.y, -t.x))
        p = axe_haut[k] + o * 0.845
        s = -1 if x > 0 else 1
        coins = [(s * a, b) for a, b in ((0.15, 0), (-0.05, 0.20), (-0.17, 0.20), (0.03, 0), (-0.17, -0.20), (-0.05, -0.20))]
        m.plaque(coins if s > 0 else coins[::-1], 0.04, "trait", position=(p.x, p.y, 0.74), rotation=(90, 0, math.degrees(math.atan2(t.y, t.x))), biseau=0.0)
    # balises au bord, comme une piste : devant, sur la marche du bas ; derrière, sur la corniche
    for axe, marge, h, nb in ((axe_bas, 0.995, HAUT_BAS - 0.20, 13), (axe_haut, 0.925, HAUT_HAUT - 0.21, 11)):
        for i in range(nb):
            k = round((len(axe) - 1) * i / (nb - 1))
            t = (axe[min(k + 1, len(axe) - 1)] - axe[max(k - 1, 0)]).normalized()
            p = axe[k] + Vector((t.y, -t.x)) * marge
            m.revolution([(0.062, 0), (0.062, 0.035), (0.04, 0.065), (0, 0.07)], "lampe", position=(p.x, p.y, h), cotes=9)
    # emplacements : bague nuit et bague claire ; le disque du milieu est posé par Godot, à la couleur du joueur
    for liste, h, rang in ((bas, HAUT_BAS, 0), (haut, HAUT_HAUT, 5)):
        for i, p in zip((3, 1, 0, 2, 4), liste):
            m.revolution([(0, 0.03), (0.70, 0.03), (0.715, 0.065), (0.765, 0.065), (0.79, 0.05), (0.79, -0.02)], "trait", position=(p.x, p.y, h), cotes=28)
            m.ancre("Place_%d" % (rang + i), (p.x, p.y, h + 0.055))
    return m


def escalier(largeur=1.05, marches=4, haut=HAUT_HAUT, bas=HAUT_BAS, pas=0.26):
    """Marches de bois entre les deux étages. Origine : pied de la plus basse, l’avant vers la caméra."""
    m = Modele("escalier", sol=False)
    for i in range(marches):
        h = bas + (haut - bas) * (i + 1) / (marches + 1)
        m.boite((largeur, pas + 0.05, 0.10), "ambre" if i % 2 else "D98A55", position=(0, pas * (i + 0.5), h - 0.05), biseau=0.02)
        m.boite((largeur - 0.16, pas, h - 0.02), "terre", position=(0, pas * (i + 0.5) + 0.04, (h - 0.10) / 2), biseau=0.0)
    for c in (1, -1):
        m.tube([(c * (largeur / 2 + 0.03), -0.04, bas), (c * (largeur / 2 + 0.03), pas * marches, haut - 0.02)], 0.05, "releve", cotes=7)
    return m


# ---------------------------------------------------------------- la fusée et sa tour

def pas_de_tir():
    """Aire de lancement : le quai des navettes, en plus large."""
    m = Modele("pas_de_tir", sol=False)

    def pans(r):
        return [(r * math.cos(math.tau * (i + 0.5) / 8), r * math.sin(math.tau * (i + 0.5) / 8)) for i in range(8)]

    m.plaque(pans(1.62), 0.50, "terre", position=(0, 0, 0.03), biseau=0.06)
    m.plaque(pans(1.48), 0.18, "brume", position=(0, 0, 0.35), biseau=0.05)
    m.revolution([(1.02, 0), (1.04, 0.03), (1.20, 0.03), (1.22, 0)], "releve", position=(0, 0, 0.435), cotes=28)
    for i in range(8):
        a = math.tau * i / 8
        m.revolution([(0, 0), (0.10, 0), (0.10, 0.07), (0.07, 0.11), (0, 0.12)], "store" if i % 2 else "lampe", position=(1.33 * math.cos(a), 1.33 * math.sin(a), 0.43), cotes=8)
    return m


def fusee():
    """La promesse de l’écran. Même famille que l’arrosoir : tôle émaillée crème, bande menthe, liserés bleu nuit, corail. 4,3 m."""
    m = Modele("fusee", sol=False)
    # tuyère et jupe
    m.revolution([(0, 0.10), (0.30, 0.10), (0.42, 0.02), (0.46, 0.06), (0.36, 0.34), (0, 0.34)], "nuit", cotes=18)
    m.revolution([(0.34, 0.30), (0.52, 0.34), (0.56, 0.44), (0.52, 0.54), (0, 0.54)], "releve", cotes=24)
    # corps
    corps = [(0.50, 0.50), (0.66, 0.80), (0.765, 1.20), (0.80, 1.62)]
    m.revolution(corps, "lampe", cotes=28)
    m.revolution([(0.80, 1.62), (0.835, 1.64), (0.825, 1.88), (0.785, 1.90)], "boutique", cotes=28)
    m.revolution([(0.785, 1.90), (0.755, 2.20), (0.70, 2.50), (0.62, 2.80), (0.53, 3.02)], "lampe", cotes=28)
    m.revolution([(0.53, 2.98), (0.60, 3.00), (0.60, 3.09), (0.54, 3.12), (0, 3.12)], "releve", cotes=28)
    # nez, boule et antenne
    m.revolution([(0.54, 3.10), (0.46, 3.36), (0.32, 3.66), (0.16, 3.88), (0.09, 3.94)], "store", cotes=24)
    m.sphere(0.125, "lampe", position=(0, 0, 4.02), cotes=12, etages=8)
    # ailerons en feuille, cerclés de nuit par le contour
    aileron = [(0.0, 1.55), (0.22, 1.36), (0.52, 0.92), (0.72, 0.42), (0.76, 0.02), (0.66, -0.02), (0.46, 0.22), (0.24, 0.40), (0.0, 0.46)]
    for a in (0, 90, 180, 270):
        r = math.radians(a + 45)
        m.plaque(aileron, 0.15, "store", position=(0.60 * math.cos(r), 0.60 * math.sin(r), 0.10), rotation=(90, 0, a + 45), biseau=0.045)
        m.plaque([(0.20, 1.02), (0.42, 0.76), (0.52, 0.52), (0.30, 0.56), (0.18, 0.66)], 0.19, "FF9478", position=(0.60 * math.cos(r), 0.60 * math.sin(r), 0.10), rotation=(90, 0, a + 45), biseau=0.0)
    # rivets de la jupe, puis hublots : la vitre est posée par Godot, elle s’allume quand la fusée peut partir
    for i in range(14):
        a = math.tau * (i + 0.5) / 14
        m.sphere(0.035, "trait", position=(0.70 * math.cos(a), 0.70 * math.sin(a), 0.90), cotes=6, etages=4)
    for k, (z, r, rayon_corps, pente) in enumerate(((2.32, 0.25, 0.735, 10), (2.84, 0.10, 0.605, 19))):
        m.revolution([(r * 0.62, 0.0), (r * 0.72, 0.07), (r * 1.10, 0.09), (r * 1.22, 0.05), (r * 1.22, -0.10)], "releve", position=(0, -rayon_corps + 0.02, z), rotation=(90 - pente, 0, 0), cotes=22)
        m.revolution([(0, 0.0), (r * 0.80, 0.0), (r * 0.80, 0.03), (0, 0.05)], "nuit", position=(0, -rayon_corps + 0.01, z), rotation=(90 - pente, 0, 0), cotes=16)
        m.ancre("Hublot_%d" % k, (0, -rayon_corps - 0.035, z))
    # porte ouverte, vers le quai
    porte = [(-0.27, 0.0)] + [(0.27 * math.cos(math.pi * i / 8), 0.42 + 0.27 * math.sin(math.pi * i / 8)) for i in range(9)][::-1] + [(0.27, 0.0)]
    m.plaque(porte, 0.12, "releve", position=(0, -0.735, 0.76), rotation=(98, 0, 0), biseau=0.03, echelle=(1.18, 1.12, 1))
    m.plaque(porte, 0.16, "nuit", position=(0, -0.745, 0.79), rotation=(98, 0, 0), biseau=0.0)
    m.ancre("Vapeur", (0, 0, 0.12))
    return m


def tour(haut=3.45):
    """Portique de lancement : deux montants, des croisillons, deux bras vers la fusée (−X vers +X), et une plante qui grimpe."""
    m = Modele("tour", sol=False)
    m.boite((0.86, 0.62, 0.22), "releve", position=(0, 0, 0.11), biseau=0.04)
    for x in (-0.24, 0.24):
        m.boite((0.11, 0.11, haut), "trait", position=(x, 0, haut / 2 + 0.1), biseau=0.02)
    n = 5
    for i in range(n + 1):
        z = 0.42 + (haut - 0.5) * i / n
        m.boite((0.52, 0.08, 0.08), "brume", position=(0, 0, z), biseau=0.015)
        if i < n:
            s = 1 if i % 2 else -1
            m.tube([(-0.22 * s, 0.0, z), (0.22 * s, 0.0, z + (haut - 0.5) / n)], 0.032, "brume", cotes=5)
    for z, l in ((haut - 0.62, 0.95), (haut - 1.72, 0.80)):
        m.boite((l, 0.14, 0.12), "releve", position=(0.24 + l / 2, 0, z), biseau=0.03)
        m.boite((0.12, 0.30, 0.24), "store", position=(0.24 + l, 0, z), biseau=0.04)
    m.revolution([(0, 0), (0.30, 0), (0.34, 0.05), (0.30, 0.12), (0, 0.12)], "releve", position=(0, 0, haut + 0.08), cotes=14)
    m.sphere(0.13, "store", position=(0, 0, haut + 0.30), cotes=12, etages=8)
    # vrille et feuilles, comme sur l’arche du départ
    vr = [(0.24 * math.cos(i * 0.62) * 1.15, 0.13 * math.sin(i * 0.62) * 1.3, 0.2 + i * (haut * 0.62) / 26) for i in range(27)]
    m.tube(vr, [0.05 - 0.028 * i / 26 for i in range(27)], "feuille", cotes=6)
    for i, az in ((4, 200), (9, -40), (14, 215), (19, -70), (25, 250)):
        m.feuille(az, 0.42, 0.13, 40, 70, ("feuille_claire", "feuille")[i % 2], base=vr[i], epaisseur=0.04, n=3)
    m.ancre("Guirlande_1", (-0.02, -0.08, haut + 0.02))
    return m


# ---------------------------------------------------------------- le phare du Blink

def phare(haut=1.55):
    """Petit phare émaillé : le Blink flotte au-dessus et sert de lampe. Aucun jaune ici, il est réservé à l’œil."""
    m = Modele("phare", sol=False)
    m.revolution([(0, -0.10), (0.62, -0.10), (0.64, 0.10), (0.54, 0.20), (0, 0.20)], "trait", cotes=20)
    etages = [(0.44, 0.18), (0.39, haut * 0.36), (0.345, haut * 0.68), (0.31, haut)]
    for i, teinte in enumerate(("lampe", "releve", "lampe")):
        m.revolution([etages[i], etages[i + 1]], teinte, cotes=20)
    m.revolution([(0.30, haut - 0.02), (0.50, haut + 0.05), (0.53, haut + 0.09), (0.53, haut + 0.17), (0.48, haut + 0.20), (0.40, haut + 0.16), (0, haut + 0.16)], "releve", cotes=22)
    m.revolution([(0, 0), (0.24, 0), (0.27, 0.03), (0.22, 0.10), (0, 0.12)], "brume", position=(0, 0, haut + 0.155), cotes=16)
    porte = [(-0.13, 0.0), (-0.13, 0.26)] + [(-0.13 * math.cos(math.pi * i / 6), 0.26 + 0.13 * math.sin(math.pi * i / 6)) for i in range(1, 6)] + [(0.13, 0.26), (0.13, 0.0)]
    m.plaque(porte[::-1], 0.08, "nuit", position=(0.05, -0.425, 0.20), rotation=(86, 0, 0), biseau=0.0)
    m.ancre("Blink", (0, 0, haut + 0.80))
    m.ancre("Guirlande_0", (0.46, -0.10, haut + 0.12))
    return m


# ---------------------------------------------------------------- bagages et plantes

def valise(m, l, h, e, teinte, sangle, position, rotation=(0, 0, 0)):
    """Valise debout, face à la caméra : coque, deux sangles, poignée, coins."""
    t = _matrice(position, rotation)

    def place(x, y, z):
        return tuple(t @ Vector((x, y, z)))

    m.boite((l, e, h), teinte, position=place(0, 0, h / 2), rotation=rotation, biseau=0.07, segments=2)
    for x in (-l * 0.27, l * 0.27):
        m.boite((0.075, e + 0.035, h + 0.03), sangle, position=place(x, 0, h / 2), rotation=rotation, biseau=0.015)
    m.tube([place(-0.12, 0, h - 0.02), place(-0.11, 0, h + 0.09), place(0.11, 0, h + 0.09), place(0.12, 0, h - 0.02)], 0.028, "nuit", cotes=6)


def bagages():
    """Trois valises qui attendent, avec leurs étiquettes. Largeur 1,5 m."""
    m = Modele("bagages", sol=False)
    valise(m, 0.86, 0.62, 0.32, "store", "lampe", (0.10, 0, 0), (0, 0, 8))
    valise(m, 0.62, 0.44, 0.28, "boutique", "releve", (0.14, 0.02, 0.62), (0, 0, -10))
    valise(m, 0.56, 0.78, 0.30, "lilas", "lampe", (-0.60, 0.10, 0), (0, 0, 24))
    m.revolution([(0, 0), (0.115, 0), (0.115, 0.025), (0, 0.025)], "ciel", position=(0.12, -0.175, 0.32), rotation=(90, 0, 8), cotes=14)
    return m


def fleurs(teinte, coeur, graine=1, nombre=3):
    """Fleurs rondes du plateau (`formes.gd`), en plus léger."""
    m = Modele("fleurs", sol=False)
    alea = hasard(graine)
    for k in range(nombre):
        a = math.tau * k / nombre + alea.uniform(-0.4, 0.4)
        d = 0.0 if k == 0 else alea.uniform(0.26, 0.40)
        x, y, h, r = d * math.cos(a), d * math.sin(a), alea.uniform(0.38, 0.60), alea.uniform(0.13, 0.17)
        m.tube([(x, y, -0.03), (x, y, h)], 0.03, "feuille_sombre", cotes=4)
        for i in range(5):
            b = math.tau * i / 5 + h * 9
            m.sphere(r * 0.66, teinte, position=(x + math.cos(b) * r * 0.74, y + math.sin(b) * r * 0.74, h), cotes=6, etages=3, echelle=(1, 1, 0.55))
        m.sphere(r * 0.55, coeur, position=(x, y, h + r * 0.16), cotes=6, etages=4, echelle=(1, 1, 0.7))
        m.feuille(math.degrees(a) + 40, 0.26, 0.07, 50, 60, "feuille", base=(x, y, 0.0), epaisseur=0.03, n=2)
    return m


def touffe(graine=1, brins=6, longueur=0.55):
    m = Modele("touffe", sol=False)
    alea = hasard(graine)
    for i in range(brins):
        m.feuille(360 * i / brins + alea.uniform(-15, 15), longueur * alea.uniform(0.8, 1.15), 0.075, alea.uniform(62, 80), 55, ("feuille", "feuille_claire", "feuille_sombre")[i % 3], base=(0, 0, -0.03), epaisseur=0.035, n=3)
    return m


# ---------------------------------------------------------------- le ciel : sans contour, tiré vers la nuit

def saturne(rayon):
    """La destination : la Saturne de l’arche, en grand. Bandes de sable, anneau crème, le tout voilé de nuit."""
    m = Modele("saturne", sol=False)

    def loin(h, t=0.56):
        return melange(h, "14206E", t)

    def bandes(c, n):
        h = c.z / rayon
        return loin("E9A35C") if h > 0.52 or -0.05 < h < 0.18 else (loin("D98A55") if h > 0.18 or h < -0.42 else loin("F3CFA0"))

    m.sphere(rayon, bandes, cotes=56, etages=30)
    for r0, r1, teinte in ((1.32, 1.62, loin("FFF3D6")), (1.68, 1.90, loin("B9C2F0", 0.62))):
        e = rayon * 0.015
        m.revolution([(rayon * r0, -e), (rayon * r1, -e), (rayon * r1, e), (rayon * r0, e), (rayon * r0, -e)], teinte, cotes=84)
    return m


def ilot_lointain(graine, arbre=True):
    """Morceau d’îlot au loin, avec un arbre : le même monde, plus petit et plus bleu."""
    m = Modele("ilot_lointain", sol=False)

    def loin(h, t=0.28):
        return melange(h, "14206E", t)

    m.boule(1.0, lambda c, n: loin("AAD284") if n.z > 0.55 else loin("B8645A" if c.z > -0.35 else "5E3550"), (0, 0, 0), graine, bosses=0.14, cotes=13, etages=8, echelle=(1.35, 1.0, 0.62))
    if arbre:
        m.tube([(0.1, 0, 0.4), (0.1, 0, 1.0)], 0.10, loin("8E4436"), cotes=6)
        m.boule(0.50, loin("2FBF8C"), (0.1, 0, 1.30), graine + 2, bosses=0.10, cotes=11, etages=7, echelle=(1, 1, 0.9))
        m.boule(0.28, loin("8CEBC2"), (0.42, -0.1, 1.12), graine + 3, bosses=0.10, cotes=9, etages=6)
    return m

"""Les neuf objets de la Station, la Graine de la Serre, le paquet qui cache un achat et l’étal qui les présente.

Un objet tient dans un cube d’environ 1,3 m, pied à l’origine, face à la caméra (−Y). Silhouettes des icônes du
téléphone (`IconeObjet`, `apps/web/src/da/index.tsx`), pour qu’on reconnaisse le même objet sur les deux écrans.
Aucun jaune : il est réservé au Blink (la banane est vert pomme).
"""
import math

from mathutils import Matrix, Vector

from atelier import Modele

FINITION = {"bas": 0.86, "occlusion": 0.40, "portee": 0.5}
POMME, LAGON, ROSE, MANDARINE = "C8F290", "5FE6E0", "FF7FB2", "FF9A3D"


def objet(nom):
    return Modele("objet_" + nom, sol=False)


def tourner(m, debut, pivot, rx=0, ry=0, rz=0, glisse=(0, 0, 0)):
    """Tourne (degrés) puis déplace tout ce qui a été ajouté depuis le sommet `debut`."""
    p = Vector(pivot)
    t = Matrix.Translation(p + Vector(glisse)) @ Matrix.Rotation(math.radians(rz), 4, "Z") @ Matrix.Rotation(math.radians(ry), 4, "Y") @ Matrix.Rotation(math.radians(rx), 4, "X") @ Matrix.Translation(-p)
    for i in range(debut, len(m.sommets)):
        m.sommets[i] = t @ m.sommets[i]


POINTS = {1: [(0, 0)], 2: [(-1, 1), (1, -1)], 3: [(-1, 1), (0, 0), (1, -1)], 4: [(-1, -1), (-1, 1), (1, -1), (1, 1)], 5: [(-1, -1), (-1, 1), (1, -1), (1, 1), (0, 0)], 6: [(-1, -1), (-1, 0), (-1, 1), (1, -1), (1, 0), (1, 1)]}


def cube(m, c, centre, couleur, points, devant, droite, dessus):
    """Dé de côté `c` : trois faces visibles."""
    x, y, z = centre
    m.boite((c, c, c), couleur, position=centre, biseau=c * 0.16, segments=3)
    r, e, h = c * 0.085, c * 0.25, c / 2
    for n, face in ((devant, "y"), (droite, "x"), (dessus, "z")):
        for u, v in POINTS[n]:
            pos, rot = {"y": ((x + u * e, y - h + 0.004, z + v * e), (90, 0, 0)), "x": ((x + h - 0.004, y + u * e, z + v * e), (0, 90, 0)), "z": ((x + u * e, y + v * e, z + h - 0.004), (0, 0, 0))}[face]
            m.revolution([(0, -0.02), (r, -0.02), (r, 0.012), (0, 0.012)], points, position=pos, rotation=rot, cotes=14)


def fleche(l, tete, h, corps):
    """Contour d’une flèche vers +X, centrée."""
    return [(-l / 2, -corps / 2), (l / 2 - tete, -corps / 2), (l / 2 - tete, -h / 2), (l / 2, 0), (l / 2 - tete, h / 2), (l / 2 - tete, corps / 2), (-l / 2, corps / 2)]


def de_double():
    m = objet("de_double")
    cube(m, 0.66, (0, 0, 0), "ciel", "nuit", 2, 3, 4)
    tourner(m, 0, (0, 0, 0), rx=16, ry=-10, rz=-24, glisse=(0.30, 0.22, 0.86))
    d = len(m.sommets)
    cube(m, 0.72, (0, 0, 0), "lampe", "nuit", 5, 1, 6)
    tourner(m, d, (0, 0, 0), rx=14, ry=8, rz=-30, glisse=(-0.24, -0.16, 0.44))
    return m


def de_choisi():
    m = objet("de_choisi")
    cube(m, 0.74, (0, 0, 0.64), "lampe", "nuit", 6, 2, 3)
    tourner(m, 0, (0, 0, 0.64), rx=10, rz=-16)
    for s, z in ((1, 1.21), (-1, 0.07)):
        m.plaque([(-0.30, -0.10), (0.30, -0.10), (0.0, 0.17)], 0.20, "boutique", position=(0, -0.05, z), rotation=(90, 0 if s > 0 else 180, 0), biseau=0.05, segments=2)
    return m


def main_baladeuse():
    m = objet("main_baladeuse")
    m.revolution([(0, 0), (0.30, 0), (0.34, 0.05), (0.30, 0.13), (0, 0.13)], "store", position=(-0.08, 0, 0), cotes=22)
    ressort = [(-0.08 + 0.16 * math.cos(a), 0.16 * math.sin(a), 0.12 + 0.34 * a / (math.tau * 3)) for a in [math.tau * 3 * i / 48 for i in range(49)]]
    m.tube(ressort, 0.035, "argent", cotes=7)
    m.revolution([(0, 0.44), (0.23, 0.44), (0.27, 0.49), (0.27, 0.56), (0.21, 0.60), (0, 0.60)], "lampe", position=(-0.08, 0, 0), cotes=20)
    m.sphere(0.30, "lilas", position=(-0.06, 0, 0.82), cotes=20, etages=12, echelle=(1.0, 0.72, 0.95))
    for x, h, inc in ((-0.27, 1.20, -10), (-0.08, 1.29, -1), (0.11, 1.22, 8)):
        dx = math.sin(math.radians(inc)) * 0.30
        m.tube([(x * 0.8, 0.02, 0.92), (x + dx * 0.4, -0.02, 1.08), (x + dx, -0.10, h)], [0.105, 0.10, 0.085], "lilas", cotes=12)
        m.sphere(0.086, "lilas", position=(x + dx, -0.10, h), cotes=12, etages=8)
    m.tube([(0.10, -0.04, 0.78), (0.32, -0.14, 0.86), (0.36, -0.20, 1.00)], [0.12, 0.10, 0.08], "lilas", cotes=12)
    m.sphere(0.081, "lilas", position=(0.36, -0.20, 1.00), cotes=12, etages=8)
    m.revolution([(0, -0.045), (0.21, -0.045), (0.23, -0.02), (0.23, 0.02), (0.21, 0.045), (0, 0.045)], "argent", position=(0.10, -0.28, 0.86), rotation=(78, 0, -12), cotes=24)
    m.revolution([(0, 0.0), (0.11, 0.0), (0.11, 0.06), (0, 0.06)], "trait", position=(0.10, -0.28, 0.86), rotation=(78, 0, -12), cotes=4)
    return m


def blason(k, dz=0.0):
    droite = [(0.0, 1.24), (0.24, 1.17), (0.50, 1.10), (0.52, 0.78), (0.46, 0.48), (0.28, 0.20), (0.0, 0.02)]
    pts = droite + [(-x, z) for x, z in reversed(droite[1:-1])]
    return [(x * k, (z - 0.64) * k + dz) for x, z in pts][::-1]


def bouclier():
    m = objet("bouclier")
    m.plaque(blason(1.0), 0.20, "argent", position=(0, 0, 0.64), rotation=(90, 0, 0), biseau=0.06, segments=2)
    m.plaque(blason(0.78), 0.12, "bleue", position=(0, -0.09, 0.64), rotation=(90, 0, 0), biseau=0.045, segments=2)
    chevron = [(-0.26, 0.10), (0.0, -0.14), (0.26, 0.10), (0.26, 0.28), (0.0, 0.04), (-0.26, 0.28)]
    m.plaque(chevron, 0.10, "lampe", position=(0, -0.15, 0.60), rotation=(90, 0, 0), biseau=0.03, segments=2)
    tourner(m, 0, (0, 0, 0.6), rz=-14, rx=-4)
    return m


def ancre():
    m = objet("ancre")
    m.tube([(0, 0, 0.10), (0, 0, 1.00)], [0.105, 0.085], "brume", cotes=14)
    m.anneau(0.13, 0.055, "brume", position=(0, 0, 1.13), rotation=(90, 0, 0), cotes=22, section=10)
    m.tube([(-0.30, 0, 0.86), (0.30, 0, 0.86)], 0.065, "store", cotes=12)
    for s in (-1, 1):
        m.sphere(0.10, "store", position=(s * 0.32, 0, 0.86), cotes=14, etages=8)
    arc = [(0.50 * math.sin(a), 0, 0.60 - 0.50 * math.cos(a)) for a in [math.radians(-82 + 164 * i / 20) for i in range(21)]]
    m.tube(arc, [0.06 + 0.05 * math.sin(math.pi * i / 20) for i in range(21)], "brume", cotes=14)
    for s in (-1, 1):
        m.plaque([(-0.17, -0.06), (0.17, -0.06), (0.0, 0.24)], 0.17, "brume", position=(s * 0.51, 0, 0.55), rotation=(90, s * -12, 0), biseau=0.04, segments=2)
    corde = [(0.135 * math.cos(a) * 1.0, 0.135 * math.sin(a), 0.36 + 0.24 * a / (math.tau * 2.5)) for a in [math.tau * 2.5 * i / 40 for i in range(41)]]
    m.tube(corde, 0.042, "ambre", cotes=7)
    return m


def demi_tour():
    m = objet("demi_tour")
    r1, r2, z = 0.43, 0.17, 0.74
    ext = [(r1 * math.cos(a), z + r1 * math.sin(a)) for a in [math.pi * i / 18 for i in range(19)]]
    inte = [(r2 * math.cos(a), z + r2 * math.sin(a)) for a in [math.pi * (1 - i / 14) for i in range(15)]]
    contour = [(r1, 0.52), *ext, (-r1, 0.04), (-r2, 0.04), *inte, (r2, 0.52), (0.02, 0.52), (0.30, 0.10), (0.58, 0.52)]
    m.plaque(contour[::1], 0.26, POMME, rotation=(90, 0, 0), biseau=0.06, segments=2)
    tourner(m, 0, (0, 0, 0.6), rz=-16)
    return m


def cle_navette():
    m = objet("cle_navette")
    m.anneau(0.25, 0.09, LAGON, position=(0, 0, 0.93), rotation=(90, 0, 0), cotes=26, section=12)
    m.sphere(0.11, "store", position=(0, 0, 0.93), cotes=16, etages=10)
    m.tube([(0, 0, 0.80), (0, 0, 0.93)], 0.03, "store", cotes=8)
    m.tube([(0, 0, 0.62), (0, 0, 0.04)], 0.085, LAGON, cotes=14)
    m.revolution([(0, 0), (0.14, 0), (0.15, 0.05), (0.13, 0.10), (0, 0.10)], "lampe", position=(0, 0, 0.55), cotes=18)
    for z, l in ((0.10, 0.27), (0.29, 0.20)):
        m.boite((l, 0.13, 0.12), LAGON, position=(0.04 + l / 2, 0, z), biseau=0.03, segments=2)
    tourner(m, 0, (0, 0, 0.6), ry=28, rz=-14)
    return m


def peau_de_banane():
    """Pelure posée debout, quatre pans qui retombent : dehors vert pomme, dedans crème, bouts bruns."""
    m = objet("peau_de_banane")
    for az in (-128, -52, 38, 142):
        a = math.radians(az)
        ux, uy = math.cos(a), math.sin(a)
        ligne = [(0.10, 0.80), (0.24, 0.80), (0.42, 0.66), (0.56, 0.44), (0.66, 0.20), (0.78, 0.05)]
        large = [0.13, 0.20, 0.23, 0.21, 0.15, 0.05]
        dehors = [[(ux * r - uy * w * k, uy * r + ux * w * k, z - 0.05 * abs(k)) for k in (-1, -0.5, 0, 0.5, 1)] for (r, z), w in zip(ligne, large)]
        dedans = [[(ux * (r - 0.05) - uy * w * 0.8 * k, uy * (r - 0.05) + ux * w * 0.8 * k, z - 0.075) for k in (-1, 0, 1)] for (r, z), w in zip(ligne, large)]
        m.nappe(dehors, 0.07, POMME)
        m.nappe(dedans, 0.05, "lampe")
        m.sphere(0.055, "braise", position=(ux * 0.79, uy * 0.79, 0.05), cotes=10, etages=6)
    m.revolution([(0, 0.70), (0.20, 0.70), (0.19, 0.84), (0.12, 0.98), (0.085, 1.12), (0.08, 1.24), (0, 1.24)], POMME, cotes=14, deformer=lambda v: Vector((v.x + 0.22 * max(v.z - 0.8, 0) ** 1.4, v.y, v.z)))
    m.revolution([(0, 0), (0.09, 0), (0.085, 0.09), (0, 0.10)], "braise", position=(0.068, 0, 1.21), rotation=(0, 16, 0), cotes=12)
    return m


def echangeur():
    m = objet("echangeur")
    m.plaque(fleche(1.16, 0.42, 0.56, 0.24), 0.22, ROSE, position=(0.02, -0.06, 0.92), rotation=(90, 0, 0), biseau=0.055, segments=2)
    m.plaque(fleche(1.16, 0.42, 0.56, 0.24), 0.22, "ciel", position=(-0.02, 0.06, 0.32), rotation=(90, 0, 180), biseau=0.055, segments=2)
    tourner(m, 0, (0, 0, 0.6), rz=-12)
    return m


def graine():
    """Grosse graine rayée d’où sort déjà une pousse à deux feuilles."""
    m = objet("graine")

    def rayure(c, n):
        a = math.degrees(math.atan2(c.y, c.x)) % 45
        return "6E3460" if 15 < a < 30 else "lampe"

    m.revolution([(0, 0.0), (0.17, 0.02), (0.33, 0.12), (0.40, 0.28), (0.37, 0.48), (0.25, 0.68), (0.11, 0.84), (0.05, 0.90), (0, 0.91)], rayure, cotes=24, deformer=lambda v: type(v)((v.x, v.y * 0.72, v.z)))
    tourner(m, 0, (0, 0, 0.1), rx=8, ry=-16, rz=-14)
    x = -0.20
    m.tube([(x, 0.02, 0.82), (x + 0.02, 0.0, 0.96), (x + 0.06, -0.02, 1.04)], [0.06, 0.05, 0.05], "feuille", cotes=9)
    m.feuille(-12, 0.50, 0.17, 38, 66, POMME, base=(x + 0.05, -0.02, 1.02), epaisseur=0.055, pli=0.24, n=6)
    m.feuille(196, 0.40, 0.14, 50, 70, "feuille_claire", base=(x + 0.06, -0.02, 1.02), epaisseur=0.055, pli=0.24, n=6)
    return m


def paquet():
    """Ce qu’un joueur vient d’acheter : l’inventaire est secret, la télé ne montre qu’un paquet fermé."""
    m = Modele("paquet", sol=False)
    m.boite((0.92, 0.80, 0.70), "brume", position=(0, 0, 0.35), biseau=0.07, segments=2)
    m.boite((1.00, 0.88, 0.20), "argent", position=(0, 0, 0.76), biseau=0.06, segments=2)
    m.boite((0.20, 0.90, 0.89), "store", position=(0, 0, 0.435), biseau=0.02)
    for s in (-1, 1):
        boucle = [(s * (0.02 + 0.26 * math.sin(a)), 0.0, 0.90 + 0.15 * (1 - math.cos(a)) * (1 if a < math.pi else 1)) for a in [math.tau * i / 16 for i in range(17)]]
        m.tube([(x + s * 0.12 * (1 - math.cos(math.tau * i / 16)), y, z) for i, (x, y, z) in enumerate(boucle)], 0.055, "store", cotes=9)
    m.sphere(0.10, "store", position=(0, 0, 0.90), cotes=14, etages=8)
    return m


# L’étal, vu de face à 15 m : 1 unité vaut environ 100 px sur la télé. Godot lit les ancres pour poser objets et textes.
LARGEUR, COLONNES, RANGS, PAS_Z, BAS = 13.4, 3, 3, 1.68, 1.02


def etal():
    m = Modele("etal", sol=False)
    haut = BAS + RANGS * PAS_Z
    demi = LARGEUR / 2
    # le quai de bois où l’étal et le client sont posés
    m.boite((LARGEUR + 5.0, 9.0, 0.5), "terre", position=(0, -2.4, -0.27), biseau=0.12, segments=2)
    for i in range(6):
        m.boite((LARGEUR + 4.6, 1.38, 0.06), "BF7F48", position=(0, -6.0 + i * 1.45, 0.0), biseau=0.02)
    m.boite((LARGEUR - 0.3, 0.20, haut + 0.2), "releve", position=(0, 1.10, haut / 2), biseau=0.0)
    for s in (-1, 1):
        m.boite((0.34, 1.7, haut + 0.5), "terre", position=(s * (demi - 0.17), 0.35, haut / 2 + 0.1), biseau=0.07, segments=2)
    for r in range(RANGS):
        z = BAS + r * PAS_Z
        m.boite((LARGEUR - 0.6, 1.5, 0.15), "ambre", position=(0, 0.32, z - 0.075), biseau=0.04, segments=2)
        m.boite((LARGEUR - 0.6, 0.08, 0.22), "terre", position=(0, -0.44, z - 0.10), biseau=0.03, segments=2)
    # l’ardoise du comptoir : Godot y écrit ce que fait l’objet mis en avant
    m.boite((LARGEUR - 0.2, 0.30, BAS - 0.14), "terre", position=(0, -0.52, (BAS - 0.14) / 2 + 0.02), biseau=0.05, segments=2)
    m.boite((LARGEUR - 0.6, 0.10, BAS - 0.38), "nuit", position=(0, -0.66, (BAS - 0.14) / 2 + 0.02), biseau=0.03, segments=2)
    m.ancre("Ardoise", (0, -0.72, (BAS - 0.14) / 2 + 0.02))
    pas = (LARGEUR - 0.7) / COLONNES
    for r in range(RANGS):
        for c in range(COLONNES):
            x = -demi + 0.35 + c * pas
            z = BAS + (RANGS - 1 - r) * PAS_Z
            i = r * COLONNES + c
            m.ancre("Objet_%d" % i, (x + 0.86, 0.10, z))
            m.ancre("Texte_%d" % i, (x + 1.70, 0.10, z + 0.74))
    # auvent rayé, bombé, à festons
    n = 14
    l = (LARGEUR + 0.5) / n
    for i in range(n):
        x0 = -LARGEUR / 2 - 0.25 + i * l
        couleur = "boutique" if i % 2 == 0 else "lampe"
        grille = []
        for k in range(8):
            a = math.radians(8 + 74 * k / 7)
            grille.append([(x0 + 0.015, 0.95 - 1.75 * math.sin(a), haut + 0.07 + 0.98 * math.cos(a)), (x0 + l - 0.015, 0.95 - 1.75 * math.sin(a), haut + 0.07 + 0.98 * math.cos(a))])
        m.nappe(grille, 0.10, couleur)
        bord = [(x0 + l / 2 + l / 2 * math.cos(a), -0.30 * math.sin(a)) for a in [math.pi * q / 8 for q in range(9)]]
        a = math.radians(82)
        m.plaque(bord, 0.10, couleur, position=(0, 0.95 - 1.75 * math.sin(a), haut + 0.07 + 0.98 * math.cos(a)), rotation=(90, 0, 0), biseau=0.0)
    # enseigne
    m.boite((4.9, 0.30, 0.94), "nuit", position=(0, -0.72, haut + 0.95), rotation=(-10, 0, 0), biseau=0.14, segments=3)
    m.boite((5.06, 0.22, 1.10), "boutique", position=(0, -0.60, haut + 0.95), rotation=(-10, 0, 0), biseau=0.16, segments=3)
    m.texte("LA BOUTIQUE", 0.42, 0.12, "lampe", position=(0, -0.90, haut + 0.98), rotation=(80, 0, 0), espace=1.05)
    m.ancre("Client", (4.05, -4.7, 0.03))
    return m

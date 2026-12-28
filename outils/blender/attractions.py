"""Clairière et attractions de quartier : le Grand Tournesol, la Citerne, la Lunette, la Pie, la Cueillette, la Pousse.

Une attraction se reconnaît de loin à son estrade crème, la même partout, et tient dans un cercle de 1,4 m. Ses morceaux
qui bougent sont des modèles à part, dont l’origine est l’axe de rotation ; les ancres disent où Godot les accroche.
Aucun jaune : il est réservé au Blink.
"""
import math

from mathutils import Matrix, Vector

from atelier import Modele
from objets import tourner

FINITION = {"bas": 0.80, "occlusion": 0.50, "portee": 0.6}
MANDARINE, PRUNE, PLUME, CUIVRE = "FF9A3D", "6E3460", "3240A2", "D9824F"


def estrade(m, rayon, dessus, cotes=26, haut=0.16):
    """Rond de bois peint, cerné de crème, planté assez bas pour les pentes. D’un seul tenant : rien n’y est ouvert."""
    def teinte(c, n):
        return dessus if n.z > 0.5 and math.hypot(c.x, c.y) < rayon - 0.19 else "lampe"

    m.revolution([(0, -0.95), (rayon - 0.10, -0.95), (rayon - 0.02, 0.0), (rayon, haut - 0.05), (rayon - 0.04, haut), (rayon - 0.16, haut + 0.005), (rayon - 0.18, haut - 0.03), (0, haut - 0.03)], teinte, cotes=cotes)


# ------------------------------------------------------------ le Grand Tournesol

def tournesol():
    """Tige et feuilles. Elle se courbe vers l’avant : tourner la plante autour de son pied la penche du bon côté."""
    m = Modele("tournesol")
    tige = [(0, 0.02, -0.30), (0, 0.10, 0.5), (0, 0.18, 1.2), (0, 0.10, 1.95), (0, -0.18, 2.62), (0, -0.62, 3.10), (0, -0.98, 3.24)]
    m.tube(tige, [0.24, 0.20, 0.17, 0.155, 0.145, 0.14, 0.17], "feuille_sombre", cotes=11)
    for az, z, y, l, larg, montee in ((205, 0.62, 0.10, 1.25, 0.40, 38), (-22, 1.02, 0.15, 1.20, 0.38, 36), (150, 1.55, 0.16, 1.00, 0.33, 34), (28, 2.05, 0.06, 0.88, 0.29, 34)):
        m.feuille(az, l, larg, montee, 78, "feuille" if z < 1.5 else "feuille_claire", base=(0, y, z), epaisseur=0.06, pli=0.26, n=6)
    m.ancre("Tete", tige[-1])
    return m


def petale(m, angle, debut, long, larg, creux, couleur, z0):
    """Pétale plein, cintré vers l’avant, dans le plan XZ (la fleur regarde −Y)."""
    a = math.radians(angle)
    n, grille = 4, []
    for i in range(n + 1):
        t = i / n
        r = debut + long * t
        w = larg * math.sin(math.pi * (0.16 + 0.80 * t) ** 1.1)
        y = z0 - creux * math.sin(math.pi * t * 0.62)
        ligne = []
        for u in (-1, 0, 1):
            yy = y - 0.05 * abs(u)
            ligne.append((r * math.cos(a) - u * w * math.sin(a), yy, r * math.sin(a) + u * w * math.cos(a)))
        grille.append(ligne)
    m.nappe(grille, 0.05, couleur)


def tournesol_tete():
    """La fleur, de face : deux rangs de pétales corail et mandarine, un cœur prune semé de graines en spirale."""
    m = Modele("tournesol_tete", sol=False)
    m.revolution([(0, -0.10), (0.24, -0.06), (0.56, 0.10), (0.66, 0.24), (0, 0.24)], "feuille", position=(0, 0.02, 0), rotation=(90, 0, 0), cotes=18)
    n = 14
    for i in range(n):
        petale(m, 360 * i / n, 0.46, 0.86, 0.215, 0.16, "store", -0.16)
    for i in range(n):
        petale(m, 360 * (i + 0.5) / n, 0.44, 0.66, 0.195, 0.24, MANDARINE, -0.22)
    m.revolution([(0.60, 0.20), (0.63, 0.29), (0.58, 0.37), (0.40, 0.45), (0.20, 0.48), (0, 0.49)], PRUNE, position=(0, 0.0, 0), rotation=(90, 0, 0), cotes=22)
    for k in range(5, 44):
        r = 0.088 * math.sqrt(k)
        a = k * math.pi * (3.0 - math.sqrt(5.0))
        if r > 0.57:
            break
        h = 0.505 - 0.24 * (r / 0.60) ** 2.6
        m.sphere(0.044 + 0.014 * r, "ambre" if k % 3 else "lampe", position=(r * math.cos(a), -h, r * math.sin(a)), cotes=6, etages=4, echelle=(1, 0.8, 1))
    return m


# ------------------------------------------------------------ la Citerne

def citerne():
    """Bassin de pierre ouvert, tuyau de cuivre au fond, ardoise inclinée vers la caméra. L’eau et le nombre sont dans Godot."""
    m = Modele("citerne")
    m.revolution([(0, -0.60), (1.30, -0.60), (1.42, 0.0), (1.42, 0.10), (1.36, 0.15), (0, 0.15)], "trait", cotes=28)

    def teinte(c, n):
        r = math.hypot(c.x, c.y)
        if c.z > 0.88 and r > 1.02:
            return "lampe"
        if r < 1.06:    # dedans : une ligne claire à mi-hauteur donne le niveau
            return "bleue" if 0.62 < c.z < 0.70 else "releve"
        rang = int((c.z - 0.10) / 0.27)
        k = int((math.degrees(math.atan2(c.y, c.x)) + 360 + (12.86 if rang % 2 else 0)) / 25.72)
        return ("argent", "brume", "C9D1F7")[(k * 2 + rang) % 3]

    m.revolution([(0, 0.13), (1.22, 0.13), (1.27, 0.37), (1.28, 0.64), (1.25, 0.90), (1.36, 0.91), (1.39, 0.96), (1.38, 1.05), (1.32, 1.09), (1.08, 1.09), (1.035, 1.04), (1.035, 0.90), (1.03, 0.70), (1.03, 0.62), (1.02, 0.30), (0, 0.28)], teinte, cotes=28)
    # tuyau de cuivre, bride et volant corail
    m.tube([(0.62, 1.30, -0.30), (0.62, 1.30, 1.15), (0.60, 1.26, 1.45), (0.52, 1.08, 1.66), (0.40, 0.84, 1.68), (0.32, 0.68, 1.54), (0.31, 0.65, 1.38)], [0.12, 0.12, 0.12, 0.12, 0.12, 0.125, 0.13], CUIVRE, cotes=10)
    m.revolution([(0.12, -0.05), (0.18, -0.05), (0.18, 0.05), (0.12, 0.05)], "terre", position=(0.62, 1.30, 1.10), cotes=12)
    m.revolution([(0.10, 0), (0.17, 0.01), (0.17, 0.10), (0.10, 0.11)], "terre", position=(0.31, 0.65, 1.34), cotes=12)
    m.tube([(0.62, 1.22, 0.80), (0.62, 1.02, 0.86)], 0.045, "terre", cotes=6)
    # ardoise : cadre d’ambre, plan nuit
    d = len(m.sommets)
    m.boite((2.10, 0.12, 0.90), "ambre", position=(0, 0, 0.46), biseau=0.04)
    m.boite((1.92, 0.05, 0.72), "nuit", position=(0, -0.062, 0.46), biseau=0.0)
    tourner(m, d, (0, 0, 0), rx=-42, glisse=(0, -1.72, 0.17))
    for x in (-0.80, 0.80):
        m.tube([(x, -1.02, -0.20), (x, -1.24, 0.62)], 0.05, "terre", cotes=6)
    a = math.radians(-42)
    m.ancre("Ardoise", (0, -1.72 + 0.46 * -math.sin(a) - 0.10 * math.cos(a), 0.17 + 0.46 * math.cos(a) + 0.10 * -math.sin(a)))
    m.ancre("Goulot", (0.31, 0.65, 1.34))
    m.ancre("EauBas", (0, 0, 0.36))
    m.ancre("EauHaut", (0, 0, 0.99))
    return m


# ------------------------------------------------------------ la Lunette

def lunette():
    """Pied de la Lunette : estrade nuit semée d’étoiles, trépied de bois, fourche qui porte le tube."""
    m = Modele("lunette")
    estrade(m, 1.36, "5B4BC4")
    for x, y, r in ((-0.95, -0.35, 0.09), (0.62, -0.88, 0.07), (0.98, 0.10, 0.06), (-0.40, -1.02, 0.05), (-0.70, 0.75, 0.07), (0.45, 0.95, 0.05)):
        etoile = [((r if i % 2 == 0 else r * 0.42) * math.cos(math.tau * i / 8), (r if i % 2 == 0 else r * 0.42) * math.sin(math.tau * i / 8)) for i in range(8)]
        m.plaque(etoile, 0.03, "lampe", position=(x, y, 0.135), biseau=0.0)
    for i in range(3):
        a = math.tau * i / 3 + math.pi / 2
        x, y = math.cos(a), math.sin(a)
        m.tube([(0.10 * x, 0.10 * y, 1.18), (0.86 * x, 0.86 * y, 0.12)], [0.10, 0.085], "ambre", cotes=8)
        m.revolution([(0.10, 0), (0.13, 0.02), (0.13, 0.12), (0.09, 0.14)], "store", position=(0.80 * x, 0.80 * y, 0.14), cotes=9)
    m.revolution([(0, 1.02), (0.20, 1.04), (0.24, 1.10), (0.24, 1.22), (0.18, 1.28), (0, 1.28)], "store", cotes=16)
    for s in (-1, 1):
        m.boite((0.09, 0.26, 0.46), "store", position=(s * 0.40, 0, 1.46), biseau=0.03)
    m.boite((0.86, 0.26, 0.10), "store", position=(0, 0, 1.29), biseau=0.03)
    m.ancre("Tube", (0, 0, 1.62))
    return m


def lunette_tube():
    """Télescope trapu : gros verre bleu à l’avant, oculaire coudé à l’arrière. Origine au pivot."""
    m = Modele("lunette_tube", sol=False)
    axe = {"rotation": (90, 0, 0), "cotes": 20}
    m.revolution([(0, -0.98), (0.22, -0.98), (0.27, -0.92), (0.28, -0.36)], "lampe", **axe)
    m.revolution([(0.28, -0.38), (0.33, -0.36), (0.33, -0.22), (0.31, -0.20)], "lilas", **axe)
    m.revolution([(0.31, -0.21), (0.36, -0.16), (0.40, 0.66)], "lampe", **axe)
    m.revolution([(0.40, 0.64), (0.47, 0.67), (0.51, 0.74), (0.52, 1.00), (0.47, 1.05), (0.40, 1.05), (0.39, 0.92)], "lilas", **axe)
    m.revolution([(0.41, 0.90), (0.30, 0.95), (0.15, 0.98), (0, 0.99)], "ciel", **axe)
    m.sphere(0.085, "lampe", position=(-0.14, -0.975, 0.15), cotes=9, etages=6, echelle=(1.2, 0.3, 0.8))
    # chercheur sur le dos, oculaire coudé, moyeux
    m.revolution([(0, -0.42), (0.075, -0.42), (0.08, 0.10), (0.11, 0.14), (0.11, 0.24), (0, 0.25)], "store", position=(0, 0, 0.50), rotation=(90, 0, 0), cotes=11)
    m.boite((0.07, 0.10, 0.18), "releve", position=(0, 0.10, 0.40), biseau=0.02)
    m.tube([(0, 0.92, 0), (0, 1.12, 0.03), (0, 1.22, 0.16), (0, 1.24, 0.30)], [0.10, 0.10, 0.09, 0.09], "releve", cotes=9)
    m.revolution([(0, 0), (0.13, 0), (0.15, 0.06), (0.13, 0.12), (0, 0.12)], "store", position=(0, 1.24, 0.28), cotes=11)
    for s in (-1, 1):
        m.revolution([(0, 0), (0.15, 0), (0.15, 0.10), (0.10, 0.14), (0, 0.14)], "releve", position=(s * 0.32, 0, 0), rotation=(0, 90 * s, 0), cotes=12)
    return m


# ------------------------------------------------------------ la Pie

def pie_nid():
    """Le perchoir : souche fourchue, grand nid tressé débordant de brillants volés."""
    m = Modele("pie_nid")
    estrade(m, 1.36, "4E97BC")
    m.tube([(0.10, 0.10, 0.02), (0.06, 0.10, 0.42), (0.0, 0.12, 0.86)], [0.42, 0.26, 0.24], "braise", cotes=10)
    for a in (20, 140, 255):
        r = math.radians(a)
        m.tube([(0.10 + 0.16 * math.cos(r), 0.10 + 0.16 * math.sin(r), 0.22), (0.10 + 0.52 * math.cos(r), 0.10 + 0.52 * math.sin(r), 0.10)], [0.13, 0.06], "braise", cotes=7)
    # perche où se tient l’oiseau, vers l’arrière droit
    m.tube([(0.06, 0.16, 0.62), (0.42, 0.42, 1.02), (0.56, 0.52, 1.46), (0.52, 0.50, 1.60)], [0.17, 0.13, 0.11, 0.10], "braise", cotes=8)
    m.tube([(0.12, 0.44, 1.56), (0.52, 0.50, 1.58), (0.98, 0.56, 1.66)], [0.075, 0.085, 0.06], "braise", cotes=8)
    # nid : bol, bourrelet et brins
    c = (-0.22, -0.18, 0.80)
    m.revolution([(0, 0), (0.42, 0.04), (0.68, 0.20), (0.78, 0.42), (0.66, 0.42), (0.50, 0.30), (0, 0.26)], "8E5A3C", position=c, cotes=18)
    m.anneau(0.70, 0.13, "ambre", position=(c[0], c[1], c[2] + 0.42), cotes=20, section=7)
    for i in range(11):
        a = math.tau * i / 11 + 0.3
        t = a + 0.62
        z = c[2] + (0.30, 0.44, 0.52)[i % 3]
        m.tube([(c[0] + 0.80 * math.cos(a), c[1] + 0.80 * math.sin(a), z), (c[0] + 0.86 * math.cos((a + t) / 2), c[1] + 0.86 * math.sin((a + t) / 2), z + 0.05), (c[0] + 0.86 * math.cos(t), c[1] + 0.86 * math.sin(t), z + 0.13 * (1 if i % 2 else -0.4))], 0.035, "terre" if i % 2 else "E9C08C", cotes=5)
    # le butin : pièces, gemmes, bague, une boule de Noël
    z = c[2] + 0.33
    for x, y, h, rx, rz in ((-0.30, -0.22, 0.06, 62, 20), (0.02, -0.30, 0.10, 50, -18), (-0.05, 0.02, 0.16, 38, 8), (0.26, 0.14, 0.08, 40, -30), (-0.42, 0.10, 0.04, 35, 40)):
        p = (c[0] + x, c[1] + y, z + h)
        m.revolution([(0, -0.03), (0.165, -0.03), (0.18, 0), (0.165, 0.03), (0.12, 0.03), (0.115, 0.018), (0, 0.018)], "argent", position=p, rotation=(rx, 0, rz), cotes=14)
    m.revolution([(0, -0.17), (0.17, 0.02), (0.11, 0.10), (0, 0.10)], "chaos", position=(c[0] - 0.24, c[1] + 0.26, z + 0.16), rotation=(16, 10, 0), cotes=6)
    m.revolution([(0, -0.15), (0.14, 0.02), (0.09, 0.09), (0, 0.09)], "boutique", position=(c[0] + 0.32, c[1] - 0.16, z + 0.14), rotation=(24, -14, 0), cotes=6)
    m.sphere(0.13, "store", position=(c[0] - 0.46, c[1] - 0.12, z + 0.13), cotes=11, etages=7)
    m.revolution([(0, 0.11), (0.05, 0.11), (0.05, 0.17), (0, 0.17)], "argent", position=(c[0] - 0.46, c[1] - 0.12, z + 0.13), cotes=8)
    m.anneau(0.12, 0.035, "argent", position=(c[0] + 0.10, c[1] - 0.52, z + 0.20), rotation=(64, 0, 0), cotes=14, section=6)
    m.ancre("Oiseau", (0.52, 0.46, 1.64))
    return m


def pie():
    """La Pie : bleu nuit et blanc, huppe, longue queue au bout lilas, l’œil mi-clos d’une chapardeuse. Pattes à l’origine.

    Comme les pions, elle est penchée en arrière : la caméra la regarde d’en haut."""
    m = Modele("pie", sol=False)
    m.sphere(0.44, PLUME, position=(0, 0.08, 0.48), cotes=18, etages=11, echelle=(1.0, 1.08, 1.0))
    m.sphere(0.40, "lampe", position=(0, -0.17, 0.46), cotes=16, etages=10, echelle=(1.06, 0.92, 1.04))
    # grosse tête, joues blanches, huppe
    m.sphere(0.43, PLUME, position=(0, -0.10, 1.06), cotes=20, etages=12, echelle=(1.08, 0.98, 0.92))
    for i, (inc, h) in enumerate(((-22, 0.26), (2, 0.36), (26, 0.27))):
        a = math.radians(inc)
        x = 0.10 * (i - 1)
        m.tube([(x, 0.02, 1.38), (x + 0.5 * h * math.sin(a), 0.08, 1.42 + 0.5 * h), (x + 1.1 * h * math.sin(a), 0.22, 1.42 + h)], [0.085, 0.07, 0.012], "lilas" if i == 1 else PLUME, cotes=7)
    for s in (-1, 1):
        m.sphere(0.165, "lampe", position=(s * 0.185, -0.405, 1.13), cotes=14, etages=9, echelle=(1.0, 0.62, 1.08))
        m.sphere(0.085, "nuit", position=(s * 0.185 + 0.045, -0.492, 1.12), cotes=11, etages=7, echelle=(0.9, 0.42, 1.1))
        m.sphere(0.028, "lampe", position=(s * 0.185 + 0.02, -0.527, 1.165), cotes=7, etages=5, echelle=(1, 0.5, 1))
        # paupière lourde, plus basse côté bec : l’air de préparer un coup
        m.boite((0.36, 0.17, 0.10), "5563C8", position=(s * 0.190, -0.440, 1.250 if s < 0 else 1.315), rotation=(-18, 17 if s < 0 else -5, 0), biseau=0.04)
    m.tube([(0, -0.42, 0.98), (0, -0.62, 0.97), (0, -0.84, 0.88)], [0.12, 0.092, 0.014], "ambre", cotes=9)
    m.tube([(0, -0.40, 0.905), (0, -0.56, 0.885), (0, -0.70, 0.855)], [0.09, 0.06, 0.012], "terre", cotes=8)
    # queue longue, relevée, bout lilas
    for s, l in ((-0.15, 0.80), (0.15, 0.80), (0.0, 0.98)):
        z0 = 0.44 if s else 0.48
        for bout in (False, True):
            ts = (0.62, 0.82, 1.0) if bout else (0, 0.32, 0.64)
            g = [[(s * (0.6 + 1.3 * t) + u * (0.10 + 0.05 * t if t < 0.95 else 0.06), 0.42 + l * t, z0 + 0.50 * t + 0.14 * t * t - 0.03 * abs(u)) for u in (-1, 0, 1)] for t in ts]
            m.nappe(g, 0.06 if bout else 0.05, "lilas" if bout else ("releve" if s == 0 else PLUME))
    for s in (-1, 1):
        m.tube([(s * 0.15, 0.0, 0.14), (s * 0.16, -0.02, 0.0)], 0.04, "store", cotes=6)
        for d in (-0.08, 0.0, 0.08):
            m.tube([(s * 0.16, -0.01, 0.02), (s * 0.16 + d, -0.16, 0.0)], [0.035, 0.022], "store", cotes=5)
    m.ancre("Aile_G", (-0.38, 0.02, 0.72))
    m.ancre("Aile_D", (0.38, 0.02, 0.72))
    m.ancre("Bec", (0, -0.84, 0.88))
    incliner(m, 15)
    return m


def incliner(m, degres):
    """Penche le modèle et ses ancres en arrière autour de l’origine."""
    tour = Matrix.Rotation(math.radians(-degres), 4, "X")
    m.sommets = [tour @ v for v in m.sommets]
    for nom, position in m.ancres.items():
        m.ancres[nom] = tuple(tour @ Vector(position))


def pie_aile():
    """Aile droite à demi ouverte, origine à l’épaule : épaulette blanche, trois rangs de plumes. Godot la retourne pour la gauche."""
    m = Modele("pie_aile", sol=False)
    m.sphere(0.23, "lampe", position=(0.04, 0.02, -0.08), cotes=12, etages=8, echelle=(0.52, 1.10, 1.05))
    for k, (l, inc, teinte) in enumerate(((0.80, 48, PLUME), (0.70, 34, "3E49A6"), (0.56, 20, PLUME))):
        a = math.radians(inc)
        g = []
        for t in (0, 0.35, 0.7, 1.0):
            w = 0.16 * math.sin(math.pi * (0.22 + 0.66 * t))
            y, z = 0.03 + l * t * math.cos(a), -0.05 - l * t * math.sin(a)
            g.append([(0.05 + 0.025 * k + 0.20 * t, y + u * w * math.sin(a), z + u * w * math.cos(a)) for u in (-1, 0, 1)])
        m.nappe(g, 0.06, teinte)
    return m


# ------------------------------------------------------------ la Cueillette

COURONNE, RAYONS = (0.06, 0.02, 2.22), (1.28, 1.14, 1.00)
# azimut et hauteur (degrés) : deux rangs de trois sur la face avant, assez écartées pour se compter à trois mètres
POMMES = [(-128, 2), (-90, -6), (-50, 4), (-122, 40), (-80, 36), (-34, 38)]


def sur_couronne(azimut, hauteur, k=1.0):
    a, h = math.radians(azimut), math.radians(hauteur)
    d = (math.cos(a) * math.cos(h), math.sin(a) * math.cos(h), math.sin(h))
    return tuple(COURONNE[i] + RAYONS[i] * d[i] * k for i in range(3))


def cueillette():
    """Pommier rond et clair, échelle, panier ouvert au pied. Les six pommes sont dans Godot, sur les ancres « Pomme_n »."""
    m = Modele("cueillette")
    estrade(m, 1.36, "8FC46C")
    m.tube([(0.05, 0.10, 0.05), (0.0, 0.10, 0.45), (-0.05, 0.10, 0.95), (0.04, 0.08, 1.50)], [0.34, 0.22, 0.19, 0.17], "braise", cotes=9)
    m.boule(1.0, "feuille", COURONNE, 21, bosses=0.05, cotes=16, etages=10, echelle=RAYONS)
    for x, y, z, r, teinte in ((-0.98, 0.34, 1.86, 0.62, "feuille_sombre"), (0.98, 0.42, 1.90, 0.58, "feuille_sombre"), (-0.52, 0.42, 2.98, 0.58, "feuille_claire"), (0.50, 0.46, 3.02, 0.62, "feuille_claire")):
        m.boule(r, teinte, (x, y, z), int(r * 100), bosses=0.08, cotes=11, etages=7, echelle=(1.05, 1, 0.86))
    # échelle appuyée à droite
    b, h = (1.14, -0.48, 0.12), (1.02, 0.10, 2.10)
    for s in (-0.15, 0.15):
        m.tube([(b[0] + s, b[1] + s * 0.25, b[2]), (h[0] + s, h[1] + s * 0.25, h[2])], 0.042, "lampe", cotes=6)
    for i in range(1, 6):
        t = i / 6.4
        c = [b[k] + (h[k] - b[k]) * t for k in range(3)]
        m.tube([(c[0] - 0.16, c[1] - 0.04, c[2]), (c[0] + 0.16, c[1] + 0.04, c[2])], 0.032, "ambre", cotes=6)
    # panier ouvert
    p = (-0.42, -0.72, 0.12)
    m.revolution([(0, 0.0), (0.30, 0.0), (0.36, 0.08), (0.44, 0.30), (0.50, 0.31), (0.51, 0.36), (0.48, 0.40), (0.41, 0.40), (0.35, 0.14), (0, 0.12)],
                 lambda c, n: "terre" if c.z > 0.30 else ("8E5A3C" if n.z > 0.2 or math.hypot(c.x, c.y) < 0.36 and c.z > 0.1 else "ambre"), position=p, cotes=16)
    for k, (azimut, hauteur) in enumerate(POMMES):
        m.ancre("Pomme_%d" % k, sur_couronne(azimut, hauteur, 1.06))
    m.ancre("Panier", (p[0], p[1], p[2] + 0.16))
    return m


def pomme():
    """Une pomme de la Cueillette, Ø 0,5 m, origine au centre."""
    m = Modele("pomme", sol=False)
    m.revolution([(0, -0.17), (0.08, -0.215), (0.17, -0.19), (0.245, -0.06), (0.25, 0.07), (0.19, 0.18), (0.10, 0.205), (0, 0.14)], "store", cotes=16)
    m.tube([(0, 0, 0.13), (0.02, 0, 0.24), (0.06, 0, 0.32)], [0.026, 0.022, 0.026], "braise", cotes=6)
    m.feuille(12, 0.24, 0.075, 40, 60, "feuille", base=(0.03, 0, 0.23), epaisseur=0.03, pli=0.3, n=3)
    m.sphere(0.05, "FFB29E", position=(-0.10, -0.185, 0.09), cotes=8, etages=5, echelle=(1.0, 0.45, 1.3))
    return m


def pomme_vereuse():
    """La même, croquée, et le ver qui en sort, ravi."""
    m = Modele("pomme_vereuse", sol=False)
    m.revolution([(0, -0.17), (0.08, -0.215), (0.17, -0.19), (0.245, -0.06), (0.25, 0.07), (0.19, 0.18), (0.10, 0.205), (0, 0.14)], "C98A5A", cotes=16)
    m.tube([(0, 0, 0.13), (0.02, 0, 0.24), (0.06, 0, 0.32)], [0.026, 0.022, 0.026], "braise", cotes=6)
    m.sphere(0.13, PRUNE, position=(0.03, -0.185, 0.0), cotes=11, etages=7, echelle=(1.0, 0.55, 1.0))
    m.tube([(0.03, -0.18, 0.0), (0.03, -0.30, -0.02), (0.04, -0.38, 0.06), (0.04, -0.37, 0.18), (0.03, -0.36, 0.24)], [0.07, 0.074, 0.074, 0.08, 0.085], "C8F290", cotes=10)
    m.sphere(0.092, "C8F290", position=(0.03, -0.36, 0.26), cotes=11, etages=7)
    for s in (-1, 1):
        m.sphere(0.042, "lampe", position=(0.03 + s * 0.045, -0.435, 0.295), cotes=9, etages=6)
        m.sphere(0.021, "nuit", position=(0.03 + s * 0.045, -0.470, 0.295), cotes=7, etages=5)
    return m


# ------------------------------------------------------------ la Serre et ses semis

def semis():
    """Table de semis devant la Serre : trois godets d’où sortent des pousses."""
    m = Modele("semis")
    m.boite((1.50, 0.56, 0.10), "ambre", position=(0, 0, 0.42), biseau=0.03)
    for x in (-0.62, 0.62):
        m.boite((0.10, 0.44, 0.80), "terre", position=(x, 0, 0.0), biseau=0.02)
    for x, h, teinte in ((-0.48, 0.20, "feuille"), (0.0, 0.30, "feuille_claire"), (0.48, 0.24, "feuille")):
        m.revolution([(0, 0), (0.13, 0), (0.18, 0.20), (0.20, 0.21), (0.20, 0.27), (0.15, 0.27), (0.14, 0.22), (0, 0.22)], "store", position=(x, 0, 0.46), cotes=12)
        m.tube([(x, 0, 0.66), (x, -0.02, 0.70 + h)], 0.03, teinte, cotes=6)
        for az in (-25, 205):
            m.feuille(az, 0.26, 0.095, 40, 50, teinte, base=(x, -0.02, 0.68 + h), epaisseur=0.035, pli=0.25, n=3)
    return m


# ------------------------------------------------------------ la Pousse

def pousse():
    """Pousse d’un joueur : deux larges feuilles et un bouton à sa couleur sur une motte. Hauteur 0,8 m."""
    m = Modele("pousse")
    m.revolution([(0.30, -0.20), (0.32, 0.0), (0.24, 0.10), (0.10, 0.15), (0, 0.16)], "terre", cotes=13)
    m.tube([(0, 0, 0.10), (0.01, 0, 0.34), (0, -0.02, 0.56)], [0.055, 0.045, 0.05], "feuille_sombre", cotes=7)
    for az in (-10, 190):
        m.feuille(az, 0.52, 0.17, 66, 84, "joueur", base=(0, -0.01, 0.24), epaisseur=0.05, pli=0.24, n=5)
    m.revolution([(0, 0.50), (0.10, 0.54), (0.155, 0.64), (0.13, 0.75), (0.05, 0.84), (0, 0.87)], "joueur_clair", cotes=10)
    m.feuille(-90, 0.22, 0.07, 60, 40, "joueur_fonce", base=(0, -0.07, 0.52), epaisseur=0.035, pli=0.2, n=3)
    return m

"""Les dix pions : un astre en volume sur un socle de pièce de jeu. L’avant regarde la caméra (−Y), pied à l’origine.

Silhouettes de `direction-artistique/assets/pion-*.svg`. La caméra du jeu regarde d’en haut (environ 45°) : les visages
sont donc hauts et penchés en arrière, et rien ne passe devant les yeux. Les yeux ne sont pas dans le modèle : Godot les
pose sur les ancres `OeilG` et `OeilD`, pour qu’ils clignent.
"""
import math

from mathutils import Matrix, Vector

from atelier import Modele

FINITION = {"bas": 0.88, "occlusion": 0.40, "portee": 0.6}
# Le corps se penche en arrière sur son socle, vers la caméra (même valeur que `Astres.PENCHE`, pour les yeux).
PENCHE = 14.0


def pion(nom):
    m = Modele("pion_" + nom)
    m.revolution([(0, 0), (0.47, 0), (0.52, 0.04), (0.52, 0.09), (0.46, 0.13), (0, 0.13)], "joueur_fonce", cotes=28)
    m.revolution([(0, 0.12), (0.36, 0.12), (0.33, 0.17), (0, 0.17)], "nuit", cotes=24)
    m.corps = len(m.sommets)
    return m


def pencher(m):
    """Penche tout ce qui a été ajouté après le socle, yeux compris. À appeler en dernier."""
    pied = Vector((0, 0, 0.16))
    tour = Matrix.Translation(pied) @ Matrix.Rotation(math.radians(-PENCHE), 4, "X") @ Matrix.Translation(-pied)
    for i in range(m.corps, len(m.sommets)):
        m.sommets[i] = tour @ m.sommets[i]
    for nom, position in m.ancres.items():
        m.ancres[nom] = tuple(tour @ Vector(position))
    return m


def yeux(m, x, y, z, milieu=0.0):
    m.ancre("OeilG", (milieu - x, y, z))
    m.ancre("OeilD", (milieu + x, y, z))


def orienter(azimut, polaire):
    """Rotation (degrés) qui couche l’axe Z vers une direction : azimut autour de Z, polaire depuis la verticale."""
    return (0, polaire, azimut)


def direction(azimut, polaire):
    a, p = math.radians(azimut), math.radians(polaire)
    return Vector((math.sin(p) * math.cos(a), math.sin(p) * math.sin(a), math.cos(p)))


def anneau():
    m = pion("anneau")
    centre = Vector((0, 0, 0.72))

    def bandes(c, n):
        h = (c.z) / 0.58
        return "joueur_clair" if 0.62 < h < 0.80 else ("joueur_fonce" if -0.62 < h < -0.40 else "joueur")

    m.sphere(0.58, bandes, position=centre, cotes=30, etages=18)
    # vu d’en haut, l’avant de l’anneau passe au ras du bas de la planète : sous le regard, jamais devant
    m.revolution([(0.70, -0.03), (0.81, -0.04), (0.81, 0.04), (0.70, 0.03), (0.70, -0.03)], "joueur_fonce", position=centre, rotation=(-5, -15, 0), cotes=44)
    m.revolution([(0.80, -0.05), (0.93, -0.05), (0.97, 0.0), (0.93, 0.05), (0.80, 0.05), (0.80, -0.05)], "joueur_clair", position=centre, rotation=(-5, -15, 0), cotes=44)
    yeux(m, 0.20, -0.46, 0.98)
    return pencher(m)


def croissant():
    m = pion("croissant")
    pts, rayons = [], []
    n = 26
    for i in range(n + 1):
        t = i / n
        a = math.radians(38 + 262 * t)
        pts.append((0.20 + 0.46 * math.cos(a), 0.05 * math.cos(math.pi * t), 0.79 + 0.50 * math.sin(a)))
        rayons.append(0.035 + 0.335 * math.sin(math.pi * t) ** 0.9)
    m.tube(pts, rayons, "joueur", cotes=20)
    for x, z, r in ((-0.16, 1.17, 0.085), (0.04, 1.26, 0.05)):
        m.revolution([(0, 0.0), (r * 0.72, 0.0), (r * 0.86, 0.035), (r, 0.0), (r, -0.06), (0, -0.06)], lambda c, n: "joueur_fonce", position=(x, -0.235 if x < 0 else -0.165, z), rotation=(90, 0, 0), cotes=14)
    yeux(m, 0.17, -0.335, 0.91, milieu=-0.24)
    return pencher(m)


def comete():
    m = pion("comete")

    def goutte(longueur, r, courbure):
        n = 22
        profil = []
        for i in range(n + 1):
            t = i / n
            if t < 0.34:
                a = math.pi * 0.5 * (t / 0.34)
                profil.append((r * math.sin(a), -r * math.cos(a)))
            else:
                u = (t - 0.34) / 0.66
                profil.append((r * (1 - u) ** 1.25 * (1 + 0.35 * u) if u < 1 else 0.0, longueur * u))
        return profil, lambda v: Vector((v.x - courbure * max(v.z, 0) ** 2, v.y + 0.10 * max(v.z, 0) ** 2, v.z))

    profil, plier = goutte(1.30, 0.56, 0.20)
    m.revolution(profil, "joueur", position=(0.12, 0, 0.70), rotation=(-8, -34, 0), cotes=28, deformer=plier)
    profil, plier = goutte(0.78, 0.17, 0.25)
    m.revolution(profil, "joueur_clair", position=(-0.50, 0.02, 0.70), rotation=(-6, -48, 0), cotes=14, deformer=plier)
    profil, plier = goutte(0.62, 0.14, 0.15)
    m.revolution(profil, "joueur_clair", position=(0.02, 0.16, 1.18), rotation=(-12, -40, 0), cotes=14, deformer=plier)
    yeux(m, 0.20, -0.45, 0.93, milieu=0.13)
    return pencher(m)


def caillou():
    m = pion("caillou")
    centre = Vector((0, 0, 0.66))
    m.boule(0.60, "joueur", centre, graine=11, bosses=0.075, cotes=18, etages=11, echelle=(1.10, 1.0, 0.98))
    for az, pol, r in ((-128, 112, 0.15), (-42, 104, 0.12), (-20, 52, 0.13), (150, 44, 0.16), (-100, 22, 0.09), (60, 70, 0.14)):
        d = direction(az, pol)
        p = centre + Vector((d.x * 0.66, d.y * 0.60, d.z * 0.588)) * 0.985
        m.revolution([(0, 0.012), (r * 0.74, 0.012), (r * 0.86, 0.030), (r, 0.010), (r * 1.06, -0.10), (0, -0.10)], lambda c, n, r=r: "joueur_fonce" if math.hypot(c.x, c.y) < r * 0.78 else "joueur_clair", position=p, rotation=orienter(az, pol), cotes=16)
    yeux(m, 0.21, -0.47, 0.89)
    return pencher(m)


def soleil():
    m = pion("soleil")
    centre = Vector((0, 0, 0.86))
    penche = Matrix.Rotation(math.radians(-14), 4, "X")
    m.sphere(0.50, "joueur_clair", position=centre, cotes=28, etages=16)
    for i in range(8):
        a = 90 + 45 * i
        long = 0.44 if i % 2 == 0 else 0.34
        # couché dans le plan du visage, qui penche en arrière
        d = penche @ Vector((math.cos(math.radians(a)), 0, math.sin(math.radians(a))))
        pol = math.degrees(math.acos(max(-1.0, min(1.0, d.z))))
        az = math.degrees(math.atan2(d.y, d.x))
        m.revolution([(0, -0.16), (0.19, -0.16), (0.20, -0.02), (0.115, long * 0.50), (0.035, long * 0.95), (0, long)], "joueur", position=centre + d * 0.50, rotation=orienter(az, pol), cotes=14)
    yeux(m, 0.19, -0.385, 1.06)
    return pencher(m)


def nuage():
    m = pion("nuage")
    for x, y, z, r in ((0.0, 0.05, 0.84, 0.47), (-0.44, 0.02, 0.58, 0.36), (0.46, 0.02, 0.56, 0.34), (0.30, 0.10, 0.92, 0.36), (-0.17, -0.10, 0.52, 0.37), (0.18, -0.10, 0.52, 0.37)):
        m.sphere(r, "joueur", position=(x, y, z), cotes=24, etages=14)
    yeux(m, 0.20, -0.385, 0.90, milieu=0.0)
    return pencher(m)


def satellite():
    m = pion("satellite")
    m.boite((0.84, 0.74, 0.80), "joueur", position=(0, 0, 0.55), biseau=0.17, segments=4)
    for c in (-1, 1):
        m.tube([(c * 0.38, 0, 0.61), (c * 0.56, 0, 0.61)], 0.055, "nuit", cotes=10)
        m.boite((0.40, 0.09, 0.60), "joueur_clair", position=(c * 0.74, 0, 0.61), rotation=(-18, 0, 0), biseau=0.04, segments=2)
        incl = math.radians(-18)
        for lz in (-0.155, 0.155):
            y, z = -0.045 * math.cos(incl) - lz * math.sin(incl), lz * math.cos(incl) - 0.045 * math.sin(incl)
            m.boite((0.29, 0.03, 0.22), "releve", position=(c * 0.74, y, 0.61 + z), rotation=(-18, 0, 0), biseau=0.02)
    m.tube([(0, 0.02, 0.95), (0, 0.02, 1.19)], 0.035, "nuit", cotes=10)
    m.sphere(0.115, "joueur_clair", position=(0, 0.02, 1.26), cotes=18, etages=10)
    m.revolution([(0, 0), (0.19, 0), (0.19, 0.05), (0.15, 0.08), (0, 0.08)], "joueur_fonce", position=(0, 0.02, 0.91), cotes=20)
    yeux(m, 0.19, -0.36, 0.72)
    return pencher(m)


def fusee():
    m = pion("fusee")
    ogive = [(0, 0.27), (0.30, 0.27), (0.38, 0.36), (0.44, 0.60), (0.455, 0.82), (0.42, 1.05), (0.375, 1.20)]
    m.revolution(ogive + [(0.0, 1.20)], "joueur", cotes=30)
    m.revolution([(0, 1.18), (0.395, 1.18), (0.395, 1.25), (0, 1.25)], "nuit", cotes=30)
    m.revolution([(0, 1.24), (0.362, 1.24), (0.29, 1.40), (0.19, 1.54), (0.08, 1.64), (0, 1.66)], "joueur_fonce", cotes=30)
    m.revolution([(0, 0.15), (0.27, 0.15), (0.21, 0.29), (0, 0.29)], "nuit", cotes=22)
    aile = [(0.0, 0.62), (0.30, 0.34), (0.36, 0.06), (0.22, 0.13), (0.0, 0.20)]
    for az in (-35, 90, 215):
        a = math.radians(az)
        m.plaque(aile, 0.11, "joueur_fonce", position=(0.36 * math.cos(a), 0.36 * math.sin(a), 0.10), rotation=(90, 0, az), biseau=0.035, segments=2)
    yeux(m, 0.18, -0.385, 0.93)
    return pencher(m)


def soucoupe():
    m = pion("soucoupe")
    # le pied, le disque et ses feux : tout reste sous le regard, le visage est dans la cabine
    m.revolution([(0, 0.15), (0.24, 0.15), (0.17, 0.27), (0.20, 0.42), (0, 0.42)], "nuit", cotes=20)
    m.revolution([(0, 0.34), (0.42, 0.36), (0.80, 0.50), (0.89, 0.57)], "joueur_fonce", cotes=36)
    m.revolution([(0.89, 0.57), (0.90, 0.60), (0.84, 0.66), (0.56, 0.74), (0, 0.75)], "joueur", cotes=36)
    for i in range(10):
        a = math.tau * (i + 0.5) / 10
        m.sphere(0.055, "lampe", position=(0.76 * math.cos(a), 0.76 * math.sin(a), 0.675), cotes=10, etages=6)
    m.revolution([(0.555, 0.72), (0.57, 0.76), (0.53, 0.80), (0, 0.80)], "nuit", cotes=30)
    m.revolution([(0.50, 0.78), (0.505, 0.94), (0.47, 1.12), (0.38, 1.28), (0.22, 1.39), (0, 1.43)], "joueur_clair", cotes=30)
    yeux(m, 0.19, -0.415, 1.05)
    return pencher(m)


def ballon():
    m = pion("ballon")
    # la nacelle, ses cordes, puis l’enveloppe et ses fuseaux
    m.boite((0.34, 0.30, 0.20), "joueur_fonce", position=(0, 0, 0.27), biseau=0.05, segments=2)
    m.boite((0.38, 0.34, 0.05), "nuit", position=(0, 0, 0.375), biseau=0.02)
    for x in (-1, 1):
        for y in (-1, 1):
            m.tube([(0.14 * x, 0.12 * y, 0.37), (0.17 * x, 0.15 * y, 0.60)], 0.022, "nuit", cotes=6)

    def fuseaux(c, n):
        return "joueur" if round(math.degrees(math.atan2(c.y, c.x)) / 45.0) % 2 == 0 else "joueur_clair"

    m.revolution([(0, 0.54), (0.20, 0.54), (0.22, 0.58), (0, 0.58)], "nuit", cotes=24)
    m.revolution([(0.20, 0.57), (0.34, 0.70), (0.49, 0.86), (0.575, 1.04), (0.575, 1.20), (0.50, 1.38), (0.36, 1.52), (0.18, 1.60), (0, 1.625)],
                 fuseaux, cotes=32)
    yeux(m, 0.19, -0.515, 1.18)
    return pencher(m)

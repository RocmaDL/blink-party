"""La roulette à tartes : la guinguette de nuit autour de la table. Un îlot du Potager, une buvette à auvent rayé, des mâts et leurs
guirlandes de lampions, une haie, des tonneaux. Une seule pièce, fixe, même origine que `roulette_table`.

L’avant (vers la caméra) reste ouvert. Les ancres « Citrouille_n » et « Pommier_0 » disent où poser les modèles du
Potager qui existent déjà. Les lampions sont crème, corail, turquoise et rose : jamais jaunes.
"""
import math

from atelier import Modele, hasard
from mathutils import Vector

FINITION = {"bas": 0.84, "occlusion": 0.45, "portee": 0.9}
SABLE, SABLE_CLAIR, HERBE, HERBE_CLAIRE, ROCHE = "E8A87E", "F2BD97", "86C98A", "AAD284", "8A5063"
RANGS = (9.6, 7.7, 6.4, 5.3, 2.3)    # bords du sol, du rivage à la table : herbe, herbe claire, sable, sable clair
LAMPIONS = ("lampe", "store", "boutique", "chaos")
VICHY = {0: "lampe", 1: "FFB09C", 2: "store"}


def mat(m, x, y, haut):
    m.tube([(x, y, -0.1), (x, y, haut)], [0.10, 0.075], "terre", cotes=8)
    m.sphere(0.15, "lampe", position=(x, y, haut + 0.06), cotes=10, etages=6)
    m.revolution([(0.10, 0), (0.24, 0.02), (0.20, 0.16), (0.09, 0.22)], "9C97DC", position=(x, y, 0), cotes=9)


def guirlande(m, a, b, creux, n, premier):
    """Corde en chaînette et ses lampions, de `a` à `b`."""
    a, b = Vector(a), Vector(b)

    def point(t):
        p = a.lerp(b, t)
        p.z -= creux * 4.0 * t * (1.0 - t)
        return p

    m.tube([point(i / 8) for i in range(9)], 0.030, "brume", cotes=3)
    for i in range(n):
        p = point((i + 0.5) / n)
        c = LAMPIONS[(premier + i) % 4]
        # lampion plissé : deux cols nuit, un ventre de couleur
        m.revolution([(0.0, 0.02), (0.07, -0.06), (0.19, -0.18), (0.19, -0.32), (0.07, -0.44), (0, -0.50)],
                     lambda q, k, c=c: "nuit" if q.z > -0.06 or q.z < -0.44 else c, position=p, cotes=8)


def buvette(m, x, y, tourne):
    """Comptoir à nappe, auvent corail et crème, deux tartes qui refroidissent."""
    from objets import tourner
    d = len(m.sommets)
    m.boite((3.0, 0.95, 1.06), "B98457", position=(0, 0, 0.53), biseau=0.04)
    m.boite((3.3, 1.20, 0.11), "DAB08A", position=(0, 0, 1.10), biseau=0.03)
    # la nappe du comptoir, à carreaux, en pointes
    for i in range(10):
        x0 = -1.5 + 0.3 * i
        for j in range(2):
            m.boite((0.30, 0.03, 0.24), VICHY[i % 2 + j % 2], position=(x0 + 0.15, -0.62, 1.04 - 0.24 * j), biseau=0.0)
    for s in (-1, 1):
        m.tube([(s * 1.50, 0.30, 0), (s * 1.50, 0.30, 2.62)], 0.065, "terre", cotes=7)
    for y1, z1 in ((0.55, 2.70), (-1.08, 2.26)):
        m.tube([(-1.72, y1, z1), (1.72, y1, z1)], 0.045, "terre", cotes=5)
    n = 10
    for i in range(n):
        x0, l = -1.75 + 0.35 * i, 0.35
        c = "store" if i % 2 else "lampe"
        grille = []
        for k in range(4):
            t = k / 3
            grille.append([(x0 + 0.005, 0.60 - 1.75 * t, 2.74 - 0.46 * t ** 1.4), (x0 + l - 0.005, 0.60 - 1.75 * t, 2.74 - 0.46 * t ** 1.4)])
        m.nappe(grille, 0.06, c)
        feston = [(x0 + l / 2 + l / 2 * math.cos(a), -0.20 * math.sin(a)) for a in [math.pi * q / 5 for q in range(6)]]
        m.plaque(feston, 0.05, c, position=(0, -1.15, 2.29), rotation=(90, 0, 0), biseau=0.0)
    for x1 in (-0.85, 0.05):
        m.revolution([(0.20, 1.14), (0.36, 1.28), (0.38, 1.32), (0.30, 1.34)], "E9A35C", position=(x1, -0.10, 0), cotes=14)
        m.revolution([(0.32, 1.32), (0.27, 1.46), (0.12, 1.58), (0, 1.60)], "lampe", position=(x1, -0.10, 0), cotes=12)
        m.sphere(0.085, "store", position=(x1, -0.10, 1.64), cotes=8, etages=5)
    # la cruche de sirop
    m.revolution([(0.15, 1.14), (0.21, 1.30), (0.19, 1.50), (0.11, 1.62), (0.14, 1.72), (0.0, 1.70)], "boutique", position=(0.95, -0.05, 0), cotes=12)
    m.tube([(1.12, -0.05, 1.60), (1.28, -0.05, 1.52), (1.13, -0.05, 1.34)], 0.03, "boutique", cotes=5)
    tourner(m, d, (0, 0, 0), rz=tourne, glisse=(x, y, -0.06))


def tonneau(m, x, y, haut=0.95):
    m.revolution([(0.30, -0.06), (0.40, haut * 0.3), (0.41, haut * 0.6), (0.32, haut), (0.27, haut - 0.04), (0, haut - 0.04)],
                 lambda c, n: "DAB08A" if n.z > 0.6 else ("6D78C8" if haut * 0.28 < c.z < haut * 0.62 else "B98457"), position=(x, y, 0), cotes=14)


def construire():
    m = Modele("roulette_guinguette")
    alea = hasard(23)

    def onde(v):
        """Étirement (x, y) d’un point du sol : bords ondulés, îlot plus large que profond."""
        r, a = math.hypot(v.x, v.y), math.atan2(v.y, v.x)
        k = 1.0 + 0.035 * math.sin(3.0 * a + 1.0 + 0.5 * r) + 0.022 * math.sin(7.0 * a) if r > 5.0 else 1.0
        return k * (1.10 if r > 6.8 else 1.0), k

    def sol(c, n):
        # la teinte change d’un rang de facettes à l’autre : les bords sont ceux que `rivage` ondule, sans marches
        rang = min(range(len(RANGS) - 1), key=lambda i: abs((RANGS[i] + RANGS[i + 1]) / 2 - math.hypot(c.x / onde(c)[0], c.y / onde(c)[1])))
        return ROCHE if n.z < 0.5 else (HERBE, HERBE_CLAIRE, SABLE, SABLE_CLAIR)[rang]

    def rivage(v):
        kx, ky = onde(v)
        return Vector((v.x * kx, v.y * ky, v.z))

    # l’îlot : le sol est à −0,02 pour que le pied de la table morde dedans
    m.revolution([(4.2, -2.8), (8.0, -1.4), (9.8, -0.45), (9.9, -0.12), *((r, -0.02) for r in RANGS)], sol, cotes=48, deformer=rivage)
    # cinq mâts en arc, quatre guirlandes ; l’avant reste ouvert
    mats = [(7.4 * math.cos(math.radians(a)) * 1.08, 7.4 * math.sin(math.radians(a)), h) for a, h in ((-8, 3.5), (42, 3.9), (90, 4.2), (138, 3.9), (188, 3.5))]
    for x, y, h in mats:
        mat(m, x, y, h)
    for i, (p, q) in enumerate(zip(mats, mats[1:])):
        guirlande(m, p, q, 0.85, 6, i)
    buvette(m, -3.35, 7.0, 20)
    for x, y, h in ((5.0, 6.3, 0.95), (5.85, 5.7, 0.80), (-6.35, 6.15, 0.95)):
        tonneau(m, x, y, h)
    # la haie du fond, en boules
    for i, a in enumerate((60, 71, 82, 96, 26, 16, 160, 170)):
        r, g = 8.5 + alea.uniform(-0.2, 0.3), 0.72 + alea.uniform(-0.12, 0.18)
        m.boule(g, ("feuille", "feuille_sombre")[i % 2], (r * 1.08 * math.cos(math.radians(a)), r * math.sin(math.radians(a)), g * 0.55), i, cotes=9, etages=6)
    for i, (a, r) in enumerate(((66, 7.2), (146, 7.3))):
        m.ancre("Citrouille_%d" % i, (r * 1.08 * math.cos(math.radians(a)), r * math.sin(math.radians(a)), -0.02))
    for i, (a, r) in enumerate(((36, 8.6),)):
        m.ancre("Pommier_%d" % i, (r * 1.08 * math.cos(math.radians(a)), r * math.sin(math.radians(a)), -0.02))
    return m

"""La roulette à tartes : la boîte à confettis, le projectile qui fait rire. Ronde et haute comme une boîte à chapeau, couvercle
qui saute : de loin, on ne la confond ni par la forme ni par la couleur avec la tarte. Origine au milieu du fond."""
import math

from atelier import Modele, hasard
from objets import tourner

FINITION = {"bas": 0.90, "occlusion": 0.35, "portee": 0.4}


def construire():
    m = Modele("roulette_boite_confettis", sol=False)
    m.revolution([(0, 0), (0.35, 0), (0.37, 0.50), (0.32, 0.50), (0.32, 0.44), (0, 0.44)],
                 lambda c, n: "nuit" if c.z > 0.40 and n.z > 0.5 and math.hypot(c.x, c.y) < 0.3 else ("lampe" if int((math.degrees(math.atan2(c.y, c.x)) + 360) // 30) % 2 else "boutique"), cotes=24)
    alea = hasard(5)
    couleurs = ("chaos", "ciel", "store", "lampe", "lilas")
    # la montagne de confettis : une facette, une couleur ; puis quelques-uns qui s’échappent
    m.sphere(0.32, lambda c, n: alea.choice(couleurs), position=(0, 0, 0.50), cotes=12, etages=6, echelle=(1.0, 1.0, 0.80))
    for i in range(7):
        a = math.tau * i / 7 + alea.uniform(-0.2, 0.2)
        m.boite((0.15, 0.11, 0.04), couleurs[i % 5], position=(0.36 * math.cos(a), 0.36 * math.sin(a), 0.53), rotation=(alea.uniform(-40, 40), alea.uniform(-40, 40), math.degrees(a)), biseau=0.0)
    d = len(m.sommets)
    m.revolution([(0, 0.62), (0.41, 0.63), (0.42, 0.75), (0.37, 0.79), (0, 0.80)], lambda c, n: "lampe" if n.z > 0.5 and math.hypot(c.x, c.y) < 0.36 else "chaos", cotes=20)
    m.sphere(0.085, "chaos", position=(0, 0, 0.84), cotes=8, etages=5)
    tourner(m, d, (0.30, 0.10, 0.62), rx=-18, ry=26, glisse=(0.02, 0.05, 0.02))
    return m

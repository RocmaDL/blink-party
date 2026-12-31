#!/usr/bin/env python3
"""Trace les deux plateaux courts et écrit leurs fichiers partagés, JSON et TypeScript.

Usage : python3 tracer_plateaux.py                     écrit les quatre fichiers
        python3 tracer_plateaux.py --apercu <dossier>  écrit seulement une image par plateau (Pillow)

Pour changer le type d’une case ou une position, modifier `potager()` ou `port_brume()` ci-dessous, relancer, puis finir par
`verifier_petits_plateaux.py`. Le Blink peut se poser sur toutes les cases bleues : ses emplacements suivent les types.

Repères (m) : x vers la droite, y vers le spectateur (z de Godot), z la hauteur. Vu comme à la télé, le sud (petits y, la place de
départ) est donc en haut de l’image. `angle` : place de la caméra de suivi, 0 au sud, −90 à l’est, 180 au nord, 90 à l’ouest.
"""
import json
import math
import pathlib
import sys

SOURCE = pathlib.Path(__file__).resolve().parents[2] / "packages" / "shared" / "src"
BOUCLE = [f"P{i:02d}" for i in range(22)]
OUVERTURE_CASES = {"rouge": "rouges", "boutique": "boutique", "cadeau": "boutique", "chaos": "chaos", "vol_blink": "pie"}
# Ce que `Plateau` (plateau.ts) connaît : le reste du JSON ne sert qu’à Godot.
CLES_TS = ("id", "nom", "mecaniques", "ouverture", "ouvreCases", "evenements", "premierBlink", "cases", "liens", "emplacementsBlink", "nomsRoutes")

# Événements qui vont partout ; chaque plateau ajoute les siens (apps/server/src/evenements).
EVENEMENTS_COMMUNS = ["panier_garni", "blink_brade", "jour_bleu", "colis_perdu", "vent_dans_le_dos", "vote_blink", "un_de_pour_tous"]


# ---------------------------------------------------------------- outils de tracé

def entre(a, b, t):
    return tuple(p + (q - p) * t for p, q in zip(a, b))


def en_ligne(ids, a, b):
    """Répartit les cases entre les points a et b, sans les bouts."""
    return {ident: entre(a, b, (i + 1) / (len(ids) + 1)) for i, ident in enumerate(ids)}


def rangee(x, y, z, fleche=0.4):
    """Les huit places de départ, à 1,8 m l’une de l’autre, sur un arc dont les bouts reviennent vers le plateau."""
    ecarts = [-6.3 + 1.8 * i for i in range(8)]
    return [{"x": round(x + e, 2), "y": round(y + fleche * (e / 6.3) ** 2, 2), "z": z} for e in ecarts]


def composer(ident, nom, mecaniques, ouverture, ouvre_cases, evenements, premier_blink, points, angles, quartiers, types, liens, noms,
             fleche=0.4, navettes=(), quais=()):
    """Assemble un plateau au format de `potager-saturne.json`. `points` : id → (x, y, z), D0 en premier."""
    type_de = {case_id: type_case for type_case, ids in types.items() for case_id in ids.split()}
    quartier_de = {case_id: quartier for quartier, ids in quartiers.items() for case_id in ids}
    cases = []
    for case_id, (x, y, z) in points.items():
        type_case = "depart" if case_id == "D0" else type_de.get(case_id, "bleue")
        cases.append({"id": case_id, "x": round(x, 2), "y": round(y, 2), "z": round(z, 2), "quartier": quartier_de[case_id],
                      "emplacementBlink": type_case == "bleue", "type": type_case, "angle": angles[case_id]})
    sorties = [lien["de"] for lien in liens if "navette" not in lien]
    x0, y0, z0 = (round(v, 2) for v in points["D0"])
    return {
        "id": ident,
        "nom": nom,
        "mecaniques": mecaniques,
        "ouverture": ouverture,
        "ouvreCases": ouvre_cases,
        "evenements": evenements,
        "premierBlink": premier_blink,
        "cases": cases,
        "liens": liens,
        "emplacementsBlink": [case["id"] for case in cases if case["emplacementBlink"]],
        "embranchements": [case_id for case_id in points if sorties.count(case_id) > 1],
        "navettes": [{"id": n, "de": de, "vers": vers, "pas": 1, "quaiDepart": quartier_de[de], "quaiArrivee": quartier_de[vers]}
                     for n, de, vers in navettes],
        "depart": {"case": "D0", "places": rangee(x0, y0, z0, fleche),
                   "camera": {"yaw": 0, "distance": 15.5, "elevation": 38,
                              "regard": {"x": x0, "y": round(y0 + 2, 2), "z": round(z0 + 0.4, 2)}}},
        "quais": list(quais),
        "nomsRoutes": noms,
    }


def chainer(*ids):
    return [{"de": de, "vers": vers} for de, vers in zip(ids, ids[1:])]


# ---------------------------------------------------------------- le Potager de Saturne : une boucle ronde

def potager():
    # Un rond un peu plus large que haut : à la télé, la perspective l’écrase déjà. C0 est au milieu, à (0, 0).
    a, b, premier = 13.8, 12.5, -123.0

    # Pas presque réguliers : un peu plus courts à l’est qu’à l’ouest (3,5 m et 3,9 m), pour que P11 tombe franchement à
    # l’est et P17 à l’ouest, là où regarde le Tournesol.
    fin = 3600
    courbe = [(a * math.cos(t), b * math.sin(t)) for t in (math.radians(premier) + 2 * math.pi * i / fin for i in range(fin + 1))]
    cumul = [0.0]
    for p, q in zip(courbe, courbe[1:]):
        cumul.append(cumul[-1] + math.dist(p, q))
    parts = [1 - 0.07 * math.sin(math.pi * (i + 0.5) / 11) for i in range(22)]
    points, polaires, k, avance = {}, {}, 0, 0.0
    for case_id, part in zip(BOUCLE, parts):
        while cumul[k] < avance:
            k += 1
        x, y = courbe[k]
        phi = math.atan2(y, x)
        # Une cuvette : la Citerne en bas, au milieu, et le bord plus haut côté départ. Chaque case se voit d’un coup d’œil.
        points[case_id] = (x, y, 1.9 - 0.55 * math.sin(phi) + 0.12 * math.cos(3 * phi))
        polaires[case_id] = math.degrees(phi)
        avance += cumul[-1] * part / sum(parts)

    # La Clairière : trois routes d’un seul élan, à peine courbées, du bord jusqu’à la Citerne.
    coeur = (0.0, 0.0, 0.9)

    def route(ids, bout, creux):  # `creux` : flèche de la courbe (m)
        x, y, _ = points[bout]
        travers = (-y / math.hypot(x, y), x / math.hypot(x, y))
        for case_id, t in ids:
            px, py, pz = entre(coeur, points[bout], t)
            onde = creux * math.sin(math.pi * t)
            points_clairiere[case_id] = (px + travers[0] * onde, py + travers[1] * onde, pz)

    points_clairiere = {}
    route([("CS1", 2 / 3), ("CS2", 1 / 3)], "P04", -0.7)  # vers l’ouest : le Tournesol, à l’est, ne cache pas CS1
    points_clairiere["C0"] = coeur
    route([("CE1", 1 / 3), ("CE2", 2 / 3)], "P11", 0.7)
    route([("CO1", 1 / 3), ("CO2", 2 / 3)], "P17", -0.7)

    x0, y0, z0 = points["P00"]
    points = {"D0": (x0 - 2.4, y0 - 4.9, round(z0 + 0.3, 1)), **points, **points_clairiere}

    # La caméra est au centre du rond. P11 et P17 gardent les angles de l’est et de l’ouest : la sortie de la Clairière ne
    # tourne alors que d’un quart de tour.
    def cote(phi):
        return 0 if -135 <= phi < -45 else -90 if -45 <= phi < 52 else 180 if 52 <= phi < 140 else 90

    angles = {"D0": 0, **{case_id: cote(phi) for case_id, phi in polaires.items()}, **{case_id: 0 for case_id in points_clairiere}}
    return composer(
        "potager", "Potager de Saturne",
        ["pousses", "tournesol", "citerne", "cueillette"],
        {"rouges": 0.1, "paris": 0.2, "boutique": 0.35, "jardin": 0.45, "chaos": 0.6, "pie": 0.7, "final": 0.9},
        {**OUVERTURE_CASES, "cueillette": "jardin"}, [*EVENEMENTS_COMMUNS, "floraison", "grand_arrosage", "citrouille_geante"], "P21",
        points, angles,
        {"potager": ["D0", *BOUCLE[:11]], "verger": BOUCLE[11:], "clairiere": list(points_clairiere)},
        {"serre": "P02 P12", "citerne": "C0", "cueillette": "P20", "vol_blink": "P15", "boutique": "P07 P18", "cadeau": "P09 CO1",
         "chaos": "P05 P14 CE1", "rouge": "P03 P08 P13 P19 CS2"},
        [*chainer(*BOUCLE, "P00"), {"de": "D0", "vers": "P00", "sensUnique": True},
         *chainer("P04", "CS1", "CS2", "C0"),
         {"de": "C0", "vers": "CE1", "aiguillage": "est"}, *chainer("CE1", "CE2", "P11"),
         {"de": "C0", "vers": "CO1", "aiguillage": "ouest"}, *chainer("CO1", "CO2", "P17")],
        {"P04>P05": "Route principale", "P04>CS1": "Vers la Clairière",
         "C0>CE1": "Vers la Serre", "C0>CO1": "Vers la Cueillette",
         # À reculons, après un Demi-tour.
         "P11>P10": "Route principale", "P11>CE2": "Vers la Clairière",
         "P17>P16": "Route principale", "P17>CO2": "Vers la Clairière"},
        fleche=0.25,  # estrade presque droite : ses bouts restent à plus de 3 m du rond
    )


# ---------------------------------------------------------------- Port-Brume : trois quais droits et une jetée

def port_brume():
    # Le quai de la Grue est la base. Les deux autres montent en biais et se resserrent vers le quatrième bord, le plus court,
    # d’où part la jetée.
    largeur, retrait, profondeur = 27.0, 7.4, 17.4
    coins = {"P00": (0.0, 0.0, 1.2), "P06": (largeur, 0.0, 1.4),
             "P12": (largeur - retrait, profondeur, 2.2), "P16": (retrait, profondeur, 2.1)}
    boucle = {**coins, **en_ligne(BOUCLE[1:6], coins["P00"], coins["P06"]), **en_ligne(BOUCLE[7:12], coins["P06"], coins["P12"]),
              **en_ligne(BOUCLE[13:16], coins["P12"], coins["P16"]), **en_ligne(BOUCLE[17:], coins["P16"], coins["P00"])}
    # La jetée : un ponton d’aller et un ponton de retour, côte à côte, qui filent droit dans le vide jusqu’au nid de la Pie,
    # au point le plus haut du plateau. Quatre pas à l’aller, trois plus longs au retour.
    milieu, voie = largeur / 2, 2.4
    jetee = {"J1": (milieu + voie, 21.4, 2.4), "J2": (milieu + voie, 24.7, 2.6), "J3": (milieu + voie, 28.0, 2.8),
             "J4": (milieu, 31.6, 3.1), "J5": (milieu - voie, 26.8, 2.7), "J6": (milieu - voie, 21.4, 2.4)}
    points = {"D0": (1.8, -5.1, 1.5), **{case_id: boucle[case_id] for case_id in BOUCLE}, **jetee}

    # Un quai par côté, dehors, devant le milieu de ses deux cases : il ne cache ni le chemin ni le bassin. Le vaisseau est
    # rangé le long du bord (`cap` : son avant suit le sens de la marche).
    navettes = ((1, "P03", "P10"), (2, "P09", "P17"), (3, "P18", "P04"))
    quais = []
    for quai, avant, apres, roles in (("grue", "P03", "P04", {"depart": 0, "arrivee": 2}),
                                      ("lanternes", "P09", "P10", {"depart": 1, "arrivee": 0}),
                                      ("caisses", "P17", "P18", {"depart": 2, "arrivee": 1})):
        (xa, ya, za), (xb, yb, zb) = points[avant], points[apres]
        ux, uy = (xb - xa) / math.dist((xa, ya), (xb, yb)), (yb - ya) / math.dist((xa, ya), (xb, yb))
        recul = 4.9
        fiche = {"id": quai, "x": round((xa + xb) / 2 + uy * recul, 2), "y": round((ya + yb) / 2 - ux * recul, 2),
                 "z": round((za + zb) / 2, 2), "cap": round(math.degrees(math.atan2(-uy, ux)))}
        for role, rang in roles.items():
            numero, de, vers = navettes[rang]
            fiche[role] = {"navette": numero, "case": de if role == "depart" else vers}
        quais.append(fiche)

    # Au coin, la case prend l’angle du côté où l’on va : le pion avance toujours de gauche à droite.
    angles = {"D0": 0, **{case_id: 0 if i < 6 else -90 if i < 12 else 180 if i < 16 else 90 for i, case_id in enumerate(BOUCLE)},
              **{case_id: 180 for case_id in jetee}}
    return composer(
        "port-brume", "Port-Brume",
        ["navettes"],
        {"rouges": 0.1, "paris": 0.2, "boutique": 0.35, "pie": 0.5, "chaos": 0.65, "final": 0.9},
        dict(OUVERTURE_CASES), [*EVENEMENTS_COMMUNS, "grand_depart"], "P12",
        points, angles,
        {"grue": ["D0", *BOUCLE[:7]], "lanternes": BOUCLE[7:14], "caisses": BOUCLE[14:], "jetee": list(jetee)},
        {"vol_blink": "J4", "boutique": "P06 P19", "cadeau": "P08 P20 J3", "chaos": "P05 P13 J5", "rouge": "P02 P07 P11 P15 P21 J2"},
        [*chainer(*BOUCLE, "P00"), {"de": "D0", "vers": "P00", "sensUnique": True},
         *chainer("P12", "J1", "J2", "J3", "J4", "J5", "J6", "P16"),
         *({"de": de, "vers": vers, "navette": n, "sensUnique": True} for n, de, vers in navettes)],
        {"P03>P04": "Route principale", "P03>P10": "Navette vers les Lanternes",
         "P09>P10": "Route principale", "P09>P17": "Navette vers les Caisses",
         "P18>P19": "Route principale", "P18>P04": "Navette vers la Grue",
         "P12>P13": "Route principale", "P12>J1": "Vers la jetée de la Pie",
         # À reculons, après un Demi-tour.
         "P16>P15": "Route principale", "P16>J6": "Vers la jetée de la Pie"},
        navettes=navettes, quais=quais,
    )


PLATEAUX = {"potager": (potager, "PLATEAU_POTAGER"), "port-brume": (port_brume, "PLATEAU_PORT_BRUME")}


# ---------------------------------------------------------------- fichiers

def ecrire(ident, plateau, constante):
    fichier = SOURCE / "plateaux" / f"{ident}.json"
    fichier.write_text(json.dumps(plateau, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    partage = json.dumps({cle: plateau[cle] for cle in CLES_TS}, ensure_ascii=False, indent=2)
    copie = SOURCE / f"plateau-{ident}.ts"
    copie.write_text(f'// Généré depuis plateaux/{ident}.json par game-design/simulation/tracer_plateaux.py.\n'
                     f'import type {{ Plateau }} from "./plateau.js";\n\nexport const {constante}: Plateau = {partage};\n', encoding="utf-8")
    print(f"{fichier}\n{copie}")


# ---------------------------------------------------------------- aperçu

FOND, LAMPE, NUIT = "#0E1652", "#FFF3D6", "#0E1652"
TYPES = {  # remplissage, bord, texte, nom ; couleurs de DESIGN.md
    "bleue": ("#3F86FF", NUIT, NUIT, "Bleue +4"), "rouge": ("#FF6B4A", NUIT, NUIT, "Rouge −2"),
    "boutique": ("#33D69F", NUIT, NUIT, "Boutique"), "cadeau": ("#B9C2F0", NUIT, NUIT, "Cadeau"),
    "chaos": ("#1A0509", "#FF2E3E", LAMPE, "Chaos"), "vol_blink": ("#9670FF", NUIT, NUIT, "Pie"),
    "serre": ("#C8F290", NUIT, NUIT, "Serre"), "cueillette": ("#FF9A3D", NUIT, NUIT, "Cueillette"),
    "citerne": ("#3FE6E6", NUIT, NUIT, "Citerne"), "depart": ("#6D78C8", NUIT, LAMPE, "Départ"),
}
SOLS = {"potager": "#E8A87E", "verger": "#AAD284", "clairiere": "#CDE9B8",
        "grue": "#C9743A", "lanternes": "#B08D57", "caisses": "#8A5A3C", "jetee": "#6E7F78"}
NOMS = {  # nom du quartier et place de l’étiquette, là où rien ne passe
    "potager": ("Le\nPotager", (9.6, -2.6)), "verger": ("Le\nVerger", (-10.4, 0.0)), "clairiere": ("La Clairière", (0.0, 6.6)),
    "grue": ("Quai de la Grue", (21.6, -2.6)), "lanternes": ("Quai des\nLanternes", (29.4, 5.4)),
    "caisses": ("Quai aux\nCaisses", (-1.4, 9.0)), "jetee": ("La Jetée", (20.6, 27.2)),
}
VOL = "#7BFFE8"


def apercu(plateau, dossier):
    from PIL import Image, ImageDraw, ImageFont

    fin, echelle, marge, panneau = 2, 34, 4.6, 13.5   # finesse, pixels par mètre, marge et légende (m)
    par_id = {case["id"]: case for case in plateau["cases"]}
    places, quais = plateau["depart"]["places"], plateau["quais"]
    points = plateau["cases"] + places + quais
    x0, y0 = min(p["x"] for p in points) - marge, min(p["y"] for p in points) - marge
    x1, y1 = max(p["x"] for p in points) + marge, max(p["y"] for p in points) + marge
    k = echelle * fin
    port = bool(quais)
    image = Image.new("RGB", (int((x1 - x0 + panneau) * k), int((y1 - y0) * k)), "#0C2B2E" if port else FOND)
    dessin = ImageDraw.Draw(image)

    def police(m, gras=True):
        nom = "Inter-Bold.otf" if gras else "Inter-Medium.otf"
        try:
            return ImageFont.truetype(nom, int(m * k))
        except OSError:
            return ImageFont.truetype("DejaVuSans-Bold.ttf" if gras else "DejaVuSans.ttf", int(m * k))

    def px(p):
        x, y = (p["x"], p["y"]) if isinstance(p, dict) else p
        return ((x - x0) * k, (y - y0) * k)

    def disque(p, r, fond, bord=None, trait=0.12):
        x, y = px(p)
        dessin.ellipse([x - r * k, y - r * k, x + r * k, y + r * k], fill=fond, outline=bord, width=int(trait * k) if bord else 0)

    def bande(a, b, largeur, couleur):
        dessin.line([px(a), px(b)], fill=couleur, width=int(largeur * k))
        for bout in (a, b):
            disque(bout, largeur / 2, couleur)

    def fleche(p, d, taille, couleur):
        x, y = px(p)
        n = math.hypot(*d)
        ux, uy = d[0] / n * taille * k, d[1] / n * taille * k
        dessin.polygon([(x + ux, y + uy), (x - ux * 0.7 - uy * 0.9, y - uy * 0.7 + ux * 0.9), (x - ux * 0.7 + uy * 0.9, y - uy * 0.7 - ux * 0.9)],
                       fill=couleur)

    def texte(p, mots, taille, couleur, gras=True, ancre="mm"):
        dessin.text(px(p), mots, font=police(taille, gras), fill=couleur, anchor=ancre, align="center")

    # Sol : l’île du Potager (4,4 m autour des chemins, `Terrain.RAYON_BASE`), les pontons du Port (3,2 m de large).
    chemins = [lien for lien in plateau["liens"] if "navette" not in lien]
    if port:
        for quai in quais:
            disque(quai, 2.6, SOLS[quai["id"]])
            for role in ("depart", "arrivee"):
                bande(quai, par_id[quai[role]["case"]], 0.9, SOLS[quai["id"]])
        bande(places[0], places[-1], 2.84, "#1C2A86")
    else:
        for lien in chemins:
            bande(par_id[lien["de"]], par_id[lien["vers"]], 8.8, SOLS["verger"])
        dessin.polygon([px(par_id[c]) for c in BOUCLE], fill=SOLS["verger"])
        for a, b in zip(places, places[1:]):
            bande(a, b, 8.8, SOLS["potager"])
        for lien in chemins:
            if par_id[lien["de"]]["quartier"] == "potager" and par_id[lien["vers"]]["quartier"] in ("potager", "verger"):
                bande(par_id[lien["de"]], par_id[lien["vers"]], 8.8, SOLS["potager"])
        for lien in chemins:
            if par_id[lien["de"]]["quartier"] == "verger" and lien["vers"] != "P00":
                bande(par_id[lien["de"]], par_id[lien["vers"]], 8.8, SOLS["verger"])
        disque(par_id["C0"], 8.8, SOLS["clairiere"])
        bande(places[0], places[-1], 2.84, "#1C2A86")
    for lien in chemins:
        a, b = par_id[lien["de"]], par_id[lien["vers"]]
        if port and lien["de"] != "D0":
            bande(a, b, 3.2, SOLS[a["quartier"] if a["quartier"] == b["quartier"] or b["quartier"] != "jetee" else "jetee"])
    for lien in chemins:
        bande(par_id[lien["de"]], par_id[lien["vers"]], 1.0, "#3446B0")
    for lien in chemins:
        a, b = par_id[lien["de"]], par_id[lien["vers"]]
        fleche(((a["x"] + b["x"]) / 2, (a["y"] + b["y"]) / 2), (b["x"] - a["x"], b["y"] - a["y"]), 0.36, LAMPE)

    # Navettes : un vol passe sous le plateau, d’un quai à l’autre.
    par_quai = {quai["id"]: quai for quai in quais}
    milieu = (sum(par_id[c]["x"] for c in BOUCLE) / 22, sum(par_id[c]["y"] for c in BOUCLE) / 22)
    for navette in plateau["navettes"]:
        a, b = par_quai[navette["quaiDepart"]], par_quai[navette["quaiArrivee"]]
        pa, pb = (a["x"], a["y"]), (b["x"], b["y"])
        c = entre(entre(pa, pb, 0.5), milieu, 0.35)
        trace = [entre(entre(pa, c, t / 60), entre(c, pb, t / 60), t / 60) for t in range(7, 52)]
        for i in range(0, len(trace) - 1, 3):
            dessin.line([px(trace[i]), px(trace[i + 1])], fill=VOL, width=int(0.22 * k))
        fleche(trace[-1], (trace[-1][0] - trace[-4][0], trace[-1][1] - trace[-4][1]), 0.6, VOL)
        disque(trace[22], 0.75, VOL)
        texte(trace[22], str(navette["id"]), 0.95, NUIT)

    # Place de départ, avec l’arche derrière.
    for place in places:
        disque(place, 0.72, "#6D78C8")
    arche = ((places[3]["x"] + places[4]["x"]) / 2, places[3]["y"] - 2.15)
    dessin.rounded_rectangle([*px((arche[0] - 3.4, arche[1] - 0.35)), *px((arche[0] + 3.4, arche[1] + 0.35))], radius=int(0.3 * k), fill=LAMPE)
    texte(arche, "DÉPART", 0.62, NUIT)
    for quai in quais:
        disque(quai, 1.45, "#0C2B2E", VOL, 0.16)
        angle = math.radians(quai["cap"])
        fleche(quai, (math.cos(angle), -math.sin(angle)), 0.75, VOL)

    # Cases : nom dedans, hauteur dessous, et un trait blanc du côté de la caméra.
    for case in plateau["cases"][1:]:
        fond, bord, encre, _ = TYPES[case["type"]]
        angle = math.radians(case["angle"])
        dessin.line([px(case), px((case["x"] + 1.5 * math.sin(angle), case["y"] + 1.5 * math.cos(angle)))], fill="#FFFFFF", width=int(0.16 * k))
        rayon = 1.2 if case["type"] == "citerne" else 1.05
        disque(case, rayon, fond, "#FFFFFF" if case["id"] == plateau["premierBlink"] else bord, 0.18)
        texte((case["x"], case["y"] - 0.16), case["id"], 0.72, encre)
        texte((case["x"], case["y"] + 0.5), f"{case['z']:.1f}".replace(".", ","), 0.42, encre, gras=False)

    for quartier in dict.fromkeys(case["quartier"] for case in plateau["cases"]):
        nom, place = NOMS[quartier]
        texte(place, nom, 0.8, LAMPE if port else NUIT)

    # Légende.
    gx, gy = x1 + 0.2, y0 + 1.6
    texte((gx, gy), plateau["nom"], 1.35, LAMPE, ancre="lm")
    l, h = (max(p[axe] for p in points) - min(p[axe] for p in points) for axe in ("x", "y"))
    gy += 1.5
    texte((gx, gy), f"{len(plateau['cases']) - 1} cases, {l:.1f} m × {h:.1f} m".replace(".", ","), 0.68, "#B9C2F0", gras=False, ancre="lm")
    gy += 1.6
    comptes = {t: sum(case["type"] == t for case in plateau["cases"]) for t in TYPES}
    for type_case, (fond, bord, _, nom) in TYPES.items():
        if comptes[type_case] and type_case != "depart":
            disque((gx + 0.5, gy), 0.5, fond, bord, 0.12)
            texte((gx + 1.4, gy), f"{nom} : {comptes[type_case]}", 0.68, LAMPE, gras=False, ancre="lm")
            gy += 1.3
    gy += 0.5
    texte((gx, gy), "Aux carrefours", 0.75, LAMPE, ancre="lm")
    for cle, nom in plateau["nomsRoutes"].items():
        gy += 1.05
        texte((gx, gy), f"{cle.replace('>', ' → ')}   {nom}", 0.56, "#B9C2F0", gras=False, ancre="lm")
    gy += 1.6
    for ligne in ("Vu comme à la télé : la caméra est en bas.", "Trait blanc : côté de la caméra de suivi.", "Cerclée de blanc : premier Blink.",
                  "Chiffre sous le nom : hauteur (m)."):
        texte((gx, gy), ligne, 0.5, "#B9C2F0", gras=False, ancre="lm")
        gy += 0.85
    bande((gx + 0.1, gy + 0.6), (gx + 5.1, gy + 0.6), 0.12, LAMPE)
    texte((gx + 5.7, gy + 0.6), "5 m", 0.56, LAMPE, gras=False, ancre="lm")

    dossier.mkdir(parents=True, exist_ok=True)
    chemin = dossier / f"{plateau['id']}.png"
    image.resize((image.width // fin, image.height // fin), Image.LANCZOS).save(chemin)
    print(chemin)


def main():
    args = sys.argv[1:]
    if args and (args[0] != "--apercu" or len(args) != 2):
        sys.exit(__doc__)
    for ident, (tracer, constante) in PLATEAUX.items():
        if args:
            apercu(tracer(), pathlib.Path(args[1]))
        else:
            ecrire(ident, tracer(), constante)


if __name__ == "__main__":
    main()

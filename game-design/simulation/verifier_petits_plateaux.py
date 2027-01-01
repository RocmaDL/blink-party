#!/usr/bin/env python3
"""Vérifie les deux plateaux courts, le Potager de Saturne (29 cases) et Port-Brume (28 cases).

Mêmes règles que `verifier_plateau.py`, avec les valeurs du plan `docs/superpowers/plans/2026-12-29-deux-plateaux.md`.
Ce qui est attendu est réécrit ici exprès, sans rien reprendre de `tracer_plateaux.py` : une case changée d’un seul côté se voit.

Usage : python3 verifier_petits_plateaux.py [potager] [port-brume]   Sans argument : les deux.
"""
import json
import math
import pathlib
import sys
from collections import Counter, deque

SOURCE = pathlib.Path(__file__).resolve().parents[2] / "packages" / "shared" / "src"

# Distances (m). Le minimum se mesure à plat et le maximum en volume : c’est chaque fois le plus sévère des deux.
PAS_MIN, PAS_MAX = 3.0, 5.5
ECART_MIN = 3.0
MARCHE_MAX = 0.7
COEUR_MIN = 10.5  # cercle réservé à la Clairière autour de C0 (`QuartierClairiere.RAYON_RESERVE`)
QUAI_MAX = 6.5
CHEMIN_CASE_MIN = 2.0  # un chemin ne frôle pas une case qu’il ne dessert pas
ECART_STATIONS = 6
PLACES_DEPART = 10
ECART_PLACES = 1.6
SIGNES_ROUTE = 26    # « Navette vers les Lanternes » : vu à la télé et sur un téléphone de 360 px
# Sud, est, nord, ouest : la caméra, à l’intérieur de la boucle, est vers (sin, cos) de cet angle, y du plan vers elle à 0.
ANGLES = {0, -90, 180, 90}
SPECIALES_EXCLUES = ("bleue", "depart")


def boucle():
    return [f"P{i:02d}" for i in range(22)]


def suite(*ids):
    return list(zip(ids, ids[1:]))


def quartiers(**bornes):
    """quartiers(grue=["P00", "P01"]) → {"P00": "grue", "P01": "grue"}."""
    return {ident: nom for nom, ids in bornes.items() for ident in ids}


P = boucle()
COMMUNS = ["panier_garni", "blink_brade", "jour_bleu", "colis_perdu", "vent_dans_le_dos", "vote_blink", "un_de_pour_tous"]
ATTENDUS = {
    "potager": {
        "nom": "Potager de Saturne",
        "constante": "PLATEAU_POTAGER",
        "mecaniques": ["pousses", "tournesol", "citerne", "cueillette"],
        "ouverture": {"rouges": 0.1, "paris": 0.2, "boutique": 0.35, "jardin": 0.45, "chaos": 0.6, "pie": 0.7, "final": 0.9},
        "ouvreCases": {"rouge": "rouges", "boutique": "boutique", "cadeau": "boutique", "chaos": "chaos", "vol_blink": "pie",
                       "cueillette": "jardin"},
        "evenements": [*COMMUNS, "floraison", "grand_arrosage", "citrouille_geante"],
        "premierBlink": "P21",
        "quartiers": quartiers(potager=["D0", *P[:11]], verger=P[11:], clairiere=["CS1", "CS2", "C0", "CE1", "CE2", "CO1", "CO2"]),
        "types": {"serre": "P02 P12", "citerne": "C0", "cueillette": "P20", "vol_blink": "P15", "boutique": "P07 P18",
                  "cadeau": "P09 CO1", "chaos": "P05 P14 CE1", "rouge": "P03 P08 P13 P19 CS2"},
        "bleues": 12,
        "chemins": suite("P04", "CS1", "CS2", "C0") + suite("C0", "CE1", "CE2", "P11") + suite("C0", "CO1", "CO2", "P17"),
        "aiguillages": {("C0", "CE1"): "est", ("C0", "CO1"): "ouest"},
        "navettes": {},
        "quais": set(),
        "fourches": {"P04", "C0"},
        "blinks_mini": {"potager": 3, "verger": 3, "clairiere": 3},
    },
    "port-brume": {
        "nom": "Port-Brume",
        "constante": "PLATEAU_PORT_BRUME",
        "mecaniques": ["navettes"],
        "ouverture": {"rouges": 0.1, "paris": 0.2, "boutique": 0.35, "pie": 0.5, "chaos": 0.65, "final": 0.9},
        "ouvreCases": {"rouge": "rouges", "boutique": "boutique", "cadeau": "boutique", "chaos": "chaos", "vol_blink": "pie"},
        "evenements": [*COMMUNS, "grand_depart"],
        "premierBlink": "P12",
        "quartiers": quartiers(grue=["D0", *P[:7]], lanternes=P[7:14], caisses=P[14:], jetee=["J1", "J2", "J3", "J4", "J5", "J6"]),
        "types": {"vol_blink": "J4", "boutique": "P06 P19", "cadeau": "P08 P20 J3", "chaos": "P05 P13 J5",
                  "rouge": "P02 P07 P11 P15 P21 J2"},
        "bleues": 13,
        "chemins": suite("P12", "J1", "J2", "J3", "J4", "J5", "J6", "P16"),
        "aiguillages": {},
        "navettes": {1: ("P03", "P10"), 2: ("P09", "P17"), 3: ("P18", "P04")},
        "quais": {"grue", "lanternes", "caisses"},
        "fourches": {"P12"},
        # La règle d’origine demande trois emplacements du Blink par quartier. La Jetée n’a que deux cases bleues (J1 et J6),
        # par décision du plan : son minimum est donc de 2.
        "blinks_mini": {"grue": 3, "lanternes": 3, "caisses": 3, "jetee": 2},
    },
}


# ---------------------------------------------------------------- géométrie à plat

def plan(point):
    return (point["x"], point["y"])


def volume(a, b):
    return math.dist((a["x"], a["y"], a["z"]), (b["x"], b["y"], b["z"]))


def _cote(a, b, c):
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])


def ecart_au_segment(p, a, b):
    longueur = math.dist(a, b) ** 2
    t = 0.0 if longueur == 0 else max(0.0, min(1.0, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / longueur))
    return math.dist(p, (a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])))


def se_croisent(a, b, c, d):
    if _cote(a, b, c) * _cote(a, b, d) < 0 and _cote(c, d, a) * _cote(c, d, b) < 0:
        return True
    return min(ecart_au_segment(a, c, d), ecart_au_segment(b, c, d), ecart_au_segment(c, a, b), ecart_au_segment(d, a, b)) < 1e-6


# ---------------------------------------------------------------- contrôle

def verifier(ident):
    """Renvoie (erreurs, lignes de mesures)."""
    attendu = ATTENDUS[ident]
    fichier = SOURCE / "plateaux" / f"{ident}.json"
    if not fichier.exists():
        return [f"Fichier absent : {fichier}."], []
    plateau = json.loads(fichier.read_text(encoding="utf-8"))
    erreurs = []

    for cle in ("nom", "mecaniques", "ouverture", "ouvreCases", "evenements", "premierBlink"):
        if plateau.get(cle) != attendu[cle]:
            erreurs.append(f"« {cle} » incorrect : {plateau.get(cle)}.")
    if plateau.get("id") != ident:
        erreurs.append(f"Identifiant incorrect : {plateau.get('id')}.")

    # Cases : les bonnes, une fois chacune, complètes. Sans elles, le reste ne se mesure pas.
    cases = plateau.get("cases", [])
    par_id = {case["id"]: case for case in cases}
    manquantes, en_trop = set(attendu["quartiers"]) - set(par_id), set(par_id) - set(attendu["quartiers"])
    if manquantes or en_trop or len(par_id) != len(cases):
        return erreurs + [f"Cases incorrectes. Manquantes : {sorted(manquantes)}. En trop : {sorted(en_trop)}."], []
    incompletes = [c["id"] for c in cases if not all(isinstance(c.get(cle), (int, float)) for cle in ("x", "y", "z", "angle"))]
    if incompletes:
        return erreurs + [f"Position ou angle absent : {incompletes}."], []

    # Types et quartiers, case par case.
    types = {case_id: type_case for type_case, ids in attendu["types"].items() for case_id in ids.split()}
    for case in cases:
        type_voulu = "depart" if case["id"] == "D0" else types.get(case["id"], "bleue")
        if case["type"] != type_voulu:
            erreurs.append(f"{case['id']} est « {case['type']} » au lieu de « {type_voulu} ».")
        if case.get("quartier") != attendu["quartiers"][case["id"]]:
            erreurs.append(f"{case['id']} est dans « {case.get('quartier')} » au lieu de « {attendu['quartiers'][case['id']]} ».")
    comptes = Counter(case["type"] for case in cases)
    if comptes["bleue"] != attendu["bleues"]:
        erreurs.append(f"{comptes['bleue']} cases bleues au lieu de {attendu['bleues']}.")

    # Liens : la boucle, les chemins à l’écart, le départ et les vols, rien d’autre.
    voulus = {(de, vers): {} for de, vers in suite(*P, P[0]) + attendu["chemins"]}
    voulus["D0", "P00"] = {"sensUnique": True}
    for paire, cote in attendu["aiguillages"].items():
        voulus[paire] = {"aiguillage": cote}
    for numero, paire in attendu["navettes"].items():
        voulus[paire] = {"navette": numero, "sensUnique": True}
    liens = plateau.get("liens", [])
    ecrits = {(lien["de"], lien["vers"]): {cle: v for cle, v in lien.items() if cle not in ("de", "vers")} for lien in liens}
    if len(ecrits) != len(liens):
        erreurs.append("Un lien est écrit deux fois.")
    for paire in sorted(set(voulus) | set(ecrits)):
        if voulus.get(paire) != ecrits.get(paire):
            erreurs.append(f"Lien {paire[0]} → {paire[1]} : {ecrits.get(paire, 'absent')} au lieu de {voulus.get(paire, 'rien')}.")
    if any(bout not in par_id for paire in ecrits for bout in paire):
        return erreurs, []
    suivants = {i: [vers for de, vers in ecrits if de == i] for i in par_id}
    a_pied = {i: [vers for de, vers in ecrits if de == i and "navette" not in ecrits[de, vers]] for i in par_id}
    a_reculons = {i: [de for de, vers in ecrits if vers == i and not ecrits[de, vers].get("sensUnique")] for i in par_id}
    marchables = [paire for paire in ecrits if "navette" not in ecrits[paire]]

    # Tout s’atteint à pied depuis le départ, et rien n’est un cul-de-sac.
    if any(not a_pied[i] for i in par_id):
        erreurs.append("Au moins une case n’a aucune suite à pied.")
    atteints, file = set(), deque(["D0"])
    while file:
        i = file.popleft()
        if i not in atteints:
            atteints.add(i)
            file.extend(a_pied[i])
    if atteints != set(par_id):
        erreurs.append(f"Inaccessibles à pied depuis le départ : {sorted(set(par_id) - atteints)}.")

    # Place de départ.
    depart = plateau.get("depart", {})
    places = depart.get("places", [])
    if cases[0]["id"] != "D0" or depart.get("case") != "D0" or cases[0]["type"] != "depart":
        erreurs.append("La place de départ doit être la première case, de type « depart ».")
    if a_pied["D0"] != ["P00"] or any(vers == "D0" for _, vers in ecrits):
        erreurs.append("La place de départ doit avoir une seule sortie, à sens unique, et aucune entrée.")
    if len(places) != PLACES_DEPART:
        erreurs.append(f"Il faut {PLACES_DEPART} places de départ : {len(places)}.")
    if any(math.dist(plan(a), plan(b)) < ECART_PLACES for a, b in zip(places, places[1:])):
        erreurs.append(f"Deux places de départ à moins de {ECART_PLACES} m.")
    place_proche = min(((math.dist(plan(p), plan(c)), n + 1, c["id"]) for n, p in enumerate(places) for c in cases[1:]),
                       default=(math.inf, 0, ""))
    if place_proche[0] < ECART_MIN:
        erreurs.append(f"La place de départ {place_proche[1]} est à {place_proche[0]:.2f} m de {place_proche[2]}.")

    # Distances et relief.
    pas = sorted((math.dist(plan(par_id[a]), plan(par_id[b])), volume(par_id[a], par_id[b]), a, b) for a, b in marchables)
    for a_plat, en_volume, a, b in pas:
        if a_plat < PAS_MIN - 1e-6 or en_volume > PAS_MAX + 1e-6:
            erreurs.append(f"Pas de {a_plat:.2f} m entre {a} et {b} ({PAS_MIN} à {PAS_MAX} m attendus).")
    serrees = min((math.dist(plan(a), plan(b)), a["id"], b["id"]) for n, a in enumerate(cases) for b in cases[n + 1:])
    if serrees[0] < ECART_MIN - 1e-6:
        erreurs.append(f"Cases trop proches : {serrees[1]} et {serrees[2]} ({serrees[0]:.2f} m).")
    marche = max((abs(par_id[a]["z"] - par_id[b]["z"]), a, b) for a, b in marchables)
    if marche[0] > MARCHE_MAX + 1e-6:
        erreurs.append(f"Marche trop haute : {marche[0]:.2f} m entre {marche[1]} et {marche[2]}.")

    # Le Blink se pose sur toutes les bleues, et nulle part ailleurs.
    emplacements = plateau.get("emplacementsBlink", [])
    if sorted(emplacements) != sorted(case["id"] for case in cases if case["type"] == "bleue"):
        erreurs.append("Le Blink doit pouvoir se poser sur chaque case bleue, et nulle part ailleurs.")
    if any(case.get("emplacementBlink") != (case["id"] in emplacements) for case in cases):
        erreurs.append("Les indicateurs des cases et la liste des emplacements du Blink divergent.")
    if plateau.get("premierBlink") not in emplacements:
        erreurs.append(f"Le premier Blink ne peut pas se poser sur {plateau.get('premierBlink')}.")
    blinks = Counter(par_id[i]["quartier"] for i in emplacements if i in par_id)
    for quartier, mini in attendu["blinks_mini"].items():
        if blinks[quartier] < mini:
            erreurs.append(f"« {quartier} » n’a que {blinks[quartier]} emplacement(s) du Blink ({mini} attendus).")

    # Boutiques : le compte de cases de l’une à la suivante, par n’importe quel chemin, navettes comprises.
    boutiques = {case["id"] for case in cases if case["type"] == "boutique"}
    ecart_boutiques = math.inf
    for i in sorted(boutiques):
        ecart, front, vues = 0, {i}, set()
        while front and not (ecart and front & boutiques):
            vues |= front
            front = {s for c in front for s in suivants[c]} - (vues - {i})
            ecart += 1
        if front:
            ecart_boutiques = min(ecart_boutiques, ecart)
            if ecart < ECART_STATIONS:
                erreurs.append(f"Une autre boutique à {ecart} cases seulement après {i}.")
    for a, b in marchables:
        if par_id[a]["type"] == par_id[b]["type"] and par_id[a]["type"] not in SPECIALES_EXCLUES:
            erreurs.append(f"Deux cases « {par_id[a]['type']} » à la suite : {a} puis {b}.")

    # Fourches et noms des routes, dans les deux sens de marche.
    if set(plateau.get("embranchements", [])) != attendu["fourches"] or {i for i in par_id if len(a_pied[i]) > 1} != attendu["fourches"]:
        erreurs.append(f"Les embranchements doivent être {sorted(attendu['fourches'])} : {plateau.get('embranchements')}.")
    noms = plateau.get("nomsRoutes", {})
    a_nommer = {f"{i}>{vers}" for i in par_id for sorties in (suivants[i], a_reculons[i]) if len(sorties) > 1 for vers in sorties}
    for cle in sorted(a_nommer ^ set(noms)):
        erreurs.append(f"Route sans nom : {cle}." if cle in a_nommer else f"Nom de route sans choix à faire : {cle}.")
    for cle, nom in noms.items():
        if not nom.strip() or len(nom) > SIGNES_ROUTE:
            erreurs.append(f"Nom de route vide ou trop long ({len(nom)} signes) : {cle} « {nom} ».")
    for i in par_id:
        for sorties in (suivants[i], a_reculons[i]):
            ici = [noms.get(f"{i}>{vers}") for vers in sorties]
            if len(ici) > 1 and len(set(ici)) != len(ici):
                erreurs.append(f"Deux sorties de {i} portent le même nom : {ici}.")

    # Navettes et quais.
    lignes = {n["id"]: (n["de"], n["vers"]) for n in plateau.get("navettes", [])}
    if lignes != attendu["navettes"] or len(lignes) != len(plateau.get("navettes", [])):
        erreurs.append(f"Navettes incorrectes : {lignes}.")
    quais = {quai["id"]: quai for quai in plateau.get("quais", [])}
    if set(quais) != attendu["quais"] or len(quais) != len(plateau.get("quais", [])):
        erreurs.append(f"Quais incorrects : {sorted(quais)}.")
    for navette in plateau.get("navettes", []):
        for role, cle, case_id in (("depart", "quaiDepart", navette["de"]), ("arrivee", "quaiArrivee", navette["vers"])):
            quai = quais.get(navette.get(cle), {})
            if quai.get(role) != {"navette": navette["id"], "case": case_id} or navette.get(cle) != par_id[case_id]["quartier"]:
                erreurs.append(f"Le quai « {navette.get(cle)} » ne dessert pas la navette {navette['id']} ({role}).")
    acces = [(volume(quai, par_id[quai[role]["case"]]), quai["id"], quai[role]["case"])
             for quai in quais.values() for role in ("depart", "arrivee") if role in quai]
    for distance, quai_id, case_id in acces:
        if distance >= QUAI_MAX:
            erreurs.append(f"Le quai « {quai_id} » est à {distance:.2f} m de {case_id} (moins de {QUAI_MAX} m attendus).")

    # Rien ne se croise au sol : chemins, passerelles des quais, estrade de départ.
    traits = [(a, b, plan(par_id[a]), plan(par_id[b])) for a, b in marchables]
    traits += [(f"quai {q['id']}", q[role]["case"], plan(q), plan(par_id[q[role]["case"]]))
               for q in quais.values() for role in ("depart", "arrivee") if role in q]
    if places:
        traits.append(("D0", "estrade", plan(places[0]), plan(places[-1])))
    for n, (a, b, pa, pb) in enumerate(traits):
        for c, d, pc, pd in traits[n + 1:]:
            if not {a, b} & {c, d} and se_croisent(pa, pb, pc, pd):
                erreurs.append(f"Croisement : {a}–{b} et {c}–{d}.")
        for case in cases:
            if case["id"] not in (a, b) and ecart_au_segment(plan(case), pa, pb) < CHEMIN_CASE_MIN:
                erreurs.append(f"Le chemin {a}–{b} passe à moins de {CHEMIN_CASE_MIN} m de {case['id']}.")

    # Caméra : dedans, et le pion avance de gauche à droite sur la boucle (`CameraSuivi`).
    milieu = [sum(par_id[i][axe] for i in P) / len(P) for axe in ("x", "y")]
    for case in cases:
        if case["angle"] not in ANGLES:
            erreurs.append(f"Angle inconnu pour {case['id']} : {case['angle']}.")
    for a, b in suite(*P, P[0]):
        angle = math.radians(par_id[a]["angle"])
        (xa, ya), (xb, yb) = plan(par_id[a]), plan(par_id[b])
        if math.sin(angle) * (milieu[0] - xa) + math.cos(angle) * (milieu[1] - ya) <= 0:
            erreurs.append(f"La caméra de {a} est à l’extérieur de la boucle.")
        if math.cos(angle) * (xb - xa) - math.sin(angle) * (yb - ya) <= 0:
            erreurs.append(f"De {a} à {b}, le pion avance de droite à gauche.")
    if par_id["D0"]["angle"] != 0:
        erreurs.append("La place de départ se regarde à 0 : l’arche est derrière elle, vers les y décroissants.")

    # Le cœur du Potager.
    coeur = None
    if "C0" in par_id:
        coeur = min((math.dist(plan(par_id["C0"]), plan(par_id[i])), i) for i in P)
        if coeur[0] < COEUR_MIN:
            erreurs.append(f"C0 est à {coeur[0]:.2f} m de {coeur[1]} ({COEUR_MIN} m au moins).")

    # La copie TypeScript dit la même chose que le JSON.
    ts = SOURCE / f"plateau-{ident}.ts"
    if not ts.exists():
        erreurs.append(f"Fichier absent : {ts}.")
    else:
        texte = ts.read_text(encoding="utf-8")
        copie = json.loads(texte[texte.index("= {") + 2:texte.rindex("}") + 1])
        ecarts = [cle for cle in copie if copie[cle] != plateau.get(cle)]
        if ecarts or f"export const {attendu['constante']}: Plateau" not in texte:
            erreurs.append(f"La copie TypeScript ne correspond pas au JSON : {ecarts or attendu['constante']}.")

    points = cases + places + list(quais.values())
    largeur, hauteur = (max(p[axe] for p in points) - min(p[axe] for p in points) for axe in ("x", "y"))
    relief = [case["z"] for case in cases]
    mesures = [
        f"{len(cases) - 1} cases et la place de départ, {len(attendu['fourches'])} fourche(s) à pied, {len(lignes)} navette(s), "
        f"{len(emplacements)} emplacements du Blink.",
        f"Types : {', '.join(f'{n} {t}' for t, n in comptes.most_common())}.",
        f"Pas : {pas[0][0]:.2f} m ({pas[0][2]}–{pas[0][3]}) à {max(p[1] for p in pas):.2f} m. "
        f"Cases les plus proches : {serrees[1]}–{serrees[2]}, {serrees[0]:.2f} m.",
        f"Marche la plus haute : {marche[0]:.2f} m ({marche[1]}–{marche[2]}). Relief de {min(relief):.2f} à {max(relief):.2f} m.",
        f"D’une boutique à la suivante : {ecart_boutiques} cases au moins. Nom de route le plus long : "
        f"{max(map(len, noms.values()), default=0)} signes.",
        f"Place de départ {place_proche[1]} à {place_proche[0]:.2f} m de {place_proche[2]}, la case la plus proche.",
        f"Emprise, départ et quais compris : {largeur:.1f} m × {hauteur:.1f} m.",
    ]
    if coeur:
        mesures.append(f"C0 à {coeur[0]:.2f} m de la boucle ({coeur[1]}).")
    if acces:
        mesures.append(f"Quai le plus loin de sa case : {max(acces)[0]:.2f} m ({max(acces)[1]}–{max(acces)[2]}).")
    return erreurs, mesures


def main():
    demandes = sys.argv[1:] or list(ATTENDUS)
    inconnus = [ident for ident in demandes if ident not in ATTENDUS]
    if inconnus:
        sys.exit(f"Plateau inconnu : {', '.join(inconnus)}. Au choix : {', '.join(ATTENDUS)}.")
    code = 0
    for ident in demandes:
        erreurs, mesures = verifier(ident)
        print(f"{'ÉCHEC' if erreurs else 'OK'} — {ident}")
        for ligne in erreurs or mesures:
            print(f"- {ligne}")
        code = code or int(bool(erreurs))
    return code


if __name__ == "__main__":
    sys.exit(main())

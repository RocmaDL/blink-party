#!/usr/bin/env python3
"""Vérifie la structure, les types, le relief et les distances du Potager de Saturne."""
import json
import math
import pathlib
import sys
from collections import Counter, deque


ICI = pathlib.Path(__file__).resolve().parent
FICHIER = ICI.parents[1] / "packages" / "shared" / "src" / "plateaux" / "potager-saturne.json"
# Cases à parcourir, au moins, d’une Station à la suivante, par n’importe quel chemin.
ECART_STATIONS = 8
ATTENDUS = {
    "depart": 1,
    "bleue": 36,
    "rouge": 14,
    "boutique": 6,
    "chaos": 11,
    "cadeau": 6,
    "serre": 1,
    "lunette": 1,
    "vol_blink": 1,
    "cueillette": 1,
    "citerne": 1,
}
# Une attraction par quartier, toujours à l’écart de la boucle : la quitter, c’est changer d’objectif.
ATTRACTIONS = {"serre": "potager", "lunette": "observatoire", "vol_blink": "port", "cueillette": "verger", "citerne": "clairiere"}
FOURCHES = {"P02", "P09", "P12", "P22", "P25", "P32", "P37", "B1b", "B2d", "B3d", "C0"}
# Marche maximale entre deux cases voisines (m) : au-delà, le relief cache une case à la caméra de suivi.
MARCHE_MAX = 0.7
PLACES_DEPART = 10
QUARTIERS = {"potager", "observatoire", "port", "verger"}  # ceux de la boucle, chacun avec son quai
CLAIRIERE = "clairiere"


def verifier():
    plateau = json.loads(FICHIER.read_text(encoding="utf-8"))
    erreurs = []
    cases = plateau.get("cases", [])
    ids = {case["id"] for case in cases}
    par_id = {case["id"]: case for case in cases}
    liens = plateau.get("liens", [])
    suivants = {ident: [] for ident in ids}
    for lien in liens:
        depart, arrivee = lien.get("de"), lien.get("vers")
        if depart not in ids or arrivee not in ids:
            erreurs.append(f"Lien inconnu : {depart} → {arrivee}.")
            continue
        suivants[depart].append(arrivee)

    if len(cases) != sum(ATTENDUS.values()):
        erreurs.append(f"Nombre de cases incorrect : {len(cases)} ({sum(ATTENDUS.values())} attendu, départ compris).")
    if any(not suivants[ident] for ident in ids):
        erreurs.append("Au moins une case n’a aucun suivant.")
    if ids:
        atteints = set()
        file = deque([cases[0]["id"]])
        while file:
            ident = file.popleft()
            if ident in atteints:
                continue
            atteints.add(ident)
            file.extend(suivants[ident])
        if atteints != ids:
            erreurs.append(f"Depuis le départ, {len(ids - atteints)} case(s) inaccessible(s).")

    # La place de départ : première case du plateau, une seule sortie, aucune entrée, une place par joueur.
    depart = plateau.get("depart", {})
    if not cases or cases[0]["id"] != depart.get("case") or cases[0]["type"] != "depart":
        erreurs.append("La place de départ doit être la première case, de type « depart ».")
    sorties = [lien for lien in liens if lien["de"] == depart.get("case")]
    if len(sorties) != 1 or not sorties[0].get("sensUnique") or any(lien["vers"] == depart.get("case") for lien in liens):
        erreurs.append("La place de départ doit avoir une seule sortie, à sens unique, et aucune entrée.")
    if len(depart.get("places", [])) != PLACES_DEPART:
        erreurs.append(f"Il faut {PLACES_DEPART} places de départ.")
    marche = max(((abs(par_id[lien["de"]]["z"] - par_id[lien["vers"]]["z"]), lien["de"], lien["vers"])
                  for lien in liens if "navette" not in lien and lien["de"] in ids and lien["vers"] in ids), default=(0, "", ""))
    if marche[0] > MARCHE_MAX + 1e-6:
        erreurs.append(f"Marche trop haute : {marche[0]:.2f} m entre {marche[1]} et {marche[2]}.")

    comptes = Counter(case["type"] for case in cases)
    if comptes != Counter(ATTENDUS):
        erreurs.append(f"Répartition des types incorrecte : {dict(comptes)}.")
    if any(case.get("quartier") not in QUARTIERS | {CLAIRIERE} for case in cases):
        erreurs.append("Chaque case doit appartenir à l’un des quatre quartiers ou à la Clairière.")
    for type_case, quartier in ATTRACTIONS.items():
        for case in cases:
            if case["type"] == type_case and (case["quartier"] != quartier or case["id"].startswith("P")):
                erreurs.append(f"« {type_case} » doit être dans « {quartier} », hors de la boucle : {case['id']}.")

    emplacements = plateau.get("emplacementsBlink", [])
    if sorted(emplacements) != sorted(case["id"] for case in cases if case["type"] == "bleue"):
        erreurs.append("Le Blink doit pouvoir se poser sur chaque case bleue, et nulle part ailleurs.")
    if any(case.get("emplacementBlink") != (case["id"] in emplacements) for case in cases):
        erreurs.append("Les indicateurs des cases et la liste des emplacements du Blink divergent.")
    repartition_blink = Counter(par_id[ident]["quartier"] for ident in emplacements if ident in ids)
    if set(repartition_blink) != QUARTIERS | {CLAIRIERE} or min(repartition_blink.values()) < 3:
        erreurs.append(f"Emplacements du Blink mal répartis : {dict(repartition_blink)}.")

    # Une Station sur l’anneau dans chaque quartier, deux de plus sur des branches, jamais deux proches : elle vend aussi à qui passe devant (retour de Rocma, 22/12/2026).
    stations = [case["id"] for case in cases if case["type"] == "boutique"]
    if sorted(par_id[ident]["quartier"] for ident in stations if ident.startswith("P")) != sorted(QUARTIERS):
        erreurs.append(f"Il faut une Station par quartier sur l’anneau : {stations}.")
    for ident in stations:
        ecart, front, vues = 0, {ident}, set()
        while front and not (ecart and front & set(stations)):
            vues |= front
            front = {s for c in front for s in suivants.get(c, [])} - (vues - {ident})
            ecart += 1
        if front and ecart < ECART_STATIONS:
            erreurs.append(f"Une autre Station à {ecart} cases seulement après {ident}.")

    # Jamais deux cases spéciales du même type à la suite, à pied.
    for lien in liens:
        paire = [par_id[ident]["type"] for ident in (lien["de"], lien["vers"]) if ident in ids]
        if "navette" not in lien and len(set(paire)) == 1 and paire[0] not in ("bleue", "depart"):
            erreurs.append(f"Deux cases « {paire[0]} » à la suite : {lien['de']} puis {lien['vers']}.")

    branches = plateau.get("embranchements", [])
    a_pied = {ident: [lien["vers"] for lien in liens if lien["de"] == ident and "navette" not in lien] for ident in ids}
    if set(branches) != FOURCHES or {ident for ident in ids if len(a_pied[ident]) > 1} != FOURCHES:
        erreurs.append(f"Les embranchements doivent être {sorted(FOURCHES)}, et rien d’autre : {sorted(branches)}.")
    # Le Grand Tournesol : deux sorties à C0, une par côté, et rien ailleurs.
    aiguillages = {(lien["de"], lien["vers"], lien["aiguillage"]) for lien in liens if "aiguillage" in lien}
    if aiguillages != {("C0", "CE1", "est"), ("C0", "CO1", "ouest")}:
        erreurs.append(f"Aiguillages incorrects : {sorted(aiguillages)}.")
    # Chaque choix porte un nom sur le téléphone, dans les deux sens de marche.
    noms = plateau.get("nomsRoutes", {})
    a_reculons = {ident: [lien["de"] for lien in liens if lien["vers"] == ident and not lien.get("sensUnique")] for ident in ids}
    for ident in ids:
        for sorties_ici in (suivants[ident], a_reculons[ident]):
            for vers in sorties_ici if len(sorties_ici) > 1 else []:
                if not noms.get(f"{ident}>{vers}", "").strip():
                    erreurs.append(f"Route sans nom : {ident} vers {vers}.")
    for cle in noms:
        depart_route, _, arrivee_route = cle.partition(">")
        if arrivee_route not in suivants.get(depart_route, []) + a_reculons.get(depart_route, []):
            erreurs.append(f"Nom de route sans lien : {cle}.")
    # Un vaisseau : un lien direct à sens unique, d’un quai à l’autre.
    vols = {lien["navette"]: lien for lien in liens if "navette" in lien}
    if set(vols) != {1, 2, 3} or len(vols) != sum("navette" in lien for lien in liens):
        erreurs.append(f"Navettes incorrectes : {sorted(vols)} au lieu de 1, 2 et 3.")
    quais = {quai["id"]: quai for quai in plateau.get("quais", [])}
    if set(quais) != QUARTIERS:
        erreurs.append("Il faut un quai par quartier.")
    for navette in plateau.get("navettes", []):
        vol = vols.get(navette["id"], {})
        if (vol.get("de"), vol.get("vers")) != (navette["de"], navette["vers"]) or not vol.get("sensUnique"):
            erreurs.append(f"La navette {navette['id']} ne correspond pas à son lien.")
        for role, cle, case_id in (("depart", "quaiDepart", navette["de"]), ("arrivee", "quaiArrivee", navette["vers"])):
            if quais.get(navette.get(cle), {}).get(role) != {"navette": navette["id"], "case": case_id}:
                erreurs.append(f"Le quai « {navette.get(cle)} » ne dessert pas la navette {navette['id']} ({role}).")

    minimum = math.inf
    paire_min = None
    for index, a in enumerate(cases):
        if not all(cle in a for cle in ("x", "y", "z")):
            erreurs.append(f"Position 3D incomplète pour {a['id']}.")
            continue
        for b in cases[index + 1:]:
            distance = math.dist((a["x"], a["y"], a["z"]), (b["x"], b["y"], b["z"]))
            if distance < minimum:
                minimum, paire_min = distance, (a["id"], b["id"])
    if minimum < 2.5:
        erreurs.append(f"Cases trop proches : {paire_min[0]} et {paire_min[1]} ({minimum:.2f} m).")

    if erreurs:
        print("ÉCHEC — vérification du Potager de Saturne :")
        for erreur in erreurs:
            print(f"- {erreur}")
        return 1
    print(f"OK — {len(cases) - 1} cases et la place de départ, {len(branches)} embranchements, 3 navettes, 5 attractions, "
          f"{len(emplacements)} emplacements du Blink.")
    print(f"Types : {dict(comptes)}.")
    print(f"Distance minimale : {minimum:.2f} m ({paire_min[0]}–{paire_min[1]}). "
          f"Marche la plus haute : {marche[0]:.2f} m ({marche[1]}–{marche[2]}).")
    return 0


if __name__ == "__main__":
    sys.exit(verifier())

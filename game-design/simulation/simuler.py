"""Simulation séquentielle de Blink Party, alignée sur le moteur (apps/server) le 21 décembre 2026 :
0 pièce au départ, premier Blink sur P11, objet gratuit du gagnant actif, durée d’une manche 8 + 25 × N + 200 s.
Usage : python3 -I simuler.py [parties=3000] [reglages.json]. Les résultats ne sont écrits dans resultats.json et
resultats.txt que pour le fichier de réglages par défaut ; un autre fichier ne fait qu’afficher.
Les joueurs sont contrôlés par des heuristiques simples ; les résultats indiquent des tendances, pas un équilibre humain garanti."""
import json, random, sys, math, statistics as st, pathlib
ICI = pathlib.Path(__file__).resolve().parent
PARTIES = int(sys.argv[1]) if len(sys.argv) > 1 else 2000
R = json.loads(pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else ICI/"reglages.json").read_text())
PL = json.loads((ICI.parents[1]/"packages"/"shared"/"src"/"plateaux"/"potager-saturne.json").read_text())
TYPE = {c["id"]: c["type"] for c in PL["cases"]}
IDS = [c["id"] for c in PL["cases"]]
NEXT, PREV = {i: [] for i in IDS}, {i: [] for i in IDS}
for l in PL["liens"]:
    navette = l.get("navette", l.get("navetteRetour"))
    NEXT[l["de"]].append((l["vers"], navette))
    PREV[l["vers"]].append((l["de"], navette))
SPOTS = PL["emplacementsBlink"]
NAVETTE_CASES = {navette["id"]: set(navette["cases"]) for navette in PL["navettes"]}
OBJ = {k: v for k, v in R["objets"].items() if v["actif"]}
PRIX_BL = R["prix_blink"]

def aretes(table, node, ouvertes):
    return [
        voisin for voisin, nav in table[node]
        if nav is None or nav in ouvertes or node in NAVETTE_CASES.get(nav, set())
    ]

def routes(depart, d, table, ouvertes):
    res = []
    def dfs(n, rest, chemin):
        if rest == 0: res.append(chemin); return
        for m in aretes(table, n, ouvertes): dfs(m, rest-1, chemin+[m])
    dfs(depart, d, []); return res

def dist(a, b, table=NEXT):
    if a == b: return 0
    vus, f, k = {a}, [a], 0
    while f:
        k += 1; g = []
        for n in f:
            for m in aretes(table, n, {1,2,3}):
                if m == b: return k
                if m not in vus: vus.add(m); g.append(m)
        f = g
    return 99

class J:
    def __init__(s, i):
        s.i=i; s.pos="P00"; s.pieces=R["pieces_depart"]; s.blinks=0; s.items=[]; s.bouclier=False
        s.ancre=False; s.demi=False; s.cle=False; s.competence=random.gauss(0,R["mini_jeu"]["ecart_competence"])
        s.avidite=random.uniform(0.3,1.0); s.depense_obj=0; s.depense_blink=0; s.utilises=0; s.victoires=0
        s.gagne_total=R["pieces_depart"]; s.immunite=0; s.deplacement_force=None

def classement(js):
    return sorted(js, key=lambda j: (-j.blinks, -j.pieces, j.i))

def queue(js):
    n = max(1, math.ceil(len(js)/4))
    return classement(js)[-n:]

def gain_rang(r, n):
    return R["gains_mini_jeu_par_rang"][str(n)][r-1]

def jouer(n, tours):
    js = [J(i) for i in range(n)]
    ordre = list(js)
    # Premier Blink : emplacement fixé par les réglages (P11, décision du 21 décembre 2026) ; à défaut, le plus proche du départ.
    blink = R["blink"].get("initial") or min(SPOTS, key=lambda spot: dist("P00", spot))
    premier_achat = {}
    pieges = []
    dernier_chef = None
    changements = 0
    blink_senvole = False
    chef_t3 = chef_tm1 = None
    rat = R["rattrapage"]
    for t in range(1, tours + 1):
        ouvertes = {((t - 1) % 3) + 1}
        plafond = {j.i: rat["plafond_pieces_par_tour"] for j in js}
        for j in ordre:
            classement_actuel = classement(js)
            lead = classement_actuel[0]
            queue_active = (
                rat["actif"]
                and lead.blinks - classement_actuel[-1].blinks >= rat["condition_ecart_blinks"]
            )
            q = {x.i for x in queue(js)} if queue_active else set()

            # Chaque joueur ne joue ses objets qu’au début de son propre tour.
            if j.items and random.random() <= 0.65:
                nom = random.choice(j.items)
                autres = [x for x in js if x is not j]

                def cible_ok(c):
                    if c.bouclier:
                        c.bouclier = False
                        return False
                    return True

                if nom == "bouclier":
                    j.bouclier = True
                elif nom == "main_baladeuse":
                    c = max(autres, key=lambda x: x.pieces)
                    if c.pieces >= 4 and cible_ok(c):
                        v = min(OBJ[nom]["vol"], c.pieces)
                        c.pieces -= v
                        j.pieces += v
                        j.gagne_total += v
                elif nom == "ancre":
                    c = min(autres, key=lambda x: dist(x.pos, blink))
                    if cible_ok(c):
                        c.ancre = True
                elif nom == "echangeur":
                    c = min(autres, key=lambda x: dist(x.pos, blink))
                    if dist(j.pos, blink) - dist(c.pos, blink) >= 6 and cible_ok(c):
                        j.pos, c.pos = c.pos, j.pos
                    else:
                        nom = None
                elif nom == "demi_tour":
                    if dist(j.pos, blink, PREV) + 5 <= dist(j.pos, blink):
                        j.demi = True
                    else:
                        nom = None
                elif nom == "cle_navette":
                    j.cle = True
                elif nom == "de_double":
                    j.deplacement_force = "double"
                elif nom == "de_choisi":
                    j.deplacement_force = "choisi"
                elif nom == "peau_de_banane":
                    c = random.choice(autres)
                    cur = c.pos
                    for _ in range(random.randint(3, 6)):
                        cur = random.choice(aretes(NEXT, cur, {1, 2, 3}))
                    pieges.append([cur, t + OBJ[nom]["duree_tours"], j.i])
                if nom is not None:
                    j.items.remove(nom)
                    j.utilises += 1

            de = random.randint(1, R["des"]["faces"])
            if j.deplacement_force == "double":
                de += random.randint(1, R["des"]["faces"])
            if j.ancre:
                de = max(1, math.ceil(de / 2))
            table = PREV if j.demi else NEXT
            navettes_ouvertes = {1, 2, 3} if j.cle else ouvertes
            candidats = [de] if j.deplacement_force != "choisi" else list(range(1, R["des"]["faces"] + 1))
            meilleur = None
            veut_blink = j.pieces >= PRIX_BL
            poids_chasse = 1.0 if veut_blink else 0.3
            for pas in candidats:
                for route in routes(j.pos, pas, table, navettes_ouvertes):
                    score = random.random() * 2
                    fin = route[-1]
                    if blink in route and veut_blink:
                        score += 100
                    else:
                        score -= poids_chasse * dist(fin, blink)
                    score += {
                        "bleue": 1.5, "rouge": -1.5, "chaos": 0,
                        "boutique": 1.0 if j.pieces >= 8 else 0,
                        "cadeau": 1.5, "vol_blink": 1 if j is not lead else -1,
                    }[TYPE[fin]]
                    if meilleur is None or score > meilleur[0]:
                        meilleur = (score, route)
            route = meilleur[1]

            # Un achat en passant déplace immédiatement le Blink avant le tour suivant.
            achete = False
            for case_id in route:
                if case_id == blink and not achete and j.pieces >= PRIX_BL:
                    ancien = blink
                    j.pieces -= PRIX_BL
                    j.blinks += 1
                    j.depense_blink += PRIX_BL
                    achete = True
                    premier_achat.setdefault(j.i, t)
                    candidats_blink = [s for s in SPOTS if s != ancien]
                    autres_joueurs = [x for x in js if x is not j]
                    if R["blink"]["reapparition"] == "aleatoire":
                        blink = random.choice(candidats_blink)
                    else:
                        classement_spots = sorted(
                            candidats_blink,
                            key=lambda sp: st.mean(dist(x.pos, sp) for x in autres_joueurs)
                            + random.random() * R["blink"]["bruit"],
                        )
                        blink = random.choice(classement_spots[:R["blink"]["parmi"]])
            j.pos = route[-1]
            j.ancre = j.demi = j.cle = False
            j.deplacement_force = None

            ty = TYPE[j.pos]
            for piege in pieges[:]:
                if piege[0] == j.pos and piege[2] != j.i:
                    perte = min(j.pieces, OBJ["peau_de_banane"]["perte"])
                    j.pieces -= perte
                    pieges.remove(piege)
            if ty == "bleue":
                j.pieces += R["cases"]["bleue"]
                j.gagne_total += R["cases"]["bleue"]
            elif ty == "rouge":
                j.pieces -= min(j.pieces, R["cases"]["rouge"])
            elif ty == "cadeau":
                if len(j.items) < R["inventaire_max"]:
                    j.items.append(random.choice(R["objets_gratuits"]))
                else:
                    j.pieces += R["cases"]["cadeau_pieces_si_plein"]
            elif ty == "vol_blink" and R["cases"]["vol_blink"]["actif"]:
                victime = classement(js)[0]
                if victime is not j and victime.blinks > j.blinks and victime.immunite <= 0:
                    victime.blinks -= 1
                    j.blinks += 1
                    victime.immunite = R["cases"]["vol_blink"]["immunite_tours"]
                else:
                    # Lot de consolation du moteur (cases.cadeau_pieces_si_plein) quand le vol n’a pas lieu.
                    j.pieces += R["cases"]["cadeau_pieces_si_plein"]
                    j.gagne_total += R["cases"]["cadeau_pieces_si_plein"]
            elif ty == "boutique":
                reserve = PRIX_BL if dist(j.pos, blink) <= 8 else 6
                achats = 0
                objets = random.sample(list(OBJ), min(R["boutique"]["objets_proposes"], len(OBJ)))
                for nom in objets:
                    if achats >= R["cases"]["boutique_achats_max"] or len(j.items) >= R["inventaire_max"]:
                        break
                    prix = OBJ[nom]["prix"]
                    if j.i in q:
                        prix = math.ceil(prix * (1 - rat["remise_boutique"]))
                    if j.pieces - prix >= reserve and random.random() < j.avidite:
                        j.pieces -= prix
                        j.items.append(nom)
                        j.depense_obj += prix
                        achats += 1
            elif ty == "chaos" and chaos(j, js, j.i in q) == "senvole":
                blink_senvole = True

        scores = {j.i: j.competence + random.gauss(0, 1) for j in js}
        rang = sorted(js, key=lambda j: -scores[j.i])
        classement_actuel = classement(js)
        q_fin = set()
        if rat["actif"] and classement_actuel[0].blinks - classement_actuel[-1].blinks >= rat["condition_ecart_blinks"]:
            q_fin = {j.i for j in queue(js)}
        for rang_joueur, j in enumerate(rang, 1):
            gain = gain_rang(rang_joueur, n)
            j.pieces += gain
            j.gagne_total += gain
            if j.i in q_fin:
                prime = min(rat["prime_mini_jeu"], plafond[j.i])
                j.pieces += prime
                j.gagne_total += prime
        gagnant = rang[0]
        gagnant.victoires += 1
        if R["mini_jeu"]["objet_gratuit_gagnant"] and len(gagnant.items) < R["inventaire_max"]:
            gagnant.items.append(random.choice(R["objets_gratuits"]))

        for j in js:
            j.immunite -= 1
        pieges[:] = [p for p in pieges if p[1] > t]
        if blink_senvole:
            blink = random.choice([s for s in SPOTS if s != blink])
            blink_senvole = False
        chef = classement(js)[0].i
        if dernier_chef is not None and chef != dernier_chef:
            changements += 1
        dernier_chef = chef
        if t == tours - 3:
            chef_t3 = chef
        if t == tours - 1:
            chef_tm1 = chef

    avant = classement(js)
    gagnant_avant = avant[0].i
    bl_avant = [j.blinks for j in js]
    rang_gen = {j.i: k for k, j in enumerate(avant)}
    categories = [lambda j: j.victoires, lambda j: j.utilises, lambda j: j.depense_obj + j.depense_blink]
    random.shuffle(categories)
    for cle in categories[:R["bonus_fin"]["categories_tirees"]]:
        maximum = max(cle(j) for j in js)
        tops = [j for j in js if cle(j) == maximum]
        gagnant_categorie = max(tops, key=lambda j: rang_gen[j.i])
        gagnant_categorie.blinks += R["bonus_fin"]["blinks_par_categorie"]
    fin = classement(js)
    return dict(
        blinks=bl_avant,
        blinks_fin=[j.blinks for j in js],
        ecart_avant=max(bl_avant) - min(bl_avant),
        ecart_fin=max(j.blinks for j in js) - min(j.blinks for j in js),
        changements=changements,
        retournement_bonus=fin[0].i != gagnant_avant,
        retournement_t3=fin[0].i != chef_t3,
        part_obj=sum(j.depense_obj for j in js) / sum(j.gagne_total for j in js),
        part_blink=sum(j.depense_blink for j in js) / sum(j.gagne_total for j in js),
        restant=sum(j.pieces for j in js) / n,
        premier_achat=[premier_achat.get(j.i) for j in js],
        zero_blink=sum(1 for b in bl_avant if b == 0) / n,
        fin_zero_pieces=sum(1 for j in js if j.pieces == 0) / n,
        gagne=sum(j.gagne_total for j in js) / n,
    )

def chaos(j, js, est_queue):
    evs = R["chaos"]; rat = R["rattrapage"]
    w = [e["poids"]*((rat["chaos_bon_x"] if e["bon"] else rat["chaos_mauvais_x"]) if est_queue else 1) for e in evs]
    e = random.choices(evs, w)[0]; i = e["id"]
    autres = [x for x in js if x is not j]
    if i in ("pluie","dette_effacee"): j.pieces += e["pieces"]; j.gagne_total += e["pieces"]
    elif i == "facture": j.pieces -= min(j.pieces, -e["pieces"])
    elif i == "tarte":
        if random.random() < 1/e["tartes"]: j.pieces -= min(j.pieces, e["perte"])
        else: j.pieces += e["gain"]; j.gagne_total += e["gain"]
    elif i == "echange_pieces":
        o = random.choice(autres); d = max(-e["plafond"], min(e["plafond"], o.pieces - j.pieces)); j.pieces += d; o.pieces -= d
    elif i == "tournee":
        k = min(e["max"], len(autres)); m = min(j.pieces, k*e["par_joueur"])
        j.pieces -= m
        for x in random.sample(autres, k)[:m]: x.pieces += 1
    elif i == "teleport": j.pos = random.choice(IDS)
    elif i == "recul":
        cur = j.pos
        for _ in range(e["cases"]):
            pr = [p for p, nav in PREV[cur] if nav is None]; cur = pr[0]
        j.pos = cur
    elif i == "pot_commun":
        tot = 0
        for x in autres:
            m = min(x.pieces, e["mise"]); x.pieces -= m; tot += m
        j.pieces += tot; j.gagne_total += tot
    elif i == "cadeau_mystere":
        if len(j.items) < R["inventaire_max"]: j.items.append(random.choice(R["objets_gratuits"]))
        else: j.pieces += 3
    elif i == "taxe_premier":
        p = classement(js)[0]
        if p is j: j.pieces += 2; j.gagne_total += 2
        else:
            m = min(p.pieces, e["montant"]); p.pieces -= m; j.pieces += m; j.gagne_total += m
    elif i == "aubaine_dernier":
        g = e["dernier"] if classement(js)[-1] is j else e["autre"]; j.pieces += g; j.gagne_total += g
    elif i == "blink_senvole": return "senvole"
    elif i == "echange_places":
        o = random.choice(autres); j.pos, o.pos = o.pos, j.pos
    return None

def tours_pour(duree_min, n):
    d = R["duree"]; tour = d["plateau_base_s"] + d["plateau_par_joueur_s"]*n + d["mini_jeu_nominal_s"]
    return max(4, int(math.floor((duree_min*60 - d["ouverture_et_fin_s"])/tour + 0.5))), tour

def mesurer(n, tours, duree_label, graine):
    random.seed(graine)
    parties = [jouer(n, tours) for _ in range(PARTIES)]
    moyenne = lambda cle: st.mean(partie[cle] for partie in parties)
    blinks = [nombre for partie in parties for nombre in partie["blinks"]]
    premiers = [t for partie in parties for t in partie["premier_achat"] if t is not None]
    total = sum(len(partie["premier_achat"]) for partie in parties)
    d = R["duree"]
    return {
        "tours": tours,
        "duree_tour_s": round(d["plateau_base_s"] + d["plateau_par_joueur_s"] * n + d["mini_jeu_nominal_s"]),
        "plateau_s": round(d["plateau_base_s"] + d["plateau_par_joueur_s"] * n),
        "prix_blink": PRIX_BL,
        "blinks_moy": round(st.mean(blinks), 2),
        "blinks_par_tour": round(st.mean(blinks) / tours, 3),
        "blinks_ecart_type": round(st.pstdev(blinks), 2),
        "premier_achat_tour_moy": round(st.mean(premiers), 1) if premiers else None,
        "joueurs_sans_achat": round(1 - len(premiers) / total, 3),
        "joueurs_a_zero_blink": round(moyenne("zero_blink"), 3),
        "changements_leader": round(moyenne("changements"), 2),
        "ecart_avant": round(moyenne("ecart_avant"), 2),
        "ecart_fin": round(moyenne("ecart_fin"), 2),
        "retournement_bonus": round(moyenne("retournement_bonus"), 3),
        "retournement_t3": round(moyenne("retournement_t3"), 3),
        "part_objets": round(moyenne("part_obj"), 3),
        "part_blinks": round(moyenne("part_blink"), 3),
        "pieces_restantes": round(moyenne("restant"), 1),
        "pieces_gagnees_par_joueur": round(moyenne("gagne"), 1),
    }

ENTETE = ("Durée | Joueurs | Tours | Prix | Blinks/joueur | Blinks/tour | 1er achat (tour) | Joueurs à 0 Blink | "
          "Changements de leader | Objets dépensés | Écart avant/après bonus | Retour. bonus | Pièces restantes")

def ligne(libelle, n, r):
    achat = f"{r['premier_achat_tour_moy']:.1f}" if r["premier_achat_tour_moy"] is not None else "-"
    return (
        f"{libelle} | {n} | {r['tours']} | {PRIX_BL} | {r['blinks_moy']:.2f} | {r['blinks_par_tour']:.3f} | {achat} | "
        f"{r['joueurs_a_zero_blink']:.0%} | {r['changements_leader']:.2f} | {r['part_objets']:.1%} | "
        f"{r['ecart_avant']:.2f} / {r['ecart_fin']:.2f} | {r['retournement_bonus']:.0%} | {r['pieces_restantes']:.1f}"
    )

if __name__ == "__main__":
    par_defaut = len(sys.argv) <= 2
    resultats = {}
    lignes = [
        f"Simulation séquentielle du Potager de Saturne — {PARTIES:,} parties par configuration".replace(",", " "),
        f"Date : 21 décembre 2026. Réglages : {'simulation/reglages.json' if par_defaut else sys.argv[2]}.",
        f"Configuration : {R['pieces_depart']} pièce au départ, Blink à {PRIX_BL}, premier Blink sur "
        f"{R['blink'].get('initial') or 'l’emplacement le plus proche du départ'}, case bleue +{R['cases']['bleue']}, "
        f"rouge −{R['cases']['rouge']}, gains de mini-jeu {R['mini_jeu']['gain_rang_1']} à {R['mini_jeu']['gain_dernier_rang']}, "
        f"objet gratuit du gagnant {'actif' if R['mini_jeu']['objet_gratuit_gagnant'] else 'coupé'}, "
        f"{R['boutique']['objets_proposes']} objets à la Station, {R['bonus_fin']['categories_tirees']} catégories de bonus, "
        f"manche = {R['duree']['plateau_base_s']} + {R['duree']['plateau_par_joueur_s']:g} × N + {R['duree']['mini_jeu_nominal_s']} s.",
        "",
        ENTETE,
        "--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---:",
    ]
    for t in lignes: print(t)
    for duree in (30, 60, 90):
        for n in (3, 4, 6, 8):
            tours, _ = tours_pour(duree, n)
            r = mesurer(n, tours, duree, 20261218 + duree * 100 + n)
            resultats[f"{duree}min_{n}j"] = r
            l = ligne(f"{duree} min", n, r); print(l); lignes.append(l)
    lignes += ["", "Nombre de tours par défaut du moteur (" + str(R["tours_par_defaut"]) + ")", "", ENTETE,
               "--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---:"]
    par_tours = {}
    for n in (3, 4, 6, 8):
        r = mesurer(n, R["tours_par_defaut"], "defaut", 20261221 + n)
        par_tours[f"{R['tours_par_defaut']}tours_{n}j"] = r
        l = ligne(f"{R['tours_par_defaut']} tours", n, r); print(l); lignes.append(l)
    resultat_complet = {
        "date": "2026-12-21",
        "parties_par_configuration": PARTIES,
        "duree_tour_formule": f"{R['duree']['plateau_base_s']} + N × {R['duree']['plateau_par_joueur_s']:g} + {R['duree']['mini_jeu_nominal_s']} secondes",
        "temps_hors_tours_s": R["duree"]["ouverture_et_fin_s"],
        "prix_blink_unique": R["prix_blink"],
        "premier_blink": R["blink"].get("initial"),
        "pieces_depart": R["pieces_depart"],
        "blinks_par_tour_moyen": round(st.mean(x["blinks_par_tour"] for x in resultats.values()), 3),
        "part_objets_moyenne_configurations": round(st.mean(x["part_objets"] for x in resultats.values()), 3),
        "durees_reelles": resultats,
        "tours_par_defaut": par_tours,
    }
    lignes += ["", f"Moyenne des 12 configurations de durée | Blinks/tour : {resultat_complet['blinks_par_tour_moyen']:.3f} | "
               f"Dépenses objets : {resultat_complet['part_objets_moyenne_configurations']:.1%}"]
    print(lignes[-1])
    if par_defaut:
        (ICI / "resultats.json").write_text(json.dumps(resultat_complet, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        (ICI / "resultats.txt").write_text("\n".join(lignes) + "\n", encoding="utf-8")

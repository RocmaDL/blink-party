"""Simulation d’équilibrage de Blink Party. Usage : python3 simuler.py [parties] [reglages.json] [court]  (« court » saute les durées réelles et n’écrit pas resultats.json)
Joueurs simulés : heuristiques simples (pas de vrais humains). Sert à repérer les dérives, pas à fixer un équilibre fin."""
import json, random, sys, math, statistics as st, pathlib
ICI = pathlib.Path(__file__).resolve().parent
PARTIES = int(sys.argv[1]) if len(sys.argv) > 1 else 2000
R = json.loads(pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else ICI/"reglages.json").read_text())
PL = json.loads((ICI.parent/"plateaux"/"anneau-navettes.json").read_text())
TYPE = {c["id"]: c["type"] for c in PL["cases"]}
IDS = [c["id"] for c in PL["cases"]]
NEXT, PREV = {i: [] for i in IDS}, {i: [] for i in IDS}
for l in PL["liens"]:
    NEXT[l["de"]].append((l["vers"], l.get("navette")))
    PREV[l["vers"]].append((l["de"], l.get("navette_retour")))
SPOTS = PL["emplacements_blink"]
OBJ = {k: v for k, v in R["objets"].items() if v["actif"]}
PRIX_BL = R["prix_blink"]

def aretes(table, node, ouvertes):
    return [n for n, nav in table[node] if nav is None or nav in ouvertes]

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
        s.i=i; s.pos="A0"; s.pieces=R["pieces_depart"]; s.blinks=0; s.items=[]; s.bouclier=False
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
    blink = random.choice(SPOTS); pieges = []
    chefs = []; dernier_chef = None; changements = 0
    stat = {"achat_obj":0,"achat_blink":0,"gagne":0}
    gelee = {}
    for t in range(1, tours+1):
        ouvertes = {((t-1) % 3)+1}
        ordre = classement(js)[::-1]  # priorité : dernier d’abord
        rat = R["rattrapage"]; actif = rat["actif"]
        lead = classement(js)[0]
        q = {j.i for j in queue(js)} if actif and (lead.blinks - classement(js)[-1].blinks >= rat["condition_ecart_blinks"]) else set()
        vol_aff = {}
        # 1. phase objets
        for j in ordre:
            if not j.items: continue
            if random.random() > 0.65: continue
            nom = random.choice(j.items)
            autres = [x for x in js if x is not j]
            def cible_ok(c):
                if c.bouclier: c.bouclier = False; return False
                return True
            if nom == "bouclier": j.bouclier = True
            elif nom == "main_baladeuse":
                c = max(autres, key=lambda x: x.pieces)
                if c.pieces >= 4 and cible_ok(c):
                    v = min(OBJ[nom]["vol"], c.pieces); c.pieces -= v; j.pieces += v; j.gagne_total += v
            elif nom == "ancre":
                c = min(autres, key=lambda x: dist(x.pos, blink))
                if cible_ok(c): c.ancre = True
            elif nom == "echangeur":
                c = min(autres, key=lambda x: dist(x.pos, blink))
                if dist(j.pos, blink) - dist(c.pos, blink) >= 6 and cible_ok(c): j.pos, c.pos = c.pos, j.pos
                else: continue
            elif nom == "demi_tour":
                if dist(j.pos, blink, PREV) + 5 <= dist(j.pos, blink): j.demi = True
                else: continue
            elif nom == "cle_navette": j.cle = True
            elif nom == "de_double": j.deplacement_force = "double"
            elif nom == "de_choisi": j.deplacement_force = "choisi"
            elif nom == "peau_de_banane":
                c = random.choice(autres); k = random.randint(3,6); cur = c.pos
                for _ in range(k):
                    nx = aretes(NEXT, cur, {1,2,3}); cur = random.choice(nx)
                pieges.append([cur, t+OBJ[nom]["duree_tours"], j.i])
            j.items.remove(nom); j.utilises += 1
        # 2-3. dé, route, déplacement
        achete_ce_tour = []
        for j in js:
            d = random.randint(1, R["des"]["faces"])
            if j.deplacement_force == "double": d += random.randint(1, R["des"]["faces"])
            if j.ancre: d = max(1, math.ceil(d/2))
            table = PREV if j.demi else NEXT
            ouv = {1,2,3} if j.cle else ouvertes
            cands = [d] if j.deplacement_force != "choisi" else list(range(1, R["des"]["faces"]+1))
            meilleur = None
            veut_blink = j.pieces >= PRIX_BL and j.immunite >= 0
            poids_chasse = 1.0 if j.pieces >= 12 else 0.3
            for dd in cands:
                for rt in routes(j.pos, dd, table, ouv):
                    s = random.random()*2
                    fin = rt[-1]; ty = TYPE[fin]
                    if blink in rt and veut_blink: s += 100
                    else: s -= poids_chasse*dist(fin, blink)
                    s += {"bleue":1.5,"rouge":-1.5,"chaos":0,"boutique":(1.0 if j.pieces>=8 else 0),"cadeau":1.5,"vol_blink":(1 if j is not lead else -1)}[ty]
                    if meilleur is None or s > meilleur[0]: meilleur = (s, rt, dd)
            s, rt, dd = meilleur
            # achat du Blink : au départ sur la case, ou en passant/arrivant ; pièces au début du déplacement
            if (j.pos == blink or blink in rt) and j.pieces >= PRIX_BL:
                j.pieces -= PRIX_BL; j.blinks += 1; j.depense_blink += PRIX_BL; achete_ce_tour.append(j); stat["achat_blink"] += 1
            j.pos = rt[-1]
            j.ancre = j.demi = j.cle = False; j.deplacement_force = None
        # 4. résolution des cases (priorité : derniers d’abord)
        plafond = {j.i: rat["plafond_pieces_par_tour"] for j in js}
        for j in ordre:
            ty = TYPE[j.pos]
            for p in pieges[:]:
                if p[0] == j.pos and p[2] != j.i:
                    perte = min(j.pieces, OBJ["peau_de_banane"]["perte"]); j.pieces -= perte; pieges.remove(p)
            if ty == "bleue":
                j.pieces += R["cases"]["bleue"]; j.gagne_total += R["cases"]["bleue"]
            elif ty == "rouge":
                j.pieces -= min(j.pieces, R["cases"]["rouge"])
            elif ty == "cadeau":
                if len(j.items) < R["inventaire_max"]: j.items.append(random.choice(R["objets_gratuits"]))
                else: j.pieces += R["cases"]["cadeau_pieces_si_plein"]
            elif ty == "vol_blink" and R["cases"]["vol_blink"]["actif"]:
                v = classement(js)[0]
                if v is not j and v.blinks > j.blinks and v.blinks > 0 and v.immunite <= 0:
                    v.blinks -= 1; j.blinks += 1; v.immunite = R["cases"]["vol_blink"]["immunite_tours"]
            elif ty == "boutique":
                reserve = PRIX_BL if dist(j.pos, blink) <= 8 else 6
                achats = 0
                for nom in random.sample(list(OBJ), min(R["boutique"]["objets_proposes"], len(OBJ))):
                    if achats >= R["cases"]["boutique_achats_max"] or len(j.items) >= R["inventaire_max"]: break
                    prix = OBJ[nom]["prix"]
                    if j.i in q: prix = math.ceil(prix*(1-rat["remise_boutique"]))
                    if j.pieces - prix >= reserve and random.random() < j.avidite:
                        j.pieces -= prix; j.items.append(nom); j.depense_obj += prix; stat["achat_obj"] += prix; achats += 1
            elif ty == "chaos":
                ev = chaos(j, js, j.i in q); 
                if ev == "senvole": achete_ce_tour.append(None)
                if ev == "tp": pass
        # 5. mini-jeu
        scores = {j.i: j.competence + random.gauss(0, 1) for j in js}
        rang = sorted(js, key=lambda j: -scores[j.i])
        for r, j in enumerate(rang, 1):
            g = gain_rang(r, n); j.pieces += g; j.gagne_total += g
            if j.i in q: 
                prime = min(rat["prime_mini_jeu"], plafond[j.i]); j.pieces += prime; j.gagne_total += prime
        gagnant = rang[0]; gagnant.victoires += 1
        if R["mini_jeu"]["objet_gratuit_gagnant"] and len(gagnant.items) < R["inventaire_max"]:
            gagnant.items.append(random.choice(R["objets_gratuits"]))
        # 6. fin de tour
        for j in js: j.immunite -= 1
        pieges[:] = [p for p in pieges if p[1] > t]
        if achete_ce_tour:
            autres_sp = [s for s in SPOTS if s != blink]
            mode = R["blink"]["reapparition"]
            if mode == "aleatoire": blink = random.choice(autres_sp)
            else:
                acheteurs = [x for x in achete_ce_tour if x is not None]
                rest = [x for x in js if x not in acheteurs] or js
                sc = sorted(autres_sp, key=lambda sp: st.mean(dist(x.pos, sp) for x in rest) + random.random()*R["blink"]["bruit"])
                blink = random.choice(sc[:R["blink"]["parmi"]])
        c = classement(js)[0].i
        if dernier_chef is not None and c != dernier_chef: changements += 1
        dernier_chef = c
        if t == tours - 3: chef_t3 = c
        if t == tours - 1: chef_tm1 = c
    avant = classement(js)
    gagnant_avant = avant[0].i
    bl_avant = [j.blinks for j in js]
    # bonus : 3 catégories, +1 Blink chacune, ex æquo départagés par le moins bien classé
    rang_gen = {j.i: k for k, j in enumerate(avant)}
    cats = [lambda j: j.victoires, lambda j: j.utilises, lambda j: j.depense_obj+j.depense_blink]
    random.shuffle(cats)
    for key in cats[:R["bonus_fin"]["categories_tirees"]]:
        m = max(key(j) for j in js)
        tops = [j for j in js if key(j) == m]
        w = max(tops, key=lambda j: rang_gen[j.i]); w.blinks += R["bonus_fin"]["blinks_par_categorie"]
    fin = classement(js)
    return dict(blinks=bl_avant, blinks_fin=[j.blinks for j in js], ecart_avant=max(bl_avant)-min(bl_avant),
        ecart_fin=max(j.blinks for j in js)-min(j.blinks for j in js), changements=changements,
        retournement_bonus=fin[0].i != gagnant_avant, retournement_t3=fin[0].i != chef_t3,
        part_obj=sum(j.depense_obj for j in js)/sum(j.gagne_total for j in js),
        part_blink=sum(j.depense_blink for j in js)/sum(j.gagne_total for j in js),
        restant=sum(j.pieces for j in js)/n, gagne=sum(j.gagne_total for j in js)/n,
        dernier_gagne_bonus=fin[0].i == avant[-1].i)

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

def prix_pour(tours):
    return next(x["prix"] for x in R["prix_blink_par_tours"] if tours <= x["tours_max"])

if __name__ == "__main__":
    tours = R["tours_par_defaut"]; res = {}
    print(f"{PARTIES} parties par configuration, {tours} tours")
    print("N | Blinks/joueur (avant bonus) | écart 1er-dernier avant/après bonus | changements de leader | retournement par bonus | retournement vs T-3 | % pièces en objets | % en Blinks | pièces restantes/joueur")
    for n in (3,4,6,8):
        random.seed(2026+n); rs = [jouer(n, tours) for _ in range(PARTIES)]
        m = lambda k: st.mean(r[k] for r in rs)
        tous = [b for r in rs for b in r["blinks"]]
        res[n] = {"blinks_moy": round(st.mean(tous),2), "blinks_ecart_type": round(st.pstdev(tous),2),
            "ecart_avant": round(m("ecart_avant"),2), "ecart_fin": round(m("ecart_fin"),2),
            "changements_leader": round(m("changements"),2), "retournement_bonus": round(m("retournement_bonus"),3),
            "retournement_t3": round(m("retournement_t3"),3), "part_objets": round(m("part_obj"),3),
            "part_blinks": round(m("part_blink"),3), "pieces_restantes": round(m("restant"),1),
            "pieces_gagnees_par_joueur": round(m("gagne"),1)}
        x = res[n]
        print(f"{n} | {x['blinks_moy']} (σ {x['blinks_ecart_type']}) | {x['ecart_avant']} / {x['ecart_fin']} | {x['changements_leader']} | {x['retournement_bonus']:.0%} | {x['retournement_t3']:.0%} | {x['part_objets']:.0%} | {x['part_blinks']:.0%} | {x['pieces_restantes']}")
    if len(sys.argv) > 3 and sys.argv[3] == "court": sys.exit(0)
    print("\nDurées réelles (tours et prix du Blink déduits des règles) : durée, N, tours, prix, Blinks/joueur avant bonus, écart avant/après bonus, retournement bonus, % objets, tour moyen en s")
    reel = {}
    for duree in (30, 60, 90):
        for n in (3,4,6,8):
            tr, tour = tours_pour(duree, n); PRIX_BL = prix_pour(tr)
            random.seed(7000+duree+n); rs = [jouer(n, tr) for _ in range(max(500, PARTIES//3))]
            m = lambda k: st.mean(r[k] for r in rs)
            tous = [b for r in rs for b in r["blinks"]]
            reel[f"{duree}min_{n}j"] = {"tours": tr, "prix_blink": PRIX_BL, "tour_s": round(tour), "blinks_moy": round(st.mean(tous),2),
                "ecart_avant": round(m("ecart_avant"),2), "ecart_fin": round(m("ecart_fin"),2), "retournement_bonus": round(m("retournement_bonus"),3), "part_objets": round(m("part_obj"),3)}
            x = reel[f"{duree}min_{n}j"]
            print(f"{duree} min | {n} | {tr} | {PRIX_BL} | {x['blinks_moy']} | {x['ecart_avant']} / {x['ecart_fin']} | {x['retournement_bonus']:.0%} | {x['part_objets']:.0%} | {x['tour_s']}")
    PRIX_BL = R["prix_blink"]; res["durees_reelles"] = reel
    (ICI/"resultats.json").write_text(json.dumps(res, indent=1, ensure_ascii=False), encoding="utf-8")

"""REMPLACÉ le 22 décembre 2026 par apps/server/outils/equilibre.ts, qui fait jouer de vraies parties au moteur.
Gardé pour ses mesures passées (02-economie.md) : il ignore la Clairière, le Tournesol, les attractions, les duels et le
Crépuscule. Ne plus s’en servir pour régler le jeu.
Seul le prix du Blink a suivi les règles du 28 décembre 2026 (`prix_blink_paliers`). Le plateau qui se transforme, l’achat
au choix et les nouveaux événements Chaos n’y sont pas : une case ou un événement Chaos inconnus ici restent sans effet.

Simulation séquentielle de Blink Party, alignée sur le moteur (apps/server) le 22 décembre 2026 :
0 pièce au départ, premier Blink sur P11, objet gratuit du gagnant actif, 12 catégories de Blinks filants, durée d’une
manche 8 + 25 × N + 200 s, événements du plateau (`evenements` de reglages.json).
Règles du 22 décembre : Blink acheté d’office au passage, jamais posé sur un joueur ni à moins de 5 cases devant lui ;
Station ouverte aussi en passant, une fois par tour.
Les tirages sont semés par partie, tour et joueur : deux parties de même graine, avec et sans événements, ont les mêmes
dés, les mêmes choix au hasard et les mêmes résultats de mini-jeu. Elles se comparent donc une à une.
Usage : python3 -I simuler.py [parties=3000] [reglages.json]. Les résultats ne sont écrits dans resultats.json et
resultats.txt que pour le fichier de réglages par défaut ; un autre fichier ne fait qu’afficher.
Les joueurs sont contrôlés par des heuristiques simples ; les résultats indiquent des tendances, pas un équilibre humain garanti."""
import datetime, functools, json, random, sys, math, statistics as st, pathlib
ICI = pathlib.Path(__file__).resolve().parent
PARTIES = int(sys.argv[1]) if len(sys.argv) > 1 else 2000
R = json.loads(pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else ICI/"reglages.json").read_text())
PL = json.loads((ICI.parents[1]/"packages"/"shared"/"src"/"plateaux"/"potager-saturne.json").read_text())
TYPE = {c["id"]: c["type"] for c in PL["cases"]}
QUARTIER = {c["id"]: c.get("quartier") for c in PL["cases"]}
QUARTIERS = list(dict.fromkeys(q for q in QUARTIER.values() if q))
IDS = [c["id"] for c in PL["cases"]]
NEXT, PREV = {i: [] for i in IDS}, {i: [] for i in IDS}
for l in PL["liens"]:
    NEXT[l["de"]].append((l["vers"], l.get("navette")))
    if not l.get("sensUnique"):    # place de départ et vaisseaux : jamais à reculons
        PREV[l["vers"]].append((l["de"], None))
SPOTS = PL["emplacementsBlink"]
DEPART = PL["depart"]["case"]
# Un vaisseau est un lien direct : un seul pas, d’un quai à l’autre.
VOLS = {(l["de"], l["vers"]) for l in PL["liens"] if "navette" in l}
# Attirance vers le Blink d’un joueur qui n’a pas encore de quoi l’acheter (1 = il fonce dessus comme s’il pouvait payer).
POIDS_CHASSE_SANS_PIECES = 0.3
OBJ = {k: v for k, v in R["objets"].items() if v["actif"]}

def prix_plein(j, possedes):
    """Prix du prochain Blink hors promotion (moteur : `prixPleinBlink`). Il monte par paliers avec les Blinks déjà achetés,
    par toute la table ou par ce joueur seul (`prix_blink_portee`) : 20, 30, puis 40.
    Un fichier de réglages d’avant le 28 décembre 2026 n’a pas de paliers : le prix de base y augmente de
    `prix_blink_hausse` fois ce prix par Blink déjà possédé. Hausse à 1 et base à 30 : 30, 60, 90, 120."""
    if PALIERS:
        achats = ACHATS if R.get("prix_blink_portee") == "table" else j.blinks_achetes
        return PALIERS[min(achats, len(PALIERS) - 1)]
    return math.floor(PRIX_BASE * (1 + R.get("prix_blink_hausse", 0) * possedes) + 0.5)

def prix_blink(j):
    """Prix du prochain Blink pour ce joueur, promotion comprise (moteur : `prixBlinkJoueur`)."""
    return max(1, prix_plein(j, j.blinks) - REMISE)

def prix_base_pour(tours):
    """Anciens réglages seulement : prix de base selon le nombre de tours de la partie."""
    return next((l["prix"] for l in R.get("prix_blink_par_tours", []) if tours <= l["tours_max"]), R.get("prix_blink"))

PALIERS = R.get("prix_blink_paliers")
ACHATS = 0    # Blinks achetés par toute la table depuis le début de la partie
PRIX_BASE = R.get("prix_blink")
REMISE = 0    # événement « Blink en promotion » : remise en cours

def filants_pour(n):
    """Nombre de Blinks filants tirés : une valeur par effectif, ou la même pour tous dans les anciens réglages."""
    tirees = R["bonus_fin"]["categories_tirees"]
    return tirees[str(n)] if isinstance(tirees, dict) else tirees

def libelle_prix(tours=None):
    if PALIERS:
        return ", puis ".join(map(str, PALIERS)) + (" pour toute la table" if R.get("prix_blink_portee") == "table" else " pour chacun")
    hausse = R.get("prix_blink_hausse", 0)
    if tours is not None:
        base = prix_base_pour(tours)
        return f"{base}" + (f" (+ {round(base * hausse)} par Blink possédé)" if hausse else "")
    lignes = R.get("prix_blink_par_tours", [])
    prix = ", ".join(f"{l['prix']} jusqu’à {l['tours_max']} tours" for l in lignes) or f"{R.get('prix_blink')}"
    return prix + (f" (plus {hausse:g} fois ce prix par Blink possédé)" if hausse else "")

def aretes(table, node, ouvertes):
    if node == DEPART:
        table = NEXT    # la place de départ n’a pas d’arrière : un Demi-tour y sort quand même par l’avant
    return [voisin for voisin, nav in table[node] if nav is None or nav in ouvertes]

def navettes_du_tour(t):
    """Navettes ouvertes au tour t (moteur : `navettesOuvertesAuTour`). Avec 2 : {1, 2}, puis {2, 3}, puis {3, 1}."""
    return {(t - 1 + k) % 3 + 1 for k in range(R["navettes_ouvertes"])}

def routes(depart, d, table, ouvertes):
    res = []
    def dfs(n, rest, chemin):
        if rest == 0: res.append(chemin); return
        for m in aretes(table, n, ouvertes): dfs(m, rest-1, chemin+[m])
    dfs(depart, d, []); return res

def dist(a, b, table=NEXT):
    return _dist(a, b, table is PREV)

@functools.lru_cache(maxsize=None)
def _dist(a, b, arriere):
    table = PREV if arriere else NEXT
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
        s.i=i; s.pos=DEPART; s.pieces=R["pieces_depart"]; s.blinks=0; s.items=[]; s.bouclier=False
        s.ancre=False; s.demi=False; s.cle=False; s.competence=random.gauss(0,R["mini_jeu"]["ecart_competence"])
        s.avidite=random.uniform(0.3,1.0); s.depense_obj=0; s.depense_blink=0; s.utilises=0; s.victoires=0
        s.gagne_total=R["pieces_depart"]; s.immunite=0; s.deplacement_force=None
        # Statistiques des Blinks filants (mêmes compteurs que le moteur, `JoueurEtat.stats`).
        s.blinks_achetes=0; s.objets_achetes=0; s.contre_autre=0; s.pieces_prises=0; s.rangs=[]
        s.rouges=0; s.chaos=0; s.navettes=0; s.tours_joues=0

# Les 12 catégories de Blinks filants (apps/server/src/bonus) : (valeur, minimum d’activité). Plus la valeur est haute, mieux c’est.
CATEGORIES = {
    "roi_mini_jeux": (lambda j: j.victoires, lambda j: j.victoires >= 2),
    "regulier": (lambda j: -st.mean(j.rangs) if j.rangs else -99, lambda j: len(j.rangs) >= 3),
    "gros_depensier": (lambda j: j.depense_obj + j.depense_blink, lambda j: j.depense_obj + j.depense_blink >= 20),
    "tirelire": (lambda j: j.pieces, lambda j: j.pieces >= 10),
    "gachette": (lambda j: j.utilises, lambda j: j.utilises >= 3),
    "cible_fidele": (lambda j: j.contre_autre, lambda j: j.contre_autre >= 2),
    "collectionneur": (lambda j: j.objets_achetes, lambda j: j.objets_achetes >= 2),
    "voyageur": (lambda j: j.navettes, lambda j: j.navettes >= 2),
    "casse_cou": (lambda j: j.chaos, lambda j: j.chaos >= 2),
    "pickpocket": (lambda j: j.pieces_prises, lambda j: j.pieces_prises >= 6),
    "chasseur_blink": (lambda j: j.blinks_achetes, lambda j: j.blinks_achetes >= 2),
    "sans_faute": (lambda j: -j.rouges, lambda j: j.tours_joues >= 6),
}

def classement(js):
    return sorted(js, key=lambda j: (-j.blinks, -j.pieces, j.i))

def queue(js):
    n = max(1, math.ceil(len(js)/4))
    return classement(js)[-n:]

def gain_rang(r, n):
    return R["gains_mini_jeu_par_rang"][str(n)][r-1]

def places_blink(ancien, tous, garder=lambda c: True):
    """Où le Blink peut se poser : ni sur un joueur, ni à moins de `distance_min` cases devant lui (moteur : `placesBlink`)."""
    libre = lambda c: c != ancien and garder(c) and all(dist(x.pos, c) >= R["blink"]["distance_min"] for x in tous)
    return [s for s in SPOTS if libre(s)]

def placer_blink(ancien, joueurs, tous):
    """Nouvel emplacement : le plus proche, en moyenne, des joueurs donnés (moteur : `replacerBlink`)."""
    candidats = places_blink(ancien, tous)
    if not candidats:
        # Moteur, `placesLesPlusLoin` : toutes les places à l’écart le plus grand, départagées ensuite par la moyenne.
        ecart = {c: min(dist(x.pos, c) for x in tous) for c in SPOTS if c != ancien}
        candidats = [c for c in ecart if ecart[c] == max(ecart.values())]
    if R["blink"]["reapparition"] == "aleatoire":
        return random.choice(candidats)
    random.shuffle(candidats)
    candidats.sort(key=lambda sp: sum(dist(x.pos, sp) for x in joueurs) / len(joueurs) + random.random() * R["blink"]["bruit"])
    return random.choice(candidats[:R["blink"]["parmi"]])

# ---------- Station ----------

STOCK = 2    # exemplaires de chaque objet par manche, toutes Stations confondues (moteur : `tirerOffre`)

def prix_objet(nom, permis):
    """Prix après remise de rattrapage. `permis` : ce qu’il reste au joueur du plafond de la manche, 0 s’il n’a pas droit
    à la remise (moteur : `prixPourJoueur`)."""
    prix = OBJ[nom]["prix"]
    return prix - min(prix - max(1, math.ceil(prix * (1 - R["rattrapage"]["remise_boutique"]))), permis)

def peut_acheter(j, stock, permis):
    """La fenêtre d’achat ne s’ouvre que si un objet est à la portée du joueur (moteur : `peutAcheterStation`)."""
    return len(j.items) < R["inventaire_max"] and any(stock[nom] > 0 and j.pieces >= prix_objet(nom, permis) for nom in OBJ)

def acheter_station(j, reserve, stock, permis):
    """Achats du joueur dans l’offre de la manche. Renvoie la remise consommée sur le plafond de rattrapage."""
    achats = remise = 0
    for nom in random.sample(list(OBJ), min(R["boutique"]["objets_proposes"], len(OBJ))):
        if achats >= R["cases"]["boutique_achats_max"] or len(j.items) >= R["inventaire_max"]:
            break
        if stock[nom] <= 0:
            continue
        prix = prix_objet(nom, permis - remise)
        if j.pieces - prix >= reserve and random.random() < j.avidite:
            remise += OBJ[nom]["prix"] - prix
            stock[nom] -= 1
            j.pieces -= prix
            j.items.append(nom)
            j.depense_obj += prix
            j.objets_achetes += 1
            achats += 1
    return remise

# ---------- Événements du plateau (apps/server/src/evenements) ----------

EV = R.get("evenements", {"actif": False, "liste": {}})
# Aucun Blink donné, aucune loterie sur le vainqueur : voir docs/superpowers/specs/2026-12-22-evenements-aleatoires.md.
AIDE_BLINK = {"blink_brade", "vote_blink"}
# Part des joueurs qui tentent de tout prendre (« La citrouille géante »), comme les bots du serveur.
PART_GOURMANDS = 0.3

def tour_evenement(t, tours):
    if not EV["actif"] or t < EV["premier_tour"] or (t >= tours and not EV["dernier_tour"]):
        return False
    return (t - EV["premier_tour"]) % max(1, EV["tous_les"]) == 0

def places_vote(js, blink):
    """Places permises dans chacun des autres quartiers, sans les quartiers où il n’y en a aucune."""
    listes = [places_blink(blink, js, lambda c: QUARTIER[c] == q) for q in QUARTIERS if q != QUARTIER[blink]]
    return [c for c in listes if c]

@functools.lru_cache(maxsize=None)
def quartiers_atteignables(pos, ouvertes):
    return frozenset(QUARTIER[r[-1]] for de in range(1, R["des"]["faces"] + 1) for r in routes(pos, de, NEXT, ouvertes))

def preparer_evenement(nom, t, js, blink, ouvertes, alea):
    """Zone, joueurs ou nombre de l’événement ; None s’il n’a pas de sens maintenant (mêmes règles que le serveur)."""
    p = EV["liste"][nom]
    e = {"id": nom, "fin": t}
    portees = [quartiers_atteignables(j.pos, frozenset(ouvertes)) for j in js]
    if nom == "grand_depart":
        return e if len(ouvertes) < 3 else None
    if nom == "floraison":
        compte = {q: sum(q in s for s in portees) for q in QUARTIERS}
        seuil = min(max(compte.values()), math.ceil(len(js) / 2))
        e["quartier"] = alea.choice([q for q in QUARTIERS if compte[q] >= seuil])
    elif nom == "grand_arrosage":
        compte = {q: sum(q in s for s in portees) for q in QUARTIERS}
        possibles = [q for q in QUARTIERS if compte[q] > 0 and all(q not in s or len(s) > 1 for s in portees)]
        if not possibles: return None
        mieux = max(compte[q] for q in possibles)
        e.update(quartier=alea.choice([q for q in possibles if compte[q] == mieux]), fin=t + 1, frappe=t + 1)
    elif nom == "colis_perdu":
        cases = [c for c in IDS if TYPE[c] == "bleue" and c != blink and all(dist(j.pos, c) >= p["distance_min"] for j in js)]
        coureurs = {c: sum(dist(j.pos, c) <= 10 for j in js) for c in cases}
        if not coureurs or max(coureurs.values()) == 0: return None
        e.update(case=alea.choice([c for c in cases if coureurs[c] == max(coureurs.values())]), fin=t + 1)
    elif nom == "vent_dans_le_dos":
        c = classement(js)
        if not (c[0].blinks > c[-1].blinks or c[0].pieces - c[-1].pieces >= p["ecart_pieces_min"]): return None
        e["joueurs"] = {j.i for j in c[-max(1, int(len(js) * p["part_des_joueurs"])):]}
    elif nom == "vote_blink":
        if len(places_vote(js, blink)) < 2: return None
    elif nom == "un_de_pour_tous":
        e["valeur"] = alea.randint(p["valeur_min"], R["des"]["faces"])
    return e

def tirer_evenement(t, js, blink, ouvertes, vus, alea):
    trop = max(j.blinks for j in js) >= EV["blinks_max_pour_aide"]
    permis = [k for k, v in EV["liste"].items() if v["actif"] and v["poids"] > 0 and not (trop and k in AIDE_BLINK)]
    restants = [k for k in permis if k not in vus] or [k for k in permis if k != vus[-1]]
    while restants:
        nom = alea.choices(restants, [EV["liste"][k]["poids"] for k in restants])[0]
        e = preparer_evenement(nom, t, js, blink, ouvertes, alea)
        if e: return e
        restants.remove(nom)
    return None

def donner(j, n):
    j.pieces += n; j.gagne_total += n

def appliquer_evenement(e, js, blink, alea):
    """Effet immédiat à l’annonce. Renvoie la case du Blink (déplacée par le vote)."""
    p = EV["liste"][e["id"]]
    if e["id"] == "panier_garni":
        for j in js:
            if len(j.items) < R["inventaire_max"]: j.items.append(alea.choice(R["objets_gratuits"]))
            else: donner(j, p["pieces_si_plein"])
    elif e["id"] == "citrouille_geante":
        gourmands = [j for j in js if alea.random() < PART_GOURMANDS]
        for j in js:
            if j not in gourmands: donner(j, p["part"])
        if len(gourmands) == 1: donner(gourmands[0], p["tout"])
    elif e["id"] == "vote_blink":
        options = [alea.choice(c) for c in places_vote(js, blink)]
        voix = [min(options, key=lambda o: dist(j.pos, o)) if alea.random() < 0.8 else alea.choice(options) for j in js]
        mieux = max(voix.count(o) for o in options)
        return alea.choice([o for o in options if voix.count(o) == mieux])
    return blink

def jouer(n, tours, graine=0, evenements=True, force=None, relance=None):
    """Une partie. `evenements=False` : la même sans événement. `force` : {tour: événement} au lieu du tirage.
    `relance` : à ce tour, le premier joueur relance son dé (repère : ce que change le plus petit des hasards)."""
    global PRIX_BASE, REMISE, ACHATS
    PRIX_BASE = prix_base_pour(tours)
    ACHATS = 0
    REMISE = 0
    random.seed(f"{graine}|joueurs")
    js = [J(i) for i in range(n)]
    ev, vus = None, []
    ordre = list(js)
    # Premier Blink : emplacement fixé par les réglages (P11, décision du 21 décembre 2026) ; à défaut, le plus proche du départ.
    blink = R["blink"].get("initial") or min(SPOTS, key=lambda spot: dist(DEPART, spot))
    premier_achat = {}
    pieges = []
    dernier_chef = None
    changements = 0
    chef_t3 = chef_tm1 = None
    rat = R["rattrapage"]
    for t in range(1, tours + 1):
        ouvertes = navettes_du_tour(t)
        # Rattrapage : fixé à l’annonce, avant l’événement, pour toute la manche (moteur : `calculerRattrapage`).
        rangs = classement(js)
        ecart_blinks = rangs[0].blinks - rangs[-1].blinks
        q = {x.i for x in queue(js)} if rat["actif"] and ecart_blinks >= rat["condition_ecart_blinks"] else set()
        plafond = {j.i: rat["plafond_pieces_par_tour"] if j.i in q else 0 for j in js}
        stock = dict.fromkeys(OBJ, STOCK)
        # Événement du plateau : le danger annoncé frappe, puis un nouvel événement tombe s’il est prévu.
        alea = random.Random(f"{graine}|{t}|evenement")
        if ev and ev.get("frappe") == t:
            p = EV["liste"]["grand_arrosage"]
            for j in js:
                if QUARTIER[j.pos] == ev["quartier"]: j.pieces -= min(j.pieces, p["perte"])
                else: donner(j, p["gain"])
            ev = None
        elif ev and ev["fin"] < t:
            ev = None
        prevu = (t in force) if force is not None else (evenements and tour_evenement(t, tours))
        if prevu and ev is None:
            ev = preparer_evenement(force[t], t, js, blink, ouvertes, alea) if force is not None else tirer_evenement(t, js, blink, ouvertes, vus, alea)
            if ev:
                vus.append(ev["id"])
                blink = appliquer_evenement(ev, js, blink, alea)
        actif = ev["id"] if ev else None
        REMISE = EV["liste"]["blink_brade"]["remise"] if actif == "blink_brade" else 0
        if actif == "grand_depart":
            ouvertes = {1, 2, 3}
        for j in ordre:
            random.seed(f"{graine}|{t}|{j.i}" + ("|relance" if t == relance and j.i == 0 else ""))
            actif = ev["id"] if ev else None    # le colis disparaît dès qu’il est ramassé
            lead = classement(js)[0]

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
                        j.pieces_prises += v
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
                    if nom in ("main_baladeuse", "ancre", "echangeur", "peau_de_banane"):
                        j.contre_autre += 1

            de = random.randint(1, R["des"]["faces"])
            second = random.randint(1, R["des"]["faces"])
            if actif == "un_de_pour_tous":
                de = ev["valeur"]
            if j.deplacement_force == "double":
                de += second
            if actif == "vent_dans_le_dos" and j.i in ev["joueurs"]:
                de += random.randint(1, R["des"]["faces"])
            if j.ancre:
                de = max(1, math.ceil(de / 2))
            table = PREV if j.demi else NEXT
            navettes_ouvertes = {1, 2, 3} if j.cle else ouvertes
            candidats = [de] if j.deplacement_force != "choisi" else list(range(1, R["des"]["faces"] + 1))
            meilleur = None
            veut_blink = j.pieces >= prix_blink(j)
            poids_chasse = 1.0 if veut_blink else POIDS_CHASSE_SANS_PIECES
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
                        "boutique": 0,
                        "cadeau": 1.5, "vol_blink": 1 if j is not lead else -1,
                    }.get("bleue" if actif == "jour_bleu" and TYPE[fin] == "rouge" else TYPE[fin], 0)    # case inconnue ici : sans attrait
                    if j.pieces >= 8 and any(TYPE[c] == "boutique" for c in route): score += 1.0
                    if actif == "floraison" and QUARTIER[fin] == ev["quartier"]: score += 1.5
                    elif actif == "grand_arrosage" and QUARTIER[fin] == ev["quartier"]: score -= 1.5
                    elif actif == "colis_perdu" and ev["case"] in route: score += 3
                    if meilleur is None or score > meilleur[0]:
                        meilleur = (score, route)
            route = meilleur[1]

            # Un achat en passant déplace immédiatement le Blink avant le tour suivant.
            # Un pion qui démarre sur le Blink peut l’acheter avant de bouger (moteur : `commencerDeplacement`).
            # La Station aussi vend en passant, une fois par tour (moteur : `halteStation`).
            achete = station = False
            sur_blink = False
            depart = j.pos
            for k, case_id in enumerate([depart] + route):
                j.pos = case_id    # le Blink acheté se replace selon la case où le joueur l’achète, pas celle d’où il est parti
                sur_blink = k == len(route) and case_id == blink
                if k > 0 and ev and ev["id"] == "colis_perdu" and case_id == ev["case"]:
                    donner(j, EV["liste"]["colis_perdu"]["pieces"])
                    ev = None
                if k > 0 and TYPE[case_id] == "boutique" and not station and peut_acheter(j, stock, plafond[j.i]):
                    station = True
                    plafond[j.i] -= acheter_station(j, prix_blink(j) if dist(case_id, blink) <= 8 else 6, stock, plafond[j.i])
                if case_id == blink and not achete and j.pieces >= prix_blink(j):
                    prix = prix_blink(j)
                    j.pieces -= prix
                    j.blinks += 1
                    j.blinks_achetes += 1
                    ACHATS += 1
                    j.depense_blink += prix
                    achete = True
                    premier_achat.setdefault(j.i, t)
                    blink = placer_blink(blink, [x for x in js if x is not j], js)
            j.navettes += sum(1 for pas in zip([depart] + route, route) if pas in VOLS)
            j.ancre = j.demi = j.cle = False
            j.deplacement_force = None

            ty = TYPE[j.pos]
            for piege in pieges[:]:
                if piege[0] == j.pos and piege[2] != j.i:
                    perte = min(j.pieces, OBJ["peau_de_banane"]["perte"])
                    j.pieces -= perte
                    pieges.remove(piege)
            if sur_blink:
                pass  # l’effet bleu est suspendu sur la case du Blink (moteur : `resoudreCaseJoueur`)
            elif ty == "bleue":
                j.pieces += R["cases"]["bleue"]
                j.gagne_total += R["cases"]["bleue"]
            elif ty == "rouge" and actif == "jour_bleu":
                donner(j, R["cases"]["bleue"])
            elif ty == "rouge":
                j.rouges += 1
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
            elif ty == "chaos":
                j.chaos += 1
                if chaos(j, js, j.i in q) == "senvole":
                    # Le moteur le replace tout de suite, au plus près de tous les joueurs.
                    blink = placer_blink(blink, js, js)
            if actif == "floraison" and QUARTIER[route[-1]] == ev["quartier"]:
                donner(j, EV["liste"]["floraison"]["pieces"])

        REMISE = 0
        random.seed(f"{graine}|{t}|mini-jeu")
        scores = {j.i: j.competence + random.gauss(0, 1) for j in js}
        rang = sorted(js, key=lambda j: -scores[j.i])
        for rang_joueur, j in enumerate(rang, 1):
            gain = gain_rang(rang_joueur, n)
            j.pieces += gain
            j.gagne_total += gain
            j.rangs.append(rang_joueur)
            j.tours_joues += 1
            if j.i in q:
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
        chef = classement(js)[0].i
        if dernier_chef is not None and chef != dernier_chef:
            changements += 1
        dernier_chef = chef
        if t == tours - 3:
            chef_t3 = chef
        if t == tours - 1:
            chef_tm1 = chef

    random.seed(f"{graine}|fin")
    avant = classement(js)
    gagnant_avant = avant[0].i
    bl_avant = [j.blinks for j in js]
    rang_gen = {j.i: k for k, j in enumerate(avant)}
    # Blinks filants : tirage parmi les catégories qui ont au moins un joueur éligible ; égalité = le moins bien classé.
    tirables = [c for c in CATEGORIES.values() if any(c[1](j) for j in js)]
    gains_bonus = []
    for valeur, eligible in random.sample(tirables, min(filants_pour(n), len(tirables))):
        # `un_par_joueur` (levier d’exploration, absent du moteur) : un joueur déjà servi laisse le Blink filant suivant au meilleur des autres.
        servis = gains_bonus if R["bonus_fin"].get("un_par_joueur") else []
        candidats = [j for j in js if eligible(j) and j not in servis]
        if candidats:
            gains_bonus.append(max(candidats, key=lambda j: (valeur(j), rang_gen[j.i])))
    for j in gains_bonus:
        j.blinks += R["bonus_fin"]["blinks_par_categorie"]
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
        meilleur_avant=max(bl_avant),
        meilleur_fin=max(j.blinks for j in js),
        zero_fin=sum(1 for j in js if j.blinks == 0) / n,
        zero_blink=sum(1 for b in bl_avant if b == 0) / n,
        fin_zero_pieces=sum(1 for j in js if j.pieces == 0) / n,
        peuvent_payer=sum(1 for j, b in zip(js, bl_avant) if j.pieces >= prix_plein(j, b)) / n,
        gagne=sum(j.gagne_total for j in js) / n,
        vols=sum(j.navettes for j in js) / (n * tours),
        vainqueur=fin[0].i,
        plus_fort_gagne=fin[0].competence == max(j.competence for j in js),
        pieces_par_joueur=[j.gagne_total for j in js],
        evenements=vus,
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
        o = random.choice(autres); d = max(-e["plafond"], min(e["plafond"], o.pieces - j.pieces)); j.pieces += d; o.pieces -= d; j.pieces_prises += max(0, d); o.pieces_prises += max(0, -d)
    elif i == "tournee":
        k = min(e["max"], len(autres)); m = min(j.pieces, k*e["par_joueur"])
        j.pieces -= m
        for x in random.sample(autres, k)[:m]: x.pieces += 1; x.pieces_prises += 1
    elif i == "teleport": j.pos = random.choice([c for c in IDS if c != DEPART])
    elif i == "recul":
        cur = j.pos
        for _ in range(e["cases"]):
            pr = [p for p, nav in PREV[cur] if nav is None]; cur = pr[0]
        j.pos = cur
    elif i == "pot_commun":
        tot = 0
        for x in autres:
            m = min(x.pieces, e["mise"]); x.pieces -= m; tot += m
        j.pieces += tot; j.gagne_total += tot; j.pieces_prises += tot
    elif i == "cadeau_mystere":
        if len(j.items) < R["inventaire_max"]: j.items.append(random.choice(R["objets_gratuits"]))
        else: j.pieces += 3
    elif i == "taxe_premier":
        p = classement(js)[0]
        if p is j: j.pieces += 2; j.gagne_total += 2
        else:
            m = min(p.pieces, e["montant"]); p.pieces -= m; j.pieces += m; j.gagne_total += m; j.pieces_prises += m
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
    parties = [jouer(n, tours, f"{graine}-{k}") for k in range(PARTIES)]
    moyenne = lambda cle: st.mean(partie[cle] for partie in parties)
    blinks = [nombre for partie in parties for nombre in partie["blinks"]]
    premiers = [t for partie in parties for t in partie["premier_achat"] if t is not None]
    total = sum(len(partie["premier_achat"]) for partie in parties)
    d = R["duree"]
    return {
        "tours": tours,
        "duree_tour_s": round(d["plateau_base_s"] + d["plateau_par_joueur_s"] * n + d["mini_jeu_nominal_s"]),
        "plateau_s": round(d["plateau_base_s"] + d["plateau_par_joueur_s"] * n),
        "prix_blink": libelle_prix(tours),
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
        "joueurs_pouvant_encore_payer": round(moyenne("peuvent_payer"), 3),
        "pieces_gagnees_par_joueur": round(moyenne("gagne"), 1),
        "vols_par_tour_de_joueur": round(moyenne("vols"), 3),
        "premier_achat_tour_min": min(premiers) if premiers else None,
        "distribution_apres_bonus": distribution(parties),
    }

def distribution(parties):
    """Blinks finaux après bonus : le meilleur joueur de chaque partie, et les joueurs restés à 0."""
    meilleurs = sorted(p["meilleur_fin"] for p in parties)
    n = len(meilleurs)
    part = lambda seuil: sum(1 for b in meilleurs if b > seuil) / n
    return {
        "meilleur_median": meilleurs[(n - 1) // 2],
        "meilleur_c99": meilleurs[min(n - 1, math.ceil(0.99 * n) - 1)],
        "meilleur_max": meilleurs[-1],
        "meilleur_repartition": {str(k): round(meilleurs.count(k) / n, 4) for k in sorted(set(meilleurs))},
        "part_au_dessus_de_3": round(part(3), 4),
        "part_au_dessus_de_4": round(part(4), 4),
        "part_au_dessus_de_5": round(part(5), 4),
        "joueurs_a_zero": round(st.mean(p["zero_fin"] for p in parties), 3),
    }

def comparer(n, tours, graine):
    """Parties jumelles : la même graine avec et sans événements. Seuls les événements font la différence."""
    avec = [jouer(n, tours, f"{graine}-{k}") for k in range(PARTIES)]
    sans = [jouer(n, tours, f"{graine}-{k}", evenements=False) for k in range(PARTIES)]
    resume = lambda parties: {
        "blinks_par_joueur": round(st.mean(b for p in parties for b in p["blinks"]), 3),
        "pieces_gagnees_par_joueur": round(st.mean(p["gagne"] for p in parties), 1),
        "ecart_blinks_fin": round(st.mean(p["ecart_fin"] for p in parties), 2),
        "changements_de_leader": round(st.mean(p["changements"] for p in parties), 2),
        "meilleur_max": max(p["meilleur_fin"] for p in parties),
        "part_au_dessus_de_4": round(sum(p["meilleur_fin"] > 4 for p in parties) / len(parties), 5),
        "plus_fort_gagne": round(st.mean(p["plus_fort_gagne"] for p in parties), 3),
    }
    un_de = [jouer(n, tours, f"{graine}-{k}", evenements=False, relance=2) for k in range(PARTIES)]
    return {
        "tours": tours,
        "sans": resume(sans),
        "avec": resume(avec),
        "evenements_par_partie": round(st.mean(len(p["evenements"]) for p in avec), 2),
        "vainqueur_different": round(sum(a["vainqueur"] != s["vainqueur"] for a, s in zip(avec, sans)) / PARTIES, 3),
        "vainqueur_different_un_de_relance": round(sum(a["vainqueur"] != s["vainqueur"] for a, s in zip(un_de, sans)) / PARTIES, 3),
        "retournement_blinks_filants": round(st.mean(p["retournement_bonus"] for p in sans), 3),
    }

def un_seul(nom, n, tours, tour, graine):
    """Effet d’un seul événement, à un tour donné, sur la même partie."""
    changes = differences = poses = 0
    combien = min(PARTIES, 1500)
    for k in range(combien):
        a = jouer(n, tours, f"{graine}-{k}", force={tour: nom})
        if not a["evenements"]: continue
        s = jouer(n, tours, f"{graine}-{k}", evenements=False)
        poses += 1
        changes += a["vainqueur"] != s["vainqueur"]
        differences += a["gagne"] - s["gagne"]
    return {"possible": round(poses / combien, 2), "vainqueur_different": round(changes / max(1, poses), 3), "pieces_en_plus_par_joueur": round(differences / max(1, poses), 1)}

ENTETE = ("Durée | Joueurs | Tours | Blinks/joueur | Blinks/tour | 1er achat (tour) | Joueurs à 0 Blink | "
          "Changements de leader | Objets dépensés | Écart avant/après bonus | Retour. bonus | Pièces restantes")

def ligne(libelle, n, r):
    achat = f"{r['premier_achat_tour_moy']:.1f}" if r["premier_achat_tour_moy"] is not None else "-"
    return (
        f"{libelle} | {n} | {r['tours']} | {r['blinks_moy']:.2f} | {r['blinks_par_tour']:.3f} | {achat} | "
        f"{r['joueurs_a_zero_blink']:.0%} | {r['changements_leader']:.2f} | {r['part_objets']:.1%} | "
        f"{r['ecart_avant']:.2f} / {r['ecart_fin']:.2f} | {r['retournement_bonus']:.0%} | {r['pieces_restantes']:.1f}"
    )

ENTETE_DISTRIBUTION = ("Partie | Joueurs | Tours | Meilleur : médiane | 99e centile | maximum vu | Meilleur > 3 | > 4 | > 5 | "
                       "Joueurs à 0 | 1er achat (tour moyen) | 1er achat le plus tôt")

def ligne_distribution(libelle, n, r):
    d = r["distribution_apres_bonus"]
    achat = f"{r['premier_achat_tour_moy']:.1f}" if r["premier_achat_tour_moy"] is not None else "-"
    return (
        f"{libelle} | {n} | {r['tours']} | {d['meilleur_median']} | {d['meilleur_c99']} | {d['meilleur_max']} | "
        f"{d['part_au_dessus_de_3']:.1%} | {d['part_au_dessus_de_4']:.2%} | {d['part_au_dessus_de_5']:.2%} | "
        f"{d['joueurs_a_zero']:.0%} | {achat} | {r['premier_achat_tour_min'] or '-'}"
    )

if __name__ == "__main__":
    par_defaut = len(sys.argv) <= 2
    resultats = {}
    lignes = [
        f"Simulation séquentielle du Potager de Saturne — {PARTIES:,} parties par configuration".replace(",", " "),
        f"Date : {datetime.date.today():%d/%m/%Y}. Réglages : {'simulation/reglages.json' if par_defaut else sys.argv[2]}.",
        f"Configuration : {R['pieces_depart']} pièce au départ, Blink à {libelle_prix()}, premier Blink sur "
        f"{R['blink'].get('initial') or 'l’emplacement le plus proche du départ'}, case bleue +{R['cases']['bleue']}, "
        f"rouge −{R['cases']['rouge']}, {R['navettes_ouvertes']} navette(s) ouverte(s) par tour, gains de mini-jeu {R['mini_jeu']['gain_rang_1']} à {R['mini_jeu']['gain_dernier_rang']}, "
        f"objet gratuit du gagnant {'actif' if R['mini_jeu']['objet_gratuit_gagnant'] else 'coupé'}, "
        f"{R['boutique']['objets_proposes']} objets à la Station, {filants_pour(4)} catégories de bonus à 4 joueurs, "
        f"manche = {R['duree']['plateau_base_s']} + {R['duree']['plateau_par_joueur_s']:g} × N + {R['duree']['mini_jeu_nominal_s']} s.",
        "",
        ENTETE,
        "--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---:",
    ]
    for t in lignes: print(t)
    for duree in (30, 60, 90):
        for n in (3, 4, 6, 8):
            tours, _ = tours_pour(duree, n)
            r = mesurer(n, tours, duree, 20261218 + duree * 100 + n)
            resultats[f"{duree}min_{n}j"] = r
            l = ligne(f"{duree} min", n, r); print(l); lignes.append(l)
    lignes += ["", "Nombre de tours par défaut du moteur (" + str(R["tours_par_defaut"]) + ")", "", ENTETE,
               "--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---:"]
    par_tours = {}
    for n in (3, 4, 6, 8):
        r = mesurer(n, R["tours_par_defaut"], "defaut", 20261221 + n)
        par_tours[f"{R['tours_par_defaut']}tours_{n}j"] = r
        l = ligne(f"{R['tours_par_defaut']} tours", n, r); print(l); lignes.append(l)
    en_8_tours = {}
    for n in (3, 4, 6, 8):
        en_8_tours[f"8tours_{n}j"] = mesurer(n, 8, "8 tours", 20261222 + n)
    lignes_distribution = ["", "Blinks finaux APRÈS bonus", "", ENTETE_DISTRIBUTION,
                           "--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---:"]
    for n in (3, 4, 6, 8):
        lignes_distribution.append(ligne_distribution("8 tours", n, en_8_tours[f"8tours_{n}j"]))
    for n in (3, 4, 6, 8):
        lignes_distribution.append(ligne_distribution(f"{R['tours_par_defaut']} tours", n, par_tours[f"{R['tours_par_defaut']}tours_{n}j"]))
    for duree in (30, 60, 90):
        for n in (3, 4, 6, 8):
            lignes_distribution.append(ligne_distribution(f"{duree} min", n, resultats[f"{duree}min_{n}j"]))
    for l in lignes_distribution: print(l)
    lignes += lignes_distribution
    evenements = {}
    if EV["actif"]:
        l = ["", "Événements du plateau : les mêmes parties avec et sans (parties jumelles)", "",
             "Partie | Joueurs | Événements | Blinks/joueur sans → avec | Pièces gagnées/joueur sans → avec | Écart de Blinks sans → avec | "
             "Plus de 4 Blinks sans → avec | Le plus fort aux mini-jeux gagne sans → avec | Vainqueur différent | "
             "Repère : un seul dé relancé au tour 2 | Repère : les Blinks filants",
             "--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---:"]
        for tours in (8, R["tours_par_defaut"]):
            for n in (3, 4, 6, 8):
                r = evenements[f"{tours}tours_{n}j"] = comparer(n, tours, 20261230 + tours * 10 + n)
                a, b = r["sans"], r["avec"]
                l.append(f"{tours} tours | {n} | {r['evenements_par_partie']:.1f} | {a['blinks_par_joueur']:.2f} → {b['blinks_par_joueur']:.2f} | "
                         f"{a['pieces_gagnees_par_joueur']:.0f} → {b['pieces_gagnees_par_joueur']:.0f} | {a['ecart_blinks_fin']:.2f} → {b['ecart_blinks_fin']:.2f} | "
                         f"{a['part_au_dessus_de_4']:.2%} → {b['part_au_dessus_de_4']:.2%} | {a['plus_fort_gagne']:.0%} → {b['plus_fort_gagne']:.0%} | "
                         f"{r['vainqueur_different']:.0%} | {r['vainqueur_different_un_de_relance']:.0%} | {r['retournement_blinks_filants']:.0%}")
        l += ["", "Un seul événement, au tour 4 d’une partie de 8 tours à 6 joueurs", "",
              "Événement | Possible | Vainqueur différent | Pièces en plus par joueur sur la partie", "--- | ---: | ---: | ---:"]
        for nom in EV["liste"]:
            r = evenements[nom] = un_seul(nom, 6, 8, 4, 20261240)
            l.append(f"{nom} | {r['possible']:.0%} | {r['vainqueur_different']:.0%} | {r['pieces_en_plus_par_joueur']:+.1f}")
        for x in l: print(x)
        lignes += l
    resultat_complet = {
        "date": datetime.date.today().isoformat(),
        "parties_par_configuration": PARTIES,
        "duree_tour_formule": f"{R['duree']['plateau_base_s']} + N × {R['duree']['plateau_par_joueur_s']:g} + {R['duree']['mini_jeu_nominal_s']} secondes",
        "temps_hors_tours_s": R["duree"]["ouverture_et_fin_s"],
        "prix_blink_paliers": PALIERS,
        "prix_blink_base": R.get("prix_blink"),
        "prix_blink_hausse": R.get("prix_blink_hausse", 0),
        "premier_blink": R["blink"].get("initial"),
        "navettes_ouvertes": R["navettes_ouvertes"],
        "pieces_depart": R["pieces_depart"],
        "blinks_par_tour_moyen": round(st.mean(x["blinks_par_tour"] for x in resultats.values()), 3),
        "vols_par_tour_de_joueur_moyen": round(st.mean(x["vols_par_tour_de_joueur"] for x in resultats.values()), 3),
        "part_objets_moyenne_configurations": round(st.mean(x["part_objets"] for x in resultats.values()), 3),
        "durees_reelles": resultats,
        "tours_par_defaut": par_tours,
        "en_8_tours": en_8_tours,
        "evenements": evenements,
    }
    lignes += ["", f"Moyenne des 12 configurations de durée | Blinks/tour : {resultat_complet['blinks_par_tour_moyen']:.3f} | "
               f"Dépenses objets : {resultat_complet['part_objets_moyenne_configurations']:.1%} | "
               f"Tours de joueur avec un vol : {resultat_complet['vols_par_tour_de_joueur_moyen']:.1%}"]
    print(lignes[-1])
    if par_defaut:
        (ICI / "resultats.json").write_text(json.dumps(resultat_complet, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        (ICI / "resultats.txt").write_text("\n".join(lignes) + "\n", encoding="utf-8")

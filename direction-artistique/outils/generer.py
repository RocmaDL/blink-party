"""Générateur de Blink Party : assets SVG, tokens.json, planche.html.

Lancer depuis direction-artistique/ :
    python3 outils/generer.py
Puis vérifier la planche :
    NODE_PATH=<node_modules avec playwright> node outils/capture.js planche.html captures/planche.png 1440 900

Méthode reprise d’Aperçu (design/univers/outils/generer.py) : tout ce qui est
visuel sort d’un seul script, pour que la planche, les fichiers et la doc
restent d’accord.
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from commun import *  # noqa: E402,F401
from formes import *  # noqa: E402,F401
import couleurs  # noqa: E402

SYSTEM = os.path.join(RACINE, "system")
PSEUDOS = ["Léa", "Samir", "Jo", "Nadia", "Tom", "Inès", "Maxime", "Zoé"]


# ---------------------------------------------------------------------------
# 1. Assets
# ---------------------------------------------------------------------------
def ecrire_assets():
    ecrire("blink-anime.svg", blink_svg(240, "anime"))
    ecrire("blink-ouvert.svg", blink_svg(120, "ouvert", titre="Blink, œil ouvert"))
    ecrire("blink-ferme.svg", blink_svg(120, "ferme", titre="Blink, clin d’œil"))
    for v in ("empile", "horizontal"):
        for t in ("ciel", "lampe", "mono"):
            ecrire(f"logo-{v}-{t}.svg", logo_svg(v, t, anime=(t != "mono")))
    for t in ("ciel", "lampe", "mono"):
        ecrire(f"logo-petit-{t}.svg", logo_svg("horizontal", t, anime=False, petit=True))
    # symbole seul : l’œil sur un carré outremer (icône d’app, favicon)
    s = 120 / BLINK_W * 0.8
    ecrire("logo-symbole.svg", svg(512, 512,
           f'<rect width="120" height="120" rx="28" fill="{OUTREMER}"/>'
           f'<g transform="translate(12 {f(60 - 44 * s)}) scale({f(s)})">{blink(ep=7, etat="ouvert")}</g>',
           titre="Blink Party, symbole", vb="0 0 120 120"))
    ecrire("favicon.svg", svg(32, 32,
           f'<rect width="120" height="120" rx="24" fill="{OUTREMER}"/>'
           f'<g transform="translate(6 {f(60 - 44 * 0.9)}) scale(.9)">{blink(ep=9, cils=False, etat="ouvert")}</g>',
           titre="Blink Party", vb="0 0 120 120"))
    for i, a in enumerate(ASTRES):
        nom, c = JOUEURS[i]
        ecrire(f"pion-{a}.svg", pion_svg(a, "currentColor", "à la couleur du joueur (currentColor)"))
        ecrire(f"pion-{a}-{nom}.svg", pion_svg(a, c, nom))
    for t in TYPES_CASES:
        ecrire(f"case-{t}.svg", case_svg(t))
    ecrire("mira.svg", svg(160, 160, mira(cligne=False), titre="Mira, l’animatrice", vb="0 0 160 160"))
    ecrire("piece.svg", svg(48, 48, piece(), titre="Pièce", vb="0 0 48 48"))
    for v in range(1, 7):
        ecrire(f"de-{v}.svg", svg(100, 100, de(v), titre=f"Dé : {v}", vb="0 0 100 100"))
    ecrire("ciel-tuile.svg", svg(960, 540, champ_etoiles(960, 540, 90, 7, brillantes=4),
                                 titre="Tuile de ciel étoilé, raccordable", vb="0 0 960 540"))


# ---------------------------------------------------------------------------
# 2. tokens.json (mêmes valeurs que tokens.css, contrastes recalculés)
# ---------------------------------------------------------------------------
def ecrire_tokens_json():
    C = couleurs.contraste
    o = "#14206E"
    data = {
        "$description": "Blink Party — tokens. Mêmes valeurs que tokens.css et DESIGN.md. (A) = repris d’Aperçu.",
        "couleur": {
            "base": {
                "outremer": {"valeur": "#14206E", "role": "Fond du plateau télé, le ciel", "origine": "Aperçu"},
                "nuit": {"valeur": "#0E1652", "role": "Fond des téléphones, contours des pions et des cases", "origine": "Aperçu"},
                "rue": {"valeur": "#080D3A", "role": "Fond profond, paupières des transitions", "origine": "Aperçu"},
                "releve": {"valeur": "#1C2A86", "role": "Panneaux posés sur le ciel", "origine": "Aperçu (ciel-relevé)"},
                "trait": {"valeur": "#6D78C8", "role": "Bordures sur sombre, jamais du texte", "origine": "Aperçu (ciel-trait)"},
                "lampe": {"valeur": "#FFF3D6", "role": "Texte principal", "origine": "Aperçu"},
                "brume": {"valeur": "#B9C2F0", "role": "Texte secondaire, case générique", "origine": "Aperçu"},
                "store": {"valeur": "#FF6B4A", "role": "Case rouge, perte, erreur", "origine": "Aperçu"},
                "vitrine": {"valeur": "#FFE9A8", "role": "Couronne de Mira (décor)", "origine": "Aperçu"},
                "blink": {"valeur": "#FFD23F", "role": "Le Blink et lui seul", "origine": "Blink Party"},
                "argent": {"valeur": "#DCE3FF", "role": "Pièces", "origine": "Blink Party"},
                "argent-fonce": {"valeur": "#8C97D6", "role": "Gravure des pièces (décor)", "origine": "Blink Party"},
                "case-bleue": {"valeur": "#3F86FF", "role": "Case bleue", "origine": "Blink Party"},
                "boutique": {"valeur": "#33D69F", "role": "La Station (boutique)", "origine": "Blink Party"},
                "chaos": {"valeur": "#FF6FD8", "role": "Case Chaos", "origine": "Blink Party"},
            },
            "joueurs": {n: {"valeur": c, "astre": NOMS_ASTRES[ASTRES[i]],
                            "contraste_outremer": round(C(c, o), 2),
                            "contraste_texte_nuit": round(C("#0E1652", c), 2)}
                        for i, (n, c) in enumerate(JOUEURS)},
            "contrastes": {
                "lampe/outremer": round(C("#FFF3D6", o), 2), "lampe/nuit": round(C("#FFF3D6", "#0E1652"), 2),
                "brume/outremer": round(C("#B9C2F0", o), 2), "brume/nuit": round(C("#B9C2F0", "#0E1652"), 2),
                "blink/outremer": round(C("#FFD23F", o), 2), "nuit/blink": round(C("#0E1652", "#FFD23F"), 2),
                "store/outremer": round(C("#FF6B4A", o), 2), "case-bleue/outremer (forme)": round(C("#3F86FF", o), 2),
                "trait/outremer (bordure)": round(C("#6D78C8", o), 2),
                "interdit : brume sur releve pour du texte de moins de 36 px télé": round(C("#B9C2F0", "#1C2A86"), 2),
            },
        },
        "typographie": {
            "famille": {
                "titre": "\"Unbounded\", \"Arial Black\", system-ui, sans-serif",
                "texte": "\"Atkinson Hyperlegible Next\", \"Atkinson Hyperlegible\", system-ui, sans-serif",
                "code": "\"Atkinson Hyperlegible Mono\", ui-monospace, monospace",
            },
            "tele_px_1080p": {"min": 36, "texte": 44, "chiffre": 56, "titre": 80, "affiche": 136, "code": 150,
                              "echelle_petite_tele": 1.25},
            "telephone_px": {"min": 15, "texte": 17, "label": 15, "bouton": 20, "titre": 28, "chiffre": 30, "geant": 64},
            "interligne": {"titre": 1.08, "texte": 1.5}, "approche": {"titre": "-0.02em", "capitales": "0.12em"},
        },
        "espace_px": {"1": 4, "2": 8, "3": 12, "4": 16, "5": 24, "6": 32, "7": 48, "8": 64, "9": 96,
                      "tv-marge-x": 96, "tv-marge-y": 54, "tel-marge": 20},
        "rayon_px": {"champ": 8, "bouton": 16, "carte": 22, "panneau": 32, "pastille": 999},
        "ombre": {"relief": "0 6px 0 #080D3A", "relief-presse": "0 2px 0 #080D3A", "regle": "aucune ombre floue"},
        "taille_px": {"tv-pion": 88, "tv-case": 96, "tv-case-blink": 128, "tv-etiquette-h": 52,
                      "tel-cible-min": 48, "tel-bouton-h": 64, "tel-bouton-de": 200},
        "mouvement_ms": {"instant": 120, "court": 200, "moyen": 360, "long": 700, "clin": 470, "paupiere": 600,
                         "gain": 900, "achat-blink": 2400, "evenement-max": 15000,
                         "courbes": {"sortie": "cubic-bezier(0.22, 1, 0.36, 1)",
                                     "paupiere": "cubic-bezier(0.65, 0, 0.35, 1)",
                                     "rebond": "cubic-bezier(0.34, 1.56, 0.64, 1)"}},
    }
    with open(os.path.join(SYSTEM, "tokens.json"), "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)


# ---------------------------------------------------------------------------
# 3. Plateau d’exemple (télé, 1920 × 1080) : décor « Le Potager de Saturne »
# ---------------------------------------------------------------------------
def courbe_boucle(n, cx=640, cy=560, rx=440, ry=330):
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n - math.pi / 2
        # boucle déformée, pas une ellipse parfaite
        r = 1 + 0.09 * math.sin(3 * t + 0.6) + 0.05 * math.cos(5 * t)
        pts.append((cx + rx * r * math.cos(t), cy + ry * r * math.sin(t)))
    return pts


SEQUENCE = ["bleue", "bleue", "rouge", "bleue", "chaos", "bleue", "boutique", "bleue", "rouge", "bleue",
            "blink", "bleue", "bleue", "chaos", "rouge", "bleue", "bleue", "boutique", "bleue", "rouge"]


def rosace(n):
    """Décalages des pions sur une même case (pions de 88 px, 62 px dès 4)."""
    if n == 1:
        return [(0, -30)]
    if n == 2:
        return [(-36, -26), (36, -26)]
    if n == 3:
        return [(-46, -16), (0, -50), (46, -16)]
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n - math.pi / 2
        pts.append((60 * math.cos(a), 60 * math.sin(a) - 10))
    return pts


def etiquette(x, y, m, ancre="middle"):
    txt = PSEUDOS[m]
    c = JOUEURS[m][1]
    w = 34 + len(txt) * 21
    x0 = x - w / 2 if ancre == "middle" else x
    return (f'<g><rect x="{f(x0)}" y="{f(y - 26)}" width="{f(w)}" height="52" rx="26" fill="{c}" stroke="{NUIT}" stroke-width="4"/>'
            f'<text x="{f(x0 + w / 2)}" y="{f(y + 1)}" text-anchor="middle" dominant-baseline="middle" '
            f'font-family="Atkinson Hyperlegible Next, sans-serif" font-weight="700" font-size="36" fill="{NUIT}">{txt}</text></g>')


def effet(x, y, valeur):
    couleur = LAMPE if valeur.startswith("+") else STORE
    return (f'<g transform="translate({f(x)} {f(y)})"><rect x="-34" y="-34" width="{f(108 + 14 * (len(valeur) - 2))}" height="68" rx="34" fill="{NUIT}"/>'
            f'{piece(0, 0, 22)}<text x="32" y="3" dominant-baseline="middle" font-family="Unbounded, sans-serif" '
            f'font-weight="800" font-size="44" fill="{couleur}">{valeur}</text></g>')


def plateau(W=1920, H=1080):
    g = [f'<defs><clipPath id="avant-anneau"><rect x="0" y="575" width="{W}" height="400"/></clipPath></defs>',
         f'<rect width="{W}" height="{H}" fill="{OUTREMER}"/>']
    g.append(f'<g>{champ_etoiles(W, H, 140, 11, rmin=1, rmax=3, brillantes=6, scintille=0.25, omin=.3, omax=.85)}</g>')
    cx, cy = 640, 560
    # Saturne-potager : planète à bandes de terre, anneau en allée de jardin
    anneau = f'<ellipse cx="{cx}" cy="{cy + 14}" rx="320" ry="66" fill="none" stroke="#2A3794" stroke-width="30" transform="rotate(-8 {cx} {cy})"/>'
    g.append(anneau)
    g.append(f'<circle cx="{cx}" cy="{cy}" r="165" fill="#E9A35C" stroke="{NUIT}" stroke-width="8"/>')
    for yy, col in [(-90, "#B8563A"), (-20, "#C96F45"), (50, "#B8563A"), (110, "#C96F45")]:
        w = math.sqrt(max(165 ** 2 - yy ** 2, 0))
        g.append(f'<path d="M{f(cx - w + 14)} {cy + yy} Q{cx} {cy + yy + 26} {f(cx + w - 14)} {cy + yy}" fill="none" stroke="{col}" stroke-width="16" stroke-linecap="round"/>')
    for x, y in [(cx - 70, cy - 145), (cx + 8, cy - 163), (cx + 84, cy - 142)]:
        g.append(f'<path d="M{x} {y} q-18 -40 0 -58 q18 18 0 58Z" fill="{BOUTIQUE}" stroke="{NUIT}" stroke-width="5"/>')
    g.append(f'<g clip-path="url(#avant-anneau)">{anneau}</g>')
    pts = courbe_boucle(len(SEQUENCE), cx, cy)
    d = "M" + " L".join(f"{f(x)} {f(y)}" for x, y in pts) + "Z"
    g.append(f'<path d="{d}" fill="none" stroke="{RELEVE}" stroke-width="40" stroke-linejoin="round"/>')
    g.append(f'<path d="{d}" fill="none" stroke="{LAMPE}" stroke-opacity=".55" stroke-width="5" stroke-dasharray="2 16" stroke-linecap="round" stroke-linejoin="round"/>')
    s = 96 / 120
    for (x, y), t in zip(pts, SEQUENCE):
        sc = s * (128 / 96 if t == "blink" else 1)
        g.append(f'<g transform="translate({f(x - 60 * sc)} {f(y - 60 * sc)}) scale({f(sc)})">{case(t)}</g>')
    # pions : 5 sur une case (rosace + liste de pseudos vers l’intérieur), 2 sur une autre, 1 seul
    groupes = [(3, [0, 1, 2, 3, 4]), (12, [5, 6]), (17, [7])]
    dessus = []
    for idx, membres in groupes:
        x, y = pts[idx]
        n = len(membres)
        ps = 88 / 120 * (0.7 if n >= 4 else 1)
        for (dx, dy), m in zip(rosace(n), membres):
            g.append(f'<g class="pions-vivants" style="--d:{(m * 1.7) % 5:.1f}s;--du:{5.2 + m * 0.6:.1f}s">'
                     f'<g transform="translate({f(x + dx - 60 * ps)} {f(y + dy - 60 * ps - 18)}) scale({f(ps)})">{pion(ASTRES[m], JOUEURS[m][1])}</g></g>')
        if n <= 3:
            for k, ((dx, dy), m) in enumerate(zip(rosace(n), membres)):
                dessus.append(etiquette(x + dx, y + dy - 100 - k * 58, m))
        else:
            # liste de quai sur un panneau nuit, posée vers l’intérieur du plateau
            lx, ly = x - 250, y + 96
            dessus.append(f'<path d="M{f(lx + 150)} {f(ly - 44)} L{f(x - 20)} {f(y + 40)}" stroke="{LAMPE}" stroke-width="4" stroke-opacity=".7" stroke-linecap="round"/>'
                          f'<rect x="{f(lx - 16)}" y="{f(ly - 44)}" width="200" height="{f(n * 60 + 28)}" rx="26" fill="{NUIT}" opacity=".94"/>')
            for k, m in enumerate(membres):
                dessus.append(etiquette(lx, ly + k * 60, m, "start"))
    g.extend(dessus)
    # effets du récap express, tous ensemble au-dessus des pions et de leur pseudo
    x, y = pts[17]
    g.append(effet(x - 30, y - 200, "+3"))
    x, y = pts[12]
    g.append(effet(x - 30, y - 270, "−3"))
    x, y = pts[3]
    g.append(effet(x + 120, y - 70, "+3"))
    return svg(W, H, "".join(g), titre="Plateau d’exemple : le Potager de Saturne, 20 cases", vb=f"0 0 {W} {H}")


# ---------------------------------------------------------------------------
# 4. Planche
# ---------------------------------------------------------------------------
def inline(svg_txt, cls=""):
    s = svg_txt.strip()
    if cls:
        s = s.replace("<svg ", f'<svg class="{cls}" ', 1)
    return s


def bloc_joueurs(taille=120, gris=False):
    out = []
    for i, a in enumerate(ASTRES):
        nom, c = JOUEURS[i]
        out.append(f'<figure class="{"joueur-gris" if gris else "joueur"}"><svg viewBox="0 0 120 120" width="{taille}" height="{taille}" role="img" aria-label="{NOMS_ASTRES[a]} {nom}">'
                   f'<g class="pions-vivants" style="--d:{(i * 1.3) % 4:.1f}s;--du:{4.8 + i * 0.55:.1f}s">{pion(a, c)}</g></svg>'
                   + ("" if gris else f'<figcaption><span class="pill" style="--joueur:{c}">{PSEUDOS[i]}</span>'
                                       f'<b>{NOMS_ASTRES[a]}</b><span class="ligne">{nom} · <code>{c}</code></span></figcaption>')
                   + '</figure>')
    return "".join(out)


def bloc_cases():
    out = []
    for t in TYPES_CASES:
        titre, _, effet = NOMS_CASES[t].partition(" : ")
        out.append(f'<figure class="case"><svg viewBox="0 0 120 120" width="120" height="120" role="img" aria-label="{NOMS_CASES[t]}">{case(t)}</svg>'
                   f'<figcaption><b>{titre}</b><br>{effet}</figcaption></figure>')
    return "".join(out)


def nuancier():
    groupes = [
        ("Le ciel, repris d’Aperçu", [("outremer", "#14206E", "fond du plateau"), ("nuit", "#0E1652", "fond des téléphones, contours"),
                                      ("rue", "#080D3A", "paupières des transitions"), ("relevé", "#1C2A86", "panneaux"),
                                      ("trait", "#6D78C8", "bordures, jamais du texte"), ("lampe", "#FFF3D6", "texte"),
                                      ("brume", "#B9C2F0", "texte secondaire")]),
        ("Le jeu", [("blink", "#FFD23F", "le Blink et lui seul"), ("argent", "#DCE3FF", "pièces"),
                    ("case bleue", "#3F86FF", "gain"), ("store", "#FF6B4A", "case rouge, perte (Aperçu)"),
                    ("boutique", "#33D69F", "la Station"), ("chaos", "#FF6FD8", "case Chaos")]),
    ]
    out = []
    for titre, cs in groupes:
        out.append(f'<div class="nuancier"><h3>{titre}</h3><ul>')
        for n, h, role in cs:
            txt = max(("#0E1652", "#FFF3D6"), key=lambda t: couleurs.contraste(t, h))
            if n in ("outremer", "nuit", "rue", "relevé"):
                mesure = f'lampe dessus : {f"{couleurs.contraste(LAMPE, h):.2f}".replace(".", ",")}:1'
            else:
                mesure = f'{f"{couleurs.contraste(h, OUTREMER):.2f}".replace(".", ",")}:1 sur outremer'
            out.append(f'<li style="background:{h};color:{txt}"><b>{n}</b><code>{h}</code><span>{role}</span>'
                       f'<em>{mesure}</em></li>')
        out.append('</ul></div>')
    return "".join(out)


def blink_tailles():
    return "".join(f'<svg viewBox="0 0 120 84" width="{t}" height="{f(t * 0.7)}" role="img" aria-label="Blink à {t} px">'
                   f'{blink(cils=t >= 40, ep=6 if t >= 40 else 9, etat="ouvert")}</svg>' for t in (24, 48, 96))


def construire_planche():
    with open(os.path.join(ICI, "planche.template.html"), encoding="utf-8") as fh:
        page = fh.read()
    css = ""
    for nom in ("tokens.css", "composants.css", "mouvement.css"):
        with open(os.path.join(SYSTEM, nom), encoding="utf-8") as fh:
            css += f"\n/* ===== system/{nom} ===== */\n" + fh.read()
    W, H, lg = logo("empile", "ciel", True)
    W2, H2, lg2 = logo("horizontal", "ciel", False, petit=True)
    W3, H3, lg3 = logo("horizontal", "lampe", False, petit=True)
    rempl = {
        "{{CSS_SYSTEME}}": css,
        "{{CIEL}}": champ_etoiles(1440, 620, 110, 3, rmin=.8, rmax=2.2, brillantes=5, scintille=.3),
        "{{LOGO_EMPILE}}": f'<svg viewBox="0 0 {f(W)} {f(H)}" role="img" aria-label="Blink Party" class="logo-grand">{lg}</svg>',
        "{{LOGO_HORIZONTAL}}": f'<svg viewBox="0 0 {f(W2)} {f(H2)}" role="img" aria-label="Blink Party, version horizontale" class="logo-h">{lg2}</svg>',
        "{{LOGO_HORIZONTAL_LAMPE}}": f'<svg viewBox="0 0 {f(W3)} {f(H3)}" role="img" aria-label="Blink Party sur fond clair" class="logo-h">{lg3}</svg>',
        "{{LOGO_HUD}}": f'<svg viewBox="0 0 {f(W2)} {f(H2)}" role="img" aria-label="Blink Party" class="hud-logo">{lg2}</svg>',
        "{{BLINK_GRAND}}": f'<svg viewBox="0 0 120 84" role="img" aria-label="Le Blink fait un clin d’œil" class="blink-grand bk--demo">{blink()}</svg>',
        "{{BLINK_OUVERT}}": f'<svg viewBox="0 0 120 84" width="150" role="img" aria-label="Œil ouvert">{blink(etat="ouvert")}</svg>',
        "{{BLINK_FERME}}": f'<svg viewBox="0 0 120 84" width="150" role="img" aria-label="Clin d’œil">{blink(etat="ferme")}</svg>',
        "{{BLINK_TAILLES}}": blink_tailles(),
        "{{BLINK_PETIT}}": f'<svg viewBox="0 0 120 84" width="44" height="31" aria-hidden="true">{blink(etat="ouvert", cils=False, ep=9)}</svg>',
        "{{PIECE}}": f'<svg viewBox="0 0 48 48" width="36" height="36" aria-hidden="true">{piece()}</svg>',
        "{{NUANCIER}}": nuancier(),
        "{{JOUEURS}}": bloc_joueurs(),
        "{{JOUEURS_GRIS}}": bloc_joueurs(56, gris=True),
        "{{CASES}}": bloc_cases(),
        "{{PLATEAU}}": inline(plateau(), "plateau"),
        "{{MIRA}}": f'<svg viewBox="0 0 160 160" width="200" role="img" aria-label="Mira, l’animatrice, fait un clin d’œil" class="mira">{mira()}</svg>',
        "{{DE}}": f'<svg viewBox="0 0 100 100" width="84" height="84" aria-hidden="true">{de(5)}</svg>',
    }
    # pions miniatures pour le classement télé et les téléphones
    for i, a in enumerate(ASTRES):
        rempl[f"{{{{PION{i}}}}}"] = f'<svg viewBox="0 0 120 120" width="60" height="60" aria-hidden="true">{pion(a, JOUEURS[i][1])}</svg>'
        rempl[f"{{{{PIONG{i}}}}}"] = f'<svg viewBox="0 0 120 120" width="72" height="72" aria-hidden="true">{pion(a, JOUEURS[i][1])}</svg>'
    for k, v in rempl.items():
        page = page.replace(k, v)
    reste = [m for m in ("{{",) if m in page]
    if reste:
        raise SystemExit("Marqueur non remplacé dans planche.template.html")
    import typo_fr
    with open(os.path.join(RACINE, "planche.html"), "w", encoding="utf-8") as fh:
        fh.write(typo_fr.html(page))


# ---------------------------------------------------------------------------
# 5. Maquettes des autres écrans (maquettes/ecrans.html)
# ---------------------------------------------------------------------------
def qr_factice(n=29, graine=4):
    """Motif de QR code FACTICE (emplacement) : à remplacer par le vrai code."""
    import random
    rng = random.Random(graine)
    cel = []
    def repere(x0, y0):
        return (f'<rect x="{x0}" y="{y0}" width="7" height="7" fill="#000"/>'
                f'<rect x="{x0 + 1}" y="{y0 + 1}" width="5" height="5" fill="#fff"/>'
                f'<rect x="{x0 + 2}" y="{y0 + 2}" width="3" height="3" fill="#000"/>')
    for y in range(n):
        for x in range(n):
            dans_repere = (x < 8 and y < 8) or (x > n - 9 and y < 8) or (x < 8 and y > n - 9)
            if not dans_repere and rng.random() < 0.48:
                cel.append(f'<rect x="{x}" y="{y}" width="1" height="1" fill="#000"/>')
    corps = (f'<title>Emplacement du QR code (motif factice)</title><rect width="{n}" height="{n}" fill="#fff"/>'
             + "".join(cel) + repere(0, 0) + repere(n - 7, 0) + repere(0, n - 7))
    return f'<svg viewBox="0 0 {n} {n}" shape-rendering="crispEdges" role="img">{corps}</svg>'


def construire_ecrans():
    import re
    with open(os.path.join(ICI, "ecrans.template.html"), encoding="utf-8") as fh:
        page = fh.read()
    css = ""
    for nom in ("tokens.css", "composants.css", "mouvement.css"):
        with open(os.path.join(SYSTEM, nom), encoding="utf-8") as fh:
            css += f"\n/* ===== system/{nom} ===== */\n" + fh.read()
    W, H, lg = logo("empile", "ciel", True)
    Wp, Hp, lgp = logo("horizontal", "ciel", False, petit=True)
    rempl = {
        "{{CSS_SYSTEME}}": css,
        "{{CIEL}}": champ_etoiles(1920, 1080, 120, 21, rmin=1, rmax=3, brillantes=5, scintille=.2, omin=.3, omax=.8),
        "{{LOGO_EMPILE}}": f'<svg viewBox="0 0 {f(W)} {f(H)}" role="img" aria-label="Blink Party" style="width:100%;height:auto">{lg}</svg>',
        "{{LOGO_PETIT}}": f'<svg viewBox="0 0 {f(Wp)} {f(Hp)}" role="img" aria-label="Blink Party" style="width:100%;height:auto">{lgp}</svg>',
        "{{MIRA}}": f'<svg viewBox="0 0 160 160" width="200" height="200" class="mira" role="img" aria-label="Mira">{mira(cligne=False)}</svg>',
        "{{QR}}": qr_factice(),
    }
    for k, v in rempl.items():
        page = page.replace(k, v)

    def p(m):
        i, t, gris = int(m.group(1)), int(m.group(2)), m.group(3) == "g"
        style = ' style="filter:grayscale(1)"' if gris else ""
        return (f'<svg viewBox="0 0 120 120" width="{t}" height="{t}" aria-hidden="true"{style}>'
                f'<g class="pions-vivants" style="--d:{(i * 1.3) % 4:.1f}s;--du:{5 + i * .5:.1f}s">{pion(ASTRES[i], JOUEURS[i][1])}</g></svg>')
    page = re.sub(r"\{\{P(\d)_(\d+)(g?)\}\}", p, page)
    page = re.sub(r"\{\{PIECE_(\d+)\}\}", lambda m: f'<svg viewBox="0 0 48 48" width="{m.group(1)}" height="{m.group(1)}" aria-hidden="true">{piece()}</svg>', page)
    page = re.sub(r"\{\{BLINK_(\d+)\}\}", lambda m: f'<svg viewBox="0 0 120 84" width="{m.group(1)}" height="{round(int(m.group(1)) * .7)}" aria-hidden="true">{blink(etat="ouvert")}</svg>', page)
    if "{{" in page:
        raise SystemExit("Marqueur non remplacé dans ecrans.template.html : " + page[page.index("{{"):page.index("{{") + 30])
    os.makedirs(os.path.join(RACINE, "maquettes"), exist_ok=True)
    import typo_fr
    with open(os.path.join(RACINE, "maquettes", "ecrans.html"), "w", encoding="utf-8") as fh:
        fh.write(typo_fr.html(page))


if __name__ == "__main__":
    ecrire_assets()
    ecrire_tokens_json()
    ecrire("plateau-exemple.svg", plateau())
    if os.path.exists(os.path.join(ICI, "planche.template.html")):
        construire_planche()
    construire_ecrans()
    print("assets, tokens.json et planche.html régénérés")

"""Formes de Blink Party : Blink, logo, pions, cases, Mira, pièce, dé.

Chaque fonction renvoie un fragment SVG (sans enveloppe) dessiné dans une
boîte fixe, pour qu’on puisse l’inclure tel quel dans la planche ou l’écrire
en fichier avec commun.svg().
"""
import math
from commun import *

# ---------------------------------------------------------------------------
# Le Blink : un œil qui fait un clin d’œil. Boîte 120 × 84.
# Ouvert : amande jaune, iris nuit, reflet lampe, trois cils.
# Fermé : paupière en croissant jaune, cils vers le bas (le clin d’œil).
# Les deux états sont toujours présents ; l’animation bascule de l’un à l’autre
# (classes .bk-ouvert / .bk-ferme, voir assets/motion.css).
# ---------------------------------------------------------------------------
BLINK_W, BLINK_H = 120, 84


def blink(contour=NUIT, jaune=BLINK, ep=6, cils=True, etat="anime", reflet=LAMPE):
    cils_haut = (f'<path d="M34 21 L28 8 M60 14 L60 1 M86 21 L92 8" stroke="{contour}" '
                 f'stroke-width="{ep}" stroke-linecap="round" fill="none"/>') if cils else ""
    ouvert = (f'<g class="bk-ouvert">{cils_haut}'
              f'<path d="M8 44 Q60 -6 112 44 Q60 94 8 44Z" fill="{jaune}" stroke="{contour}" '
              f'stroke-width="{ep}" stroke-linejoin="round"/>'
              f'<circle cx="60" cy="44" r="18" fill="{contour}"/>'
              f'<circle cx="67.5" cy="36.5" r="5.5" fill="{reflet}"/></g>')
    cils_bas = (f'<path d="M36 63 L31 76 M60 68 L60 82 M84 63 L89 76" stroke="{contour}" '
                f'stroke-width="{ep}" stroke-linecap="round" fill="none"/>') if cils else ""
    ferme = (f'<g class="bk-ferme">{cils_bas}'
             f'<path d="M8 42 Q60 86 112 42 Q60 46 8 42Z" fill="{jaune}" stroke="{contour}" '
             f'stroke-width="{ep}" stroke-linejoin="round"/></g>')
    if etat == "ouvert":
        return ouvert
    if etat == "ferme":
        return ferme.replace('class="bk-ferme"', 'class="bk-paupiere"', 1)
    return f'<g class="bk">{ouvert}{ferme}</g>'


def blink_svg(taille=120, etat="anime", fond=None, titre="Blink : un œil qui fait un clin d’œil"):
    h = taille * BLINK_H / BLINK_W
    corps = (f'<rect width="{BLINK_W}" height="{BLINK_H}" fill="{fond}"/>' if fond else "") + blink(etat=etat)
    style = ""
    if etat == "anime":
        style = ("<style>.bk-ferme{opacity:0}.bk-ouvert{transform-origin:60px 44px;"
                 "animation:bk-o 3.2s infinite}.bk-ferme{animation:bk-f 3.2s infinite}"
                 "@keyframes bk-o{0%,80%,96%,100%{transform:scaleY(1);opacity:1}"
                 "83%{transform:scaleY(.15);opacity:1}84%,90%{opacity:0}}"
                 "@keyframes bk-f{0%,83%,91%,100%{opacity:0}84%,90%{opacity:1}}"
                 "@media (prefers-reduced-motion:reduce){.bk-ouvert,.bk-ferme{animation:none}}</style>")
    return svg(taille, h, style + corps, titre=titre, vb=f"0 0 {BLINK_W} {BLINK_H}")


# ---------------------------------------------------------------------------
# Logo : « Blink » en Unbounded 800 vectorisé, le point du i remplacé par le
# Blink. « Party » en Unbounded 600, capitales espacées (version empilée) ou
# bas de casse (version horizontale).
# Repères (unités de la police, 1000 par cadratin) : ligne de base 0,
# hauteur d’x 590 (« n » à 800), hampe du « l » 770, fût du « ı » de 52 à 281.
# ---------------------------------------------------------------------------
APPROCHES = {("B", "l"): 10, ("l", "ı"): 84, ("ı", "n"): 74, ("n", "k"): 0}


def _mot_blink(x0, base, e, couleur, approches=None):
    approches = approches or APPROCHES
    p = police(800)
    cmap = p.getBestCmap()
    x = x0
    d = []
    oeil = None
    prec = None
    for c in "Blınk":
        if prec:
            x += approches.get((prec, c), 0) * e
        g = cmap[ord(c)]
        cmd, adv = glyphe_path(800, g, x, base, e)
        d.append(cmd)
        if c == "ı":
            # centre du fût, posé au-dessus de la hauteur d’x
            oeil = (x + (52 + 281) / 2 * e, base - 752 * e)
        x += adv
        prec = c
    largeur = x - x0
    return f'<path d="{"".join(d)}" fill="{couleur}"/>', largeur, oeil


def _oeil_logo(cx, cy, e, contour, jaune, anime=True, ep=7, petit=False):
    # largeur de l’œil : 470 unités (2 fois le fût), 620 sans cils en petit
    s = (620 if petit else 470) * e / BLINK_W
    tx, ty = cx - BLINK_W / 2 * s, cy - 44 * s
    return (f'<g class="logo-oeil" transform="translate({f(tx)} {f(ty)}) scale({f(s)})">'
            f'{blink(contour=contour, jaune=jaune, ep=9 if petit else ep, cils=not petit, etat="anime" if anime else "ouvert", reflet="none" if jaune == "none" else LAMPE)}</g>')


APPROCHES_PETIT = {("B", "l"): 10, ("l", "ı"): 150, ("ı", "n"): 140, ("n", "k"): 0}


def logo(version="empile", theme="ciel", anime=True, petit=False):
    """version : empile | horizontal ; theme : ciel (clair sur fond sombre),
    lampe (sombre sur fond clair), mono (currentColor)."""
    if theme == "ciel":
        txt, contour, jaune = LAMPE, NUIT, BLINK
    elif theme == "lampe":
        txt, contour, jaune = NUIT, NUIT, BLINK
    else:
        txt, contour, jaune = "currentColor", "currentColor", "none"
    e = 0.12
    marge = 40
    corps = []
    if version == "empile":
        base = marge + 940 * e
        mot, W, oeil = _mot_blink(marge, base, e, txt)
        corps.append(mot)
        # PARTY : même largeur que « Blink », capitales espacées
        p6 = police(600)
        cmap = p6.getBestCmap()
        approche = 0.22
        brut = sum(p6["hmtx"][cmap[ord(c)]][0] for c in "PARTY") / 1000
        taille = W / (brut + approche * 4)
        dp, _ = texte_path("PARTY", marge, base + 40 + 0.75 * taille, taille, graisse=600, approche=approche)
        corps.append(f'<path d="{dp}" fill="{txt}"/>')
        corps.append(_oeil_logo(*oeil, e, contour, jaune, anime))
        largeur = W + 2 * marge
        hauteur = base + 40 + 0.75 * taille + marge
    else:
        base = marge + 940 * e
        mot, W, oeil = _mot_blink(marge, base, e, txt, APPROCHES_PETIT if petit else None)
        if petit:
            oeil = (oeil[0], oeil[1] - 30 * e)
        corps.append(mot)
        dp, w2 = texte_path("Party", marge + W + 0.32 * 1000 * e, base, 1000 * e, graisse=500)
        corps.append(f'<path d="{dp}" fill="{txt}"/>')
        corps.append(_oeil_logo(*oeil, e, contour, jaune, anime, petit=petit))
        largeur = W + 0.32 * 1000 * e + w2 + 2 * marge
        hauteur = base + marge + 10
    if theme == "mono":
        corps = [c.replace('fill="none"', 'fill="none"') for c in corps]
    return largeur, hauteur, "".join(corps)


def logo_svg(version="empile", theme="ciel", anime=True, largeur_px=None, petit=False):
    W, H, corps = logo(version, theme, anime, petit)
    style = ""
    if anime:
        style = ("<style>.bk-ferme{opacity:0}.logo-oeil .bk-ouvert{transform-origin:60px 44px;"
                 "animation:bk-o 4.8s 1s infinite}.logo-oeil .bk-ferme{animation:bk-f 4.8s 1s infinite}"
                 "@keyframes bk-o{0%,86%,97%,100%{transform:scaleY(1);opacity:1}"
                 "88%{transform:scaleY(.15);opacity:1}89%,93%{opacity:0}}"
                 "@keyframes bk-f{0%,88%,94%,100%{opacity:0}89%,93%{opacity:1}}"
                 "@media (prefers-reduced-motion:reduce){.logo-oeil *{animation:none!important}}</style>")
    lp = largeur_px or W
    return svg(lp, lp * H / W, style + corps, titre="Blink Party", vb=f"0 0 {f(W)} {f(H)}")


# ---------------------------------------------------------------------------
# Pions : dix petits astres. Boîte 120 × 120, contour nuit de 6.
# Chaque silhouette se reconnaît seule, en gris, à 40 px.
# ---------------------------------------------------------------------------
ASTRES = ["anneau", "croissant", "comete", "caillou", "soleil", "nuage", "satellite", "fusee", "soucoupe", "ballon"]
NOMS_ASTRES = {
    "anneau": "Anneau", "croissant": "Croissant", "comete": "Comète", "caillou": "Caillou",
    "soleil": "Soleil", "nuage": "Nuage", "satellite": "Satellite", "fusee": "Fusée",
    "soucoupe": "Soucoupe", "ballon": "Ballon",
}


def _yeux(pts, r=8.5, ry=10.5, pupille=4.8, regard=(1.2, 1.5)):
    out = []
    for x, y in pts:
        out.append(f'<ellipse cx="{f(x)}" cy="{f(y)}" rx="{r}" ry="{ry}" fill="{LAMPE}" stroke="{NUIT}" stroke-width="3.5"/>'
                   f'<circle cx="{f(x + regard[0])}" cy="{f(y + regard[1])}" r="{pupille}" fill="{NUIT}"/>')
    # paupières (cachées) pour le clignement des pions
    lids = "".join(f'<rect class="paupiere" x="{f(x - r - 2)}" y="{f(y - ry - 2)}" width="{f(2 * r + 4)}" '
                   f'height="{f(2 * ry + 4)}" rx="{r}" fill="currentColor" stroke="{NUIT}" stroke-width="3.5"/>'
                   for x, y in pts)
    return f'<g class="yeux">{"".join(out)}<g class="paupieres">{lids}</g></g>'


def pion(astre, couleur, ep=6):
    C, N = couleur, NUIT
    st = f'stroke="{N}" stroke-width="{ep}" stroke-linejoin="round"'
    if astre == "anneau":
        corps = (f'<ellipse cx="60" cy="66" rx="55" ry="15" transform="rotate(-16 60 66)" fill="none" stroke="{N}" stroke-width="16"/>'
                 f'<ellipse cx="60" cy="66" rx="55" ry="15" transform="rotate(-16 60 66)" fill="none" stroke="{C}" stroke-width="5"/>'
                 f'<circle cx="60" cy="62" r="34" fill="{C}" {st}/>'
                 f'<path d="M7.13 81.16 A55 15 -16 0 0 112.87 50.84" fill="none" stroke="{N}" stroke-width="16" stroke-linecap="round"/>'
                 f'<path d="M7.13 81.16 A55 15 -16 0 0 112.87 50.84" fill="none" stroke="{C}" stroke-width="5" stroke-linecap="round"/>')
        yeux = [(48, 52), (70, 52)]
    elif astre == "croissant":
        corps = f'<path d="M84 14 A50 50 0 1 0 84 110 A70 70 0 0 1 84 14Z" fill="{C}" {st}/>'
        yeux = [(32, 56), (53, 52)]
    elif astre == "comete":
        corps = (f'<path d="M14 14 C40 22 100 36 100 72 C100 92 84 106 66 106 C46 106 32 92 32 72 C32 52 24 32 14 14Z" fill="{C}" {st}/>'
                 f'<path d="M30 16 L46 34 M14 34 L32 46" stroke="{N}" stroke-width="5" stroke-linecap="round"/>')
        yeux = [(56, 72), (77, 70)]
    elif astre == "caillou":
        corps = (f'<path d="M28 38 Q40 18 62 20 Q90 18 100 42 Q110 66 96 88 Q80 106 54 102 Q26 100 18 76 Q12 54 28 38Z" fill="{C}" {st}/>'
                 f'<circle cx="84" cy="82" r="8" fill="{N}" opacity=".22"/><circle cx="36" cy="80" r="5" fill="{N}" opacity=".22"/>'
                 f'<circle cx="80" cy="34" r="4.5" fill="{N}" opacity=".22"/>')
        yeux = [(48, 56), (70, 56)]
    elif astre == "soleil":
        pts = []
        for i in range(16):
            a = math.radians(i * 22.5)
            r = 54 if i % 2 == 0 else 38
            pts.append(f"{f(60 + r * math.sin(a))} {f(62 - r * math.cos(a))}")
        corps = (f'<path d="M{" L".join(pts)}Z" fill="{C}" {st}/>'
                 f'<circle cx="60" cy="62" r="30" fill="{C}" {st}/>')
        yeux = [(49, 58), (71, 58)]
    elif astre == "nuage":
        corps = (f'<path d="M30 92 A20 20 0 0 1 24 54 A26 26 0 0 1 66 34 A22 22 0 0 1 102 60 A16 16 0 0 1 96 92Z" fill="{C}" {st}/>')
        yeux = [(50, 68), (72, 68)]
    elif astre == "satellite":
        corps = (f'<path d="M60 30 L60 14" stroke="{N}" stroke-width="{ep}" stroke-linecap="round"/>'
                 f'<circle cx="60" cy="12" r="7" fill="{C}" {st}/>'
                 f'<path d="M30 62 L16 62 M90 62 L104 62" stroke="{N}" stroke-width="{ep}"/>'
                 f'<rect x="2" y="42" width="18" height="40" rx="3" fill="{C}" {st}/>'
                 f'<rect x="100" y="42" width="18" height="40" rx="3" fill="{C}" {st}/>'
                 f'<path d="M2 62 H20 M100 62 H118" stroke="{N}" stroke-width="3.5"/>'
                 f'<rect x="28" y="32" width="64" height="62" rx="14" fill="{C}" {st}/>')
        yeux = [(50, 60), (70, 60)]
    elif astre == "fusee":
        corps = (f'<path d="M40 78 L22 104 L46 98Z M80 78 L98 104 L74 98Z" fill="{C}" {st}/>'
                 f'<path d="M60 8 C86 30 90 66 82 100 L38 100 C30 66 34 30 60 8Z" fill="{C}" {st}/>'
                 f'<path d="M44 100 L50 112 L56 102 L60 114 L64 102 L70 112 L76 100" fill="none" stroke="{N}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>')
        yeux = [(50, 52), (70, 52)]
    elif astre == "soucoupe":
        corps = (f'<path d="M38 88 L31 108 M82 88 L89 108" stroke="{N}" stroke-width="{ep}" stroke-linecap="round"/>'
                 f'<path d="M28 68 C28 32 40 12 60 12 C80 12 92 32 92 68Z" fill="{C}" {st}/>'
                 f'<path d="M4 76 C14 62 34 57 60 57 C86 57 106 62 116 76 C106 91 86 97 60 97 C34 97 14 91 4 76Z" fill="{C}" {st}/>'
                 f'<circle cx="31" cy="77" r="5" fill="{N}" opacity=".22"/><circle cx="60" cy="79" r="6" fill="{N}" opacity=".22"/>'
                 f'<circle cx="89" cy="77" r="5" fill="{N}" opacity=".22"/>')
        yeux = [(49, 39), (71, 39)]
    elif astre == "ballon":
        corps = (f'<path d="M47 90 L50 101 M73 90 L70 101" stroke="{N}" stroke-width="5" stroke-linecap="round"/>'
                 f'<rect x="45" y="98" width="30" height="18" rx="5" fill="{C}" {st}/>'
                 f'<path d="M60 5 C88 5 105 25 105 48 C105 70 84 80 77 91 L43 91 C36 80 15 70 15 48 C15 25 32 5 60 5Z" fill="{C}" {st}/>'
                 f'<path d="M41 13 C25 30 25 66 47 87 M79 13 C95 30 95 66 73 87" fill="none" stroke="{N}" stroke-width="5" stroke-linecap="round" opacity=".22"/>')
        yeux = [(49, 46), (71, 46)]
    else:
        raise ValueError(astre)
    return f'<g class="pion" style="color:{C}">{corps}{_yeux(yeux)}</g>'


def pion_svg(astre, couleur, nom_couleur, taille=120):
    return svg(taille, taille, pion(astre, couleur),
               titre=f"Pion {NOMS_ASTRES[astre]} {nom_couleur}", vb="0 0 120 120")


# ---------------------------------------------------------------------------
# Cases : boîte 120 × 120. Forme + couleur + symbole : trois indices, pour
# rester lisible en vision des couleurs atypique et à 3 m.
# ---------------------------------------------------------------------------
TYPES_CASES = ["bleue", "rouge", "blink", "boutique", "chaos", "generique"]
NOMS_CASES = {
    "bleue": "Case bleue : on gagne des pièces",
    "rouge": "Case rouge : on perd des pièces",
    "blink": "Case Blink : on peut acheter un Blink en passant",
    "boutique": "La Station : la boutique d’objets",
    "chaos": "Case Chaos : effet au hasard",
    "generique": "Case générique : gabarit des futures cases",
}


def _symbole_sac(cx, cy, c=NUIT):
    """Devanture à auvent festonné (motif du store banne repris d’Aperçu)."""
    x0, y0, w = cx - 26, cy - 24, 52
    bandes = "".join(f'<rect x="{f(x0 + i * w / 4)}" y="{y0}" width="{f(w / 8)}" height="14" fill="{c}"/>' for i in range(4))
    feston = "M{} {}".format(f(x0), y0 + 14) + "".join(
        f" a{f(w / 8)} {f(w / 8)} 0 0 0 {f(w / 4)} 0" for _ in range(4))
    return (f'<rect x="{x0}" y="{y0}" width="{w}" height="14" fill="none" stroke="{c}" stroke-width="4"/>{bandes}'
            f'<path d="{feston}" fill="{c}"/>'
            f'<rect x="{x0 + 4}" y="{y0 + 28}" width="{w - 8}" height="22" rx="3" fill="none" stroke="{c}" stroke-width="5"/>'
            f'<rect x="{cx - 6}" y="{y0 + 34}" width="12" height="16" fill="{c}"/>')


def _spirale(cx, cy, c=NUIT):
    pts = []
    for i in range(0, 150):
        t = i / 149 * 2.6 * 2 * math.pi
        r = 3 + t * 2.15
        pts.append(f"{f(cx + r * math.cos(t))} {f(cy + r * math.sin(t))}")
    return f'<path d="M{" L".join(pts)}" fill="none" stroke="{c}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>'


def case(type_):
    N = NUIT
    st = f'stroke="{N}" stroke-width="6" stroke-linejoin="round"'
    if type_ == "bleue":
        return (f'<circle cx="60" cy="60" r="44" fill="{CASE_BLEUE}" {st}/>'
                f'<circle cx="60" cy="60" r="35" fill="none" stroke="#A9C9FF" stroke-width="4"/>'
                f'<path d="M60 42 V78 M42 60 H78" stroke="{N}" stroke-width="11" stroke-linecap="round"/>')
    if type_ == "rouge":
        return (f'<circle cx="60" cy="60" r="44" fill="{CASE_ROUGE}" {st}/>'
                f'<circle cx="60" cy="60" r="35" fill="none" stroke="#FFB4A3" stroke-width="4"/>'
                f'<path d="M42 60 H78" stroke="{N}" stroke-width="11" stroke-linecap="round"/>')
    if type_ == "blink":
        rais = "".join(
            f'<path d="M{f(60 + 54 * math.sin(math.radians(a)))} {f(60 - 54 * math.cos(math.radians(a)))} '
            f'L{f(60 + 62 * math.sin(math.radians(a)))} {f(60 - 62 * math.cos(math.radians(a)))}" '
            f'stroke="{BLINK}" stroke-width="5" stroke-linecap="round"/>' for a in range(0, 360, 45))
        s = 70 / BLINK_W
        return (f'<g class="case-rais">{rais}</g><circle cx="60" cy="60" r="48" fill="{BLINK}" {st}/>'
                f'<g transform="translate({f(60 - 35)} {f(60 - 44 * s)}) scale({f(s)})">{blink(ep=7)}</g>')
    if type_ == "boutique":
        return (f'<rect x="16" y="16" width="88" height="88" rx="20" fill="{BOUTIQUE}" {st}/>'
                f'<rect x="24" y="24" width="72" height="72" rx="14" fill="none" stroke="#A6F0D4" stroke-width="4"/>'
                + _symbole_sac(60, 62))
    if type_ == "chaos":
        pts = []
        for i in range(24):
            a = math.radians(i * 15)
            r = 48 if i % 2 == 0 else 41
            pts.append((60 + r * math.sin(a), 60 - r * math.cos(a)))
        d = f"M{f(pts[0][0])} {f(pts[0][1])}" + "".join(
            f" Q{f(pts[i][0])} {f(pts[i][1])} {f((pts[i][0] + pts[(i + 1) % 24][0]) / 2)} {f((pts[i][1] + pts[(i + 1) % 24][1]) / 2)}"
            for i in range(24)) + "Z"
        return f'<path d="{d}" fill="{CHAOS}" {st}/>' + _spirale(60, 60)
    if type_ == "generique":
        pts = " ".join(f"{f(60 + 47 * math.cos(math.radians(a)))},{f(60 + 47 * math.sin(math.radians(a)))}" for a in range(30, 390, 60))
        return (f'<polygon points="{pts}" fill="{GENERIQUE}" {st}/>'
                f'<circle cx="60" cy="60" r="24" fill="none" stroke="{N}" stroke-width="4" stroke-dasharray="6 7"/>'
                f'<text x="60" y="62" text-anchor="middle" dominant-baseline="middle" font-family="Unbounded, sans-serif" '
                f'font-weight="800" font-size="26" fill="{N}">?</text>')
    raise ValueError(type_)


def case_svg(type_, taille=120):
    return svg(taille, taille, case(type_), titre=NOMS_CASES[type_], vb="0 0 120 120")


# ---------------------------------------------------------------------------
# Mira, l’animatrice : une étoile variable (Mira Ceti existe vraiment, son éclat
# varie sur environ 332 jours). Disque lampe, couronne à huit rais inégaux
# reprise de l’étoile d’Aperçu. Boîte 160 × 160.
# ---------------------------------------------------------------------------
def mira(cligne=True):
    couronne = etoile_path(80, 82, 64, **FORME_APERCU)
    oeil_d = ('<g class="mira-oeil-d"><circle cx="96" cy="76" r="7" fill="#0E1652"/></g>'
              '<path class="mira-clin" d="M88 77 Q96 70 104 77" fill="none" stroke="#0E1652" stroke-width="5" stroke-linecap="round"/>')
    return (f'<g class="mira-couronne"><path d="{couronne}" fill="#FFE9A8" stroke="{NUIT}" stroke-width="5" stroke-linejoin="round"/></g>'
            f'<circle cx="80" cy="82" r="40" fill="{LAMPE}" stroke="{NUIT}" stroke-width="5"/>'
            f'<circle cx="58" cy="94" r="7" fill="#F7699F" opacity=".55"/><circle cx="104" cy="94" r="7" fill="#F7699F" opacity=".55"/>'
            f'<circle cx="64" cy="76" r="7" fill="{NUIT}"/><circle cx="66.5" cy="73.5" r="2.2" fill="{LAMPE}"/>'
            + (oeil_d if cligne else '<circle cx="96" cy="76" r="7" fill="#0E1652"/>') +
            f'<path d="M66 96 Q80 108 94 96" fill="none" stroke="{NUIT}" stroke-width="5" stroke-linecap="round"/>')


# ---------------------------------------------------------------------------
# Pièce (argent lunaire, jamais jaune) et dé. Boîtes 48 × 48 et 100 × 100.
# ---------------------------------------------------------------------------
def piece(cx=24, cy=24, r=20):
    return (f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{ARGENT}" stroke="{NUIT}" stroke-width="{f(r * 0.2)}"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{f(r * 0.66)}" fill="none" stroke="{ARGENT_FONCE}" stroke-width="{f(r * 0.12)}"/>'
            f'<path d="{etoile_path(cx, cy, r * 0.42, **FORME_APERCU)}" fill="{ARGENT_FONCE}"/>')


def de(valeur=5):
    pos = {1: [(50, 50)], 2: [(30, 30), (70, 70)], 3: [(28, 28), (50, 50), (72, 72)],
           4: [(30, 30), (70, 30), (30, 70), (70, 70)], 5: [(28, 28), (72, 28), (50, 50), (28, 72), (72, 72)],
           6: [(30, 26), (70, 26), (30, 50), (70, 50), (30, 74), (70, 74)]}
    corps = f'<rect x="6" y="6" width="88" height="88" rx="20" fill="{LAMPE}" stroke="{NUIT}" stroke-width="6"/>'
    if valeur in pos:
        corps += "".join(f'<circle cx="{x}" cy="{y}" r="8.5" fill="{NUIT}"/>' for x, y in pos[valeur])
    else:
        corps += (f'<text x="50" y="53" text-anchor="middle" dominant-baseline="middle" font-family="Unbounded, sans-serif" '
                  f'font-weight="800" font-size="46" fill="{NUIT}">{valeur}</text>')
    return corps

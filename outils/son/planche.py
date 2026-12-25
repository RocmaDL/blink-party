"""Page d’écoute locale : chaque son avant et après, et une partie simulée où la musique suit le jeu."""
from __future__ import annotations

import html
import subprocess
from pathlib import Path

import numpy as np

from mesurer import decoder
from synth import SR

AVANT = "v2"  # version précédente, gardée à côté pour comparer
ORDRE = (("musique", "Musiques"), ("ambiance", "Ambiance"), ("effet", "Effets de jeu"), ("interface", "Interface et déplacements"))

# partie simulée : (mesure, quartier) puis (mesure, temps, son)
QUARTIERS = ((3, "potager"), (15, "port"), (27, "observatoire"), (39, "verger"))
FIN_QUARTIERS, TENSION, FIN = 51, 49, 65
SONS = [(1, 0, "annonce_tour"), (5, 0, "tour_joueur"), (6, 0, "de_roule"), (6, 1.8, "de_stop"),
        *[(7, .7 * k, f"saut_case_{k % 4 + 1}") for k in range(5)], (8, 0, "case_bleue"), (18, 0, "blink_apparait"), (19, 0, "blink_achat"),
        (24, 0, "station_ouvre"), (25, 2, "achat_objet"), (31, 0, "case_chaos"), (35, 0, "blink_vol"), (43, 0, "case_rouge"),
        (46, 0, "case_cadeau"), (49, 0, "annonce_tour"), (55, 0, "piege"), (59, 0, "blink_achat")]


def partie_simulee(sortie: Path, m: dict) -> list[tuple[float, str]]:
    """Mélange exact de ce que joue `sons.gd` : volumes du manifeste, couches posées à la mesure, baisses sous les effets."""
    mp = m["musique_plateau"]
    mes = int(round(mp["mesure_s"] * SR))
    n = FIN * mes
    t = np.arange(n) / SR
    boucler = lambda x: np.tile(x, (1, n // x.shape[1] + 1))[:, :n]
    rampe = lambda a, b: np.clip((np.arange(n) - a) / max(b - a, 1), 0, 1)
    son = lambda cle: decoder(sortie / m[cle]["fichier"]) * m[cle]["volume"]
    mus = boucler(son("musique_plateau")) * rampe(0, 1.2 * SR)
    for i, (b, nom) in enumerate(QUARTIERS):
        fin = QUARTIERS[i + 1][0] if i + 1 < len(QUARTIERS) else FIN_QUARTIERS
        mus += boucler(son(mp["couches"][nom])) * rampe(b * mes, (b + 1) * mes) * (1 - rampe(fin * mes, (fin + 1) * mes))
    mus += boucler(son(mp["couches"]["tension"])) * rampe(TENSION * mes, (TENSION + 1) * mes)
    eff, baisse = np.zeros((2, n)), np.zeros(n)
    for b, temps, cle in SONS:
        x, i = son(cle), int(b * mes + temps * mes / 4)
        k = min(x.shape[1], n - i)
        eff[:, i:i + k] += x[:, :k]
        db, d = m[cle].get("baisse_db", 0), m[cle]["duree_s"]
        if db:
            u = t - i / SR
            g = np.where(u < 0, 0, np.where(u < d, 1 - np.exp(-np.maximum(u, 0) / 0.05), np.exp(-np.maximum(u - d, 0) / 0.35)))
            baisse = np.maximum(baisse, db * g)
    y = (mus * 10 ** (-baisse / 20) + eff + boucler(son("ambiance_plateau"))) * (1 - rampe(n - 3 * SR, n))
    brut = np.ascontiguousarray(y.T.astype("<f4")).tobytes()
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "libvorbis",
                    "-q:a", "3", "-fflags", "+bitexact", "-flags:a", "+bitexact", str(sortie / "partie_simulee.oga")], input=brut, check=True)
    s = mes / SR
    noms = {"potager": "Potager", "port": "Port", "observatoire": "Observatoire", "verger": "Verger"}
    return [(0.0, "Thème seul"), *[(b * s, noms[q]) for b, q in QUARTIERS], (TENSION * s, "Deux derniers tours")]


STYLE = """
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0 auto;padding:32px 24px 96px;max-width:1240px;background:#0E1652;color:#FFF3D6;font:400 17px/1.5 "Atkinson Hyperlegible Next",system-ui,sans-serif}
h1,h2,h3{font-family:Unbounded,system-ui,sans-serif;font-weight:700;line-height:1.08;letter-spacing:-.02em;text-wrap:balance;margin:0}
h1{font-size:40px}h2{font-size:24px;margin:64px 0 8px}
p{max-width:68ch;margin:12px 0;color:#B9C2F0}
.partie{background:#1C2A86;border-radius:22px;padding:24px;margin-top:32px}
.partie h2{margin:0 0 4px}
.reperes{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
button{min-height:48px;padding:0 16px;border:3px solid #6D78C8;border-radius:16px;background:#0E1652;color:#FFF3D6;font-family:inherit;font-size:17px;font-weight:700;line-height:1;cursor:pointer}
button:hover{border-color:#B9C2F0}button:focus-visible{outline:3px solid #FFF3D6;outline-offset:2px}
.son{display:grid;grid-template-columns:minmax(200px,1fr) 2fr 2fr;gap:8px 24px;padding:20px 0;border-top:1px solid #6D78C8;align-items:start}
.son h3{font:700 17px/1.3 "Atkinson Hyperlegible Next",system-ui,sans-serif;letter-spacing:0;overflow-wrap:anywhere}
.son p{font-size:15px;margin:4px 0 0}
.v b{display:block}.v small{color:#B9C2F0;font-size:15px}
audio{width:100%;display:block;margin:4px 0}
img{display:block;width:100%;height:auto;border-radius:8px;margin-top:8px}
@media(max-width:860px){.son{grid-template-columns:1fr}h1{font-size:28px}}
"""


def _nombre(v: float, d=0) -> str:
    return f"{v:.{d}f}".replace(".", ",")


def ecrire_planche(sortie: Path, m: dict):
    reperes = partie_simulee(sortie, m) if "musique_plateau" in m else []
    h = ["<!doctype html>", '<html lang="fr"><head><meta charset="utf-8">',
         '<meta name="viewport" content="width=device-width,initial-scale=1">', "<title>Blink Party : les sons, avant et après</title>",
         '<link rel="stylesheet" href="../direction-artistique/system/polices.css">', f"<style>{STYLE}</style></head><body>",
         "<h1>Les sons, avant et après</h1>",
         "<p>« Avant » est la version jouée jusqu’au 22 décembre, « Après » la nouvelle. Les thèmes sont les mêmes. Les musiques "
         "sont réglées à la même sonie, la plus forte ne gagne donc pas d’office.</p>"]
    if reperes:
        h.append('<section class="partie"><h2>Une partie simulée</h2>'
                 "<p>Près de trois minutes de musique du plateau, comme le jeu la joue : une couche par quartier, la tension des deux derniers tours, "
                 "et la musique qui baisse sous les sons importants.</p>"
                 '<audio id="partie" controls preload="none" src="partie_simulee.oga"></audio><div class="reperes">'
                 + "".join(f'<button type="button" data-t="{t:.2f}">{html.escape(nom)}</button>' for t, nom in reperes) + "</div></section>")
    for cat, titre in ORDRE:
        h.append(f"<h2>{titre}</h2>")
        for cle, e in m.items():
            if e["categorie"] != cat:
                continue
            tour = " loop" if e["boucle"] else ""

            def colonne(nom, dossier):
                f = sortie / dossier / e["fichier"]
                if not f.exists():
                    return f'<div class="v"><b>{nom}</b><small>N’existait pas.</small></div>'
                d = decoder(f).shape[1] / SR
                img = sortie / dossier / "spectrogrammes" / f"{cle}.png"
                vue = (f'<img loading="lazy" src="{img.relative_to(sortie)}" alt="Spectrogramme de {cle}, {nom.lower()}">'
                       if img.exists() and cat in ("musique", "ambiance") else "")
                return (f'<div class="v"><b>{nom}</b><audio controls preload="none"{tour} src="{f.relative_to(sortie)}"></audio>'
                        f"<small>{_nombre(d, 1)} s, {_nombre(f.stat().st_size / 1000)} ko</small>{vue}</div>")
            h.append(f'<div class="son"><div><h3>{cle}</h3><p>{html.escape(e["usage"])}</p></div>{colonne("Avant", AVANT)}{colonne("Après", ".")}</div>')
    h.append("""<script>
const lecteurs = [...document.querySelectorAll('audio')], partie = document.getElementById('partie');
for (const a of lecteurs) a.addEventListener('play', () => lecteurs.forEach((b) => b !== a && b.pause()));
document.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => { partie.currentTime = Number(b.dataset.t); partie.play(); }));
</script></body></html>""")
    (sortie / "ecouter.html").write_text("\n".join(h) + "\n", encoding="utf-8")

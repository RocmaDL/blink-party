#!/usr/bin/env python3
"""Génère tout le sound design de Blink Party.

    python3 outils/son/generer.py            # sons + manifeste + planche + copies
    python3 outils/son/generer.py --sortie /tmp/essai --sans-copies --sans-images

Tout est synthétisé (numpy), sans échantillon tiers ; la graine de chaque son
dépend de son nom, donc les PCM produits sont identiques d’une exécution à l’autre.
"""
from __future__ import annotations

import argparse
import html
import json
import shutil
import subprocess
import sys
import wave
import zlib
from pathlib import Path

import numpy as np

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))

import effets as fx  # noqa: E402
import musiques as mu  # noqa: E402
import synth  # noqa: E402
from master import ebur, energie_hf, masteriser  # noqa: E402
from synth import SR, db  # noqa: E402

RACINE = ICI.parents[1]
SORTIE = RACINE / "assets-son"
COPIES = [RACINE / "apps/plateau-godot/assets/son", RACINE / "apps/web/public/son"]

RMS_CIBLE_DB = -20.0  # (ancien réglage v1, plus utilisé)
# réverbération : échelle de durée et de présence par catégorie (interface quasi sec)
REVERB = {"interface": {"t60": 0.4, "wet": 0.3}, "effet": {"t60": 0.6, "wet": 0.6},
          "musique": {"t60": 0.6, "wet": 0.6}, "ambiance": {"t60": 0.8, "wet": 0.8}}
SPECTROS = ["clic", "saut_case_1", "pret", "case_bleue", "a_toi", "blink_apparait",
            "musique_plateau", "musique_lobby", "ambiance_plateau", "musique_podium",
            "podium_fanfare"]


def S(cle, fn, cat, usage, volume=1.0, boucle=False, rms=RMS_CIBLE_DB, variantes=None):
    return dict(cle=cle, fn=fn, cat=cat, usage=usage, volume=volume, boucle=boucle,
                rms=rms, variantes=variantes or [])


def catalogue():
    c = [
        S("clic", fx.clic, "interface", "Appui sur un bouton ou une carte (téléphone et télé)."),
        S("clic_retour", fx.clic_retour, "interface", "Retour, annulation, fermeture d’un panneau.", 0.9),
        S("rejoindre", fx.rejoindre, "interface", "Un joueur entre dans le lobby (son générique)."),
    ]
    for i in range(8):
        c.append(S(f"rejoindre_{i + 1}", fx.rejoindre_astre(i), "interface",
                   f"Embarquement de l’astre n° {i + 1} : une note de la gamme, de do à mi aigu."))
    c += [
        S("pret", fx.pret, "interface", "Un joueur se déclare prêt : petit arpège montant."),
        S("de_roule", fx.de_roule, "effet", "Le dé roule (cliquetis de bois qui ralentit), 1,1 s, dans la fenêtre du dé."),
        S("de_stop", fx.de_stop, "interface", "Le dé s’immobilise : « toc » de bois et petite cloche."),
    ]
    c.append(S("saut_case", fx.saut_case_n(0), "interface",
               "Un saut de case (0,40 s, tient dans les 0,45 s du rythme). Utiliser de préférence "
               "saut_case_1 à saut_case_4 selon le numéro du pas.",
               variantes=[f"saut_case_{i}" for i in range(1, 5)]))
    for i in range(1, 5):
        c.append(S(f"saut_case_{i}", fx.saut_case_n(i), "interface",
                   f"Saut de case, variante {i}/4 : hauteur montante (do, ré, mi, sol)."))
    c.append(S("compteur_tic", fx.compteur_tic_n(0), "interface",
               "Tic de bois léger pendant qu’un compteur de pièces ou d’étoiles défile.",
               variantes=[f"compteur_tic_{i}" for i in range(1, 4)]))
    for i in range(1, 4):
        c.append(S(f"compteur_tic_{i}", fx.compteur_tic_n(i), "interface",
                   f"Tic de compteur, variante {i}/3 (hauteur légèrement différente)."))
    c += [
        S("case_bleue", fx.case_bleue, "effet", "Case bleue, gain : deux notes montantes et un tintement de pièces."),
        S("case_rouge", fx.case_rouge, "effet", "Case rouge, perte : deux notes descendantes et un « bloup »."),
        S("case_chaos", fx.case_chaos, "effet", "Case Chaos : roulement de petits tambours qui accélère, puis ressort."),
        S("case_cadeau", fx.case_cadeau, "effet", "Case cadeau : cascade de cloches scintillantes."),
        S("blink_apparait", fx.blink_apparait, "effet", "Le Blink apparaît : « tink » cristallin puis « pop » sourd."),
        S("blink_achat", fx.blink_achat, "effet", "Achat d’un Blink : arpège de cloches, « tink » et « pop »."),
        S("blink_vol", fx.blink_vol, "effet", "Vol de pièces : sifflet à coulisse puis pièces qui tombent une à une."),
        S("blink_filant", fx.blink_filant, "effet", "Blink filant : traînée scintillante qui descend et « pop »."),
        S("station_ouvre", fx.station_ouvre, "effet", "La Station s’ouvre : souffle de sas et accord de cloches."),
        S("achat_objet", fx.achat_objet, "effet", "Achat d’un objet à la Station : deux notes de marimba et pièces."),
        S("objet_utilise", fx.objet_utilise, "effet", "Utilisation d’un objet : balayage magique et étincelles."),
        S("piege", fx.piege, "effet", "Piège déclenché : notes de travers et « bwomp » grave."),
        S("tour_joueur", fx.tour_joueur, "interface", "Début de tour d’un joueur (discret) : deux notes douces.", 0.6),
        S("a_toi", fx.a_toi, "interface", "C’est ton tour (téléphone du joueur actif, aussi sur la télé) : "
          "signature sol – do – mi à l’octave, reconnaissable tout de suite."),
        S("annonce_tour", fx.annonce_tour, "effet", "Annonce du tour sur la télé : souffle et accord qui s’ouvre."),
        S("transition", fx.transition, "effet", "Transition paupières : souffle qui se ferme, clic doux dans le noir."),
        S("mini_jeu_intro", fx.mini_jeu_intro, "effet", "Entrée en mini-jeu : montée de marimba et accord sec."),
        S("mini_jeu_fin", fx.mini_jeu_fin, "effet", "Fin d’un mini-jeu : trois notes qui retombent sur un accord de résolution."),
        S("victoire_manche", fx.victoire_manche, "effet", "Résultat d’une manche : arpège de marimba et accord chaleureux."),
        S("podium_fanfare", fx.podium_fanfare, "effet", "Étoile de la soirée : fanfare douce, sans trompettes.", 0.9),
        S("erreur_douce", fx.erreur_douce, "interface", "Action refusée : deux notes voilées qui descendent.", 0.9),
        S("notification", fx.notification, "interface", "Notification (message de Mira, événement) : deux cloches."),
        S("minuteur_fin", fx.minuteur_fin, "effet", "Trois dernières secondes d’un minuteur : tic-tac qui accélère puis « pop »."),
        S("ambiance_plateau", mu.ambiance_plateau, "ambiance", "Nappe de nuit d’été sous le plateau (boucle de 32 s).",
          0.3, True, -26.0),
        S("musique_lobby", mu.musique_lobby, "musique", "Musique du lobby : marimba enjoué, 108 bpm (boucle).",
          0.5, True),
        S("musique_plateau", mu.musique_plateau, "musique", "Musique du plateau : piano électrique et cloches, "
          "92 bpm, discrète (boucle). Jouer à 40 % des effets.", 0.4, True),
        S("musique_podium", mu.musique_podium, "musique", "Musique de l’écran de fin (une seule lecture, finit sur un accord tenu).", 0.7),
    ]
    return c


def rendre(entree):
    rng = np.random.default_rng(zlib.crc32(entree["cle"].encode()))
    synth.REV.update(REVERB[entree["cat"]])
    brut = entree["fn"](rng)
    return masteriser(brut, entree["cat"], entree["boucle"])


def encoder_ogg(x, ogg: Path):
    """PCM flottant 48 kHz stéréo -> Vorbis qualité 6 (environ 192 kb/s)."""
    brut = np.ascontiguousarray(x.T.astype("<f4")).tobytes()
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2",
                    "-i", "-", "-c:a", "libvorbis", "-q:a", "6", "-ar", str(SR), "-map_metadata", "-1",
                    "-fflags", "+bitexact", "-flags:a", "+bitexact", str(ogg)],
                   input=brut, check=True)


def spectrogramme(ogg: Path, png: Path):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(ogg), "-lavfi",
                    "showspectrumpic=s=900x260:legend=0:scale=log:color=fire", str(png)], check=True)


def planche(sortie: Path, manifeste: dict, spectros: set):
    """Planche d’écoute A/B : version 1 (assets-son/v1) contre version 2 pour chaque son."""
    v1 = sortie / "v1"
    ordre = [("interface", "Sons d’interface et de déplacement"), ("effet", "Effets de jeu"),
             ("musique", "Musiques"), ("ambiance", "Ambiance")]
    h = ["""<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Blink Party : comparer les sons (A/B)</title>
<style>
:root{color-scheme:dark}
body{margin:0;background:#0b1233;color:#eef1ff;font:16px/1.5 system-ui,sans-serif;padding:24px;max-width:1100px;margin-inline:auto}
h1{font-size:28px;margin:0 0 4px}h2{margin:36px 0 8px;font-size:20px;color:#ffd166}
p.note{color:#b9c2f0;margin:0 0 12px}
.son{display:grid;grid-template-columns:200px 1fr 1fr;gap:6px 16px;padding:12px 0;border-top:1px solid #26306b}
.son code{font-size:15px;color:#9be7ff}.son small{color:#9aa6dd}
.v b{display:block;color:#ffd166;font-weight:600}.v.v1 b{color:#b9c2f0}
audio{width:100%}img{max-width:100%;border-radius:6px;margin-top:6px}
button{background:#ffd166;border:0;border-radius:8px;padding:8px 14px;font:inherit;cursor:pointer}
.sticky{position:sticky;top:0;background:#0b1233;padding:10px 0;z-index:2}
@media(max-width:800px){.son{grid-template-columns:1fr}}
</style></head><body>
<div class="sticky"><h1>Blink Party : comparer les sons (A/B)</h1>
<p class="note">Version 1 : première génération. Version 2 : même musique, même timbres, production et mixage repris
(sans repliement, bas-médiums dégagés, réverbération plus courte, loudness mesurée en LUFS). Sons synthétisés, aucun échantillon tiers.</p>
<button onclick="document.querySelectorAll('audio').forEach(a=>a.pause())">Tout arrêter</button></div>"""]
    for cat, titre in ordre:
        h.append(f"<h2>{titre}</h2>")
        for cle, e in manifeste.items():
            if e["categorie"] != cat:
                continue
            boucle = " loop" if e["boucle"] else ""

            def col(etiq, dossier, classe, png):
                img = (f'<img src="{png}/{cle}.png" alt="Spectrogramme {etiq} de {cle}">'
                       if (cle in spectros and png) else "")
                return (f'<div class="v {classe}"><b>{etiq}</b><audio controls preload="none"{boucle} '
                        f'src="{dossier}{e["fichier"]}"></audio>{img}</div>')
            a = col("Version 1", "v1/", "v1", "v1/spectrogrammes") if (v1 / e["fichier"]).exists() else "<div></div>"
            h.append(f'<div class="son"><div><code>{cle}</code><br><small>{e["duree_s"]:.2f} s'
                     f'{" · boucle" if e["boucle"] else ""} · volume {e["volume"]}</small><br>'
                     f'<small>{html.escape(e["usage"])}</small></div>{a}'
                     f'{col("Version 2", "", "v2", "spectrogrammes")}</div>')
    h.append("</body></html>")
    (sortie / "ecouter.html").write_text("\n".join(h), encoding="utf-8")


def generer(sortie: Path = SORTIE, copies=True, images=True, verbeux=True) -> dict:
    sortie.mkdir(parents=True, exist_ok=True)
    for f in sortie.glob("*.ogg"):
        f.unlink()
    manifeste = {}
    if True:
        for e in catalogue():
            x = rendre(e)
            encoder_ogg(x, sortie / f"{e['cle']}.ogg")
            manifeste[e["cle"]] = {
                "fichier": f"{e['cle']}.ogg", "duree_s": round(x.shape[1] / SR, 3),
                "boucle": e["boucle"], "volume": e["volume"], "usage": e["usage"],
                "categorie": e["cat"], **({"variantes": e["variantes"]} if e["variantes"] else {}),
            }
            if verbeux:
                i, tp = ebur(x)
                print(f"{e['cle']:<18} {x.shape[1] / SR:6.2f} s  {i:6.1f} LUFS  {tp:5.1f} dBTP  "
                      f"HF16k {energie_hf(x):6.1f} dB", flush=True)
    (sortie / "manifeste.json").write_text(
        json.dumps(manifeste, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if images:
        d = sortie / "spectrogrammes"
        d.mkdir(exist_ok=True)
        for cle in SPECTROS:
            spectrogramme(sortie / f"{cle}.ogg", d / f"{cle}.png")
        planche(sortie, manifeste, set(SPECTROS))
    if copies:
        for dest in COPIES:
            dest.mkdir(parents=True, exist_ok=True)
            for f in dest.glob("*.ogg"):
                f.unlink()
            for f in sortie.glob("*.ogg"):
                shutil.copy2(f, dest / f.name)
            shutil.copy2(sortie / "manifeste.json", dest / "manifeste.json")
    return manifeste


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--sortie", type=Path, default=SORTIE)
    ap.add_argument("--sans-copies", action="store_true")
    ap.add_argument("--sans-images", action="store_true")
    a = ap.parse_args()
    generer(a.sortie, not a.sans_copies, not a.sans_images)

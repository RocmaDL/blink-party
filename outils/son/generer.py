#!/usr/bin/env python3
"""Génère tout le sound design de Blink Party.

    python3 outils/son/generer.py                          # sons + manifeste + planche + copies
    python3 outils/son/generer.py --seulement musique_lobby,clic   # refait ces sons, garde les autres
    python3 outils/son/generer.py --sortie /tmp/essai --sans-copies --sans-images

Tout est synthétisé (numpy), sauf une dizaine de vrais bruits en CC0 pour la bombe (`echantillons/`) ; la graine de
chaque son dépend de son nom, donc les PCM produits sont identiques d’une exécution à l’autre.
"""
from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import zlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))

import danger as dg  # noqa: E402
import effets as fx  # noqa: E402
import musiques as mu  # noqa: E402
import synth  # noqa: E402
from planche import AVANT, ecrire_planche  # noqa: E402
from master import ebur, masteriser, masteriser_musique  # noqa: E402
from synth import SR  # noqa: E402

RACINE = ICI.parents[1]
SORTIE = RACINE / "assets-son"
COPIES = [RACINE / "apps/plateau-godot/assets/son", RACINE / "apps/web/public/son"]

# réverbération : échelle de durée et de présence par catégorie (interface quasi sec)
REVERB = {"interface": {"t60": 0.4, "wet": 0.3}, "effet": {"t60": 0.6, "wet": 0.6},
          "musique": {"t60": 0.6, "wet": 0.6}, "ambiance": {"t60": 0.8, "wet": 0.8}}
SPECTROS = ["clic", "pret", "saut_case_1", "case_bleue", "a_toi", "blink_apparait", "blink_achat", "podium_fanfare",
            "musique_plateau", "musique_lobby", "musique_compte_juste", "musique_podium", "ambiance_plateau",
            "couche_potager", "couche_verger", "couche_port", "couche_observatoire", "couche_tension"]
# un son d’au plus cette durée est encodé en mono : moitié moins lourd et moitié moins long à décoder
MONO_MAX_S = 1.2
# jamais jouées par le plateau Godot, et lourdes : on ne les y copie pas
SEULEMENT_PAGE = {"musique_lobby", "musique_compte_juste"}
# les sons de la bombe (« bombe_… ») ne se jouent que dans la page
BOMBE = "bombe_"


def seulement_page(cle: str) -> bool:
    return cle in SEULEMENT_PAGE or cle.startswith(BOMBE)


def S(cle, fn, cat, usage, volume=1.0, boucle=False, variantes=None, lufs=None, q=None, baisse=0, plateau=True, **plus):
    """Une entrée du catalogue. `baisse` : décibels retirés à la musique pendant ce son. `plateau` : le jeu Godot peut le
    jouer (il le prépare dès le lobby). `plus` : champs ajoutés tels quels au manifeste."""
    if baisse:
        plus["baisse_db"] = baisse
    if not plateau:
        plus["plateau"] = False
    return dict(cle=cle, fn=fn, cat=cat, usage=usage, volume=volume, boucle=boucle, variantes=variantes or [],
                lufs=lufs, q=q, plus=plus)


MESURE = 4 * mu.TEMPS_PLATEAU / SR  # 2,6 s, un nombre entier d’échantillons


def catalogue():
    c = [
        S("clic", fx.clic, "interface", "Appui sur un bouton ou une carte (téléphone et télé).", plateau=False),
        S("clic_retour", fx.clic_retour, "interface", "Retour, annulation, fermeture d’un panneau.", 0.9, plateau=False),
        S("rejoindre", fx.rejoindre, "interface", "Un joueur entre dans le lobby (son générique).", plateau=False),
    ]
    for i in range(8):
        c.append(S(f"rejoindre_{i + 1}", fx.rejoindre_astre(i), "interface",
                   f"Embarquement de l’astre n° {i + 1} : une note de la gamme, de do à mi aigu."))
    c += [
        S("pret", fx.pret, "interface", "Un joueur se déclare prêt : petit arpège montant.", plateau=False),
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
        S("case_chaos", fx.case_chaos, "effet", "Case Chaos : roulement de petits tambours qui accélère, puis ressort.", baisse=6),
        S("case_cadeau", fx.case_cadeau, "effet", "Case cadeau : cascade de cloches scintillantes.", baisse=4),
        S("blink_apparait", fx.blink_apparait, "effet", "Le Blink apparaît : « tink » cristallin puis « pop » sourd.", baisse=4),
        S("blink_achat", fx.blink_achat, "effet", "Achat d’un Blink : arpège de cloches, « tink » et « pop ».", baisse=7),
        S("blink_vol", fx.blink_vol, "effet", "Vol de pièces : sifflet à coulisse puis pièces qui tombent une à une.", baisse=7),
        S("blink_filant", fx.blink_filant, "effet", "Blink filant : traînée scintillante qui descend et « pop ».", baisse=6),
        S("station_ouvre", fx.station_ouvre, "effet", "La Station s’ouvre : souffle de sas et accord de cloches.", baisse=4),
        S("achat_objet", fx.achat_objet, "effet", "Achat d’un objet à la Station : deux notes de marimba et pièces."),
        S("objet_utilise", fx.objet_utilise, "effet", "Utilisation d’un objet : balayage magique et étincelles.", baisse=4),
        S("piege", fx.piege, "effet", "Piège déclenché : notes de travers et « bwomp » grave.", baisse=5),
        S("tour_joueur", fx.tour_joueur, "interface", "Début de tour d’un joueur (discret) : deux notes douces.", 0.6),
        S("a_toi", fx.a_toi, "interface", "C’est ton tour (téléphone du joueur actif, aussi sur la télé) : "
          "signature sol – do – mi à l’octave, reconnaissable tout de suite.", baisse=5),
        S("annonce_tour", fx.annonce_tour, "effet", "Annonce du tour sur la télé : souffle et accord qui s’ouvre.", baisse=5),
        S("transition", fx.transition, "effet", "Transition paupières : souffle qui se ferme, clic doux dans le noir."),
        S("mini_jeu_intro", fx.mini_jeu_intro, "effet", "Entrée en mini-jeu : montée de marimba et accord sec.", baisse=6, plateau=False),
        S("mini_jeu_fin", fx.mini_jeu_fin, "effet", "Fin d’un mini-jeu : trois notes qui retombent sur un accord de résolution.", baisse=6, plateau=False),
        S("victoire_manche", fx.victoire_manche, "effet", "Résultat d’une manche : arpège de marimba et accord chaleureux.", baisse=7, plateau=False),
        S("podium_fanfare", fx.podium_fanfare, "effet", "Étoile de la soirée : fanfare douce, sans trompettes.", 0.9, baisse=9),
        S("erreur_douce", fx.erreur_douce, "interface", "Action refusée : deux notes voilées qui descendent.", 0.9, plateau=False),
        S("notification", fx.notification, "interface", "Notification (message de Mira, événement) : deux cloches."),
        S("minuteur_fin", fx.minuteur_fin, "effet", "Trois dernières secondes d’un minuteur : tic-tac qui accélère puis « pop »."),
        S("bombe_tic", fx.bombe_tic_n(True), "effet", "Mini-jeu Ça va sauter : le tic de la bombe. La page télé règle la cadence.", 0.5, plateau=False),
        S("bombe_tac", fx.bombe_tic_n(False), "effet", "Mini-jeu Ça va sauter : le tac de la bombe.", 0.5, plateau=False),
        S("bombe_bip", dg.bombe_bip, "effet", "Mini-jeu Ça va sauter : le bip du détonateur, à partir de l’alerte. La page le rapproche jusqu’au cri continu.", 0.34, plateau=False),
        S("bombe_coeur", fx.bombe_coeur, "effet", "Mini-jeu Ça va sauter : un battement de cœur, quand la tension monte.", 0.75, plateau=False),
        S("bombe_geiger", fx.bombe_geiger, "effet", "Mini-jeu Ça va sauter : une rafale de compteur Geiger, à partir de l’alerte.", 0.3, plateau=False),
        S("bombe_sirene", dg.bombe_sirene, "effet", "Mini-jeu Ça va sauter : un cri de sirène, rejoué pendant l’alerte et la panique.", 0.3, plateau=False),
        S("bombe_alarme", dg.bombe_alarme, "effet", "Mini-jeu Ça va sauter : l’alarme d’évacuation, en boucle pendant la panique.", 0.42, plateau=False),
        S("bombe_coup", dg.bombe_coup, "effet", "Mini-jeu Ça va sauter : choc de porte blindée, à chaque passage d’une bombe déjà chaude.", 0.8, plateau=False),
        S("bombe_corne", dg.bombe_corne, "effet", "Mini-jeu Ça va sauter : corne grave, au point de non-retour et à l’annonce du duel.", 0.85, plateau=False),
        S("bombe_coupure", dg.bombe_coupure, "effet", "Mini-jeu Ça va sauter : le courant lâche, au point de non-retour.", 0.8, plateau=False),
        S("bombe_explosion", dg.bombe_explosion, "effet", "Mini-jeu Ça va sauter : l’explosion, longue et grave, après 0,4 s de silence.", 1.0, baisse=9, plateau=False),
        S("bombe_acouphene", dg.bombe_acouphene, "effet", "Mini-jeu Ça va sauter : les oreilles qui sifflent, après l’explosion.", 0.3, plateau=False),
    ]
    for nom, fabrique, n, usage, volume in (
            ("cordes", dg.bombe_cordes_n, 3, "coup d’archet strident, pendant la panique", 0.42),
            ("metal", dg.bombe_metal_n, 3, "plaque de métal qui plie, à partir de l’inquiétude", 0.4),
            ("fissure", dg.bombe_fissure_n, 3, "la bombe se fend d’un cran de plus", 0.6),
            ("arc", dg.bombe_arc_n, 3, "arc électrique, avec chaque panne d’image", 0.34)):
        c += [S(f"bombe_{nom}_{i + 1}", fabrique(i), "effet", f"Mini-jeu Ça va sauter : {usage} ({i + 1} sur {n}).", volume, plateau=False) for i in range(n)]
    c += [
        S("bombe_souffle", fx.bombe_souffle, "effet", "Mini-jeu Ça va sauter : un éliminé souffle sur la bombe.", 0.45, plateau=False),
        S("sirene_chaos", fx.sirene_chaos, "effet", "Case Chaos : alerte rouge, deux cris de sirène sur un bourdon grave.", 0.75, baisse=9),
        S("roulette_tic", fx.roulette_tic, "interface", "Case Chaos : cliquet de la roulette des sorts, à chaque nom qui passe.", 0.6),
        S("crane_claque", fx.crane_claque, "effet", "Case Chaos : le crâne claque des dents."),
        S("verdict_mauvais", fx.verdict_mauvais, "effet", "Case Chaos : mauvais sort, trois coups de cuivre, le dernier un triton plus bas.", baisse=9),
        S("verdict_bon", fx.verdict_bon, "effet", "Case Chaos : bon sort, accord chaud et trois cloches.", baisse=8),
        S("grondement", fx.grondement, "effet", "Les cases Chaos s’ouvrent : le ciel gronde.", baisse=7),
        S("explosion_plateau", fx.explosion_plateau, "effet", "Sort Bombe : explosion courte et grave.", baisse=8),
        S("prison_barreau", fx.prison_barreau, "effet", "Sort Prison : un barreau de fer tombe ; aussi la chaîne du Boulet."),
        S("jackpot_pieces", fx.jackpot_pieces, "effet", "Sorts Jackpot et Pluie : cascade de pièces.", baisse=6),
        S("fumee_pouf", fx.fumee_pouf, "effet", "Sort Purge : les objets partent en fumée."),
        S("catapulte", fx.catapulte, "effet", "Sort Retour au départ : le pion est catapulté.", baisse=5),
        S("ambiance_plateau", mu.ambiance_plateau, "ambiance", "Nuit d’été sous le plateau : air, grillons lointains, une quinte "
          "à peine tenue (boucle de 32 s).", 0.3, True, lufs=-24, q=1),
        S("musique_lobby", mu.musique_lobby, "musique", "Musique du lobby : marimba, ukulélé et sifflet, 108 battements par minute, "
          "32 mesures (boucle).", 0.5, True, q=3),
        S("musique_compte_juste", mu.musique_compte_juste, "musique", "Musique du mini-jeu Compte juste : basse qui marche, cordes "
          "pincées et horloge, 115 battements par minute, 32 mesures (boucle). Aucun tintement : on compte des pièces.", 0.42, True, q=3),
        S("musique_plateau", mu.musique_plateau, "musique", "Musique du plateau : thème au marimba, variation à la flûte, pont, reprise ; "
          "92 battements par minute, 32 mesures (boucle). Jouer à 40 % des effets.", 0.4, True, q=3,
          mesure_s=MESURE, departs_s=[0, 8 * MESURE, 24 * MESURE],
          couches={"potager": "couche_potager", "verger": "couche_verger", "port": "couche_port",
                   "observatoire": "couche_observatoire", "tension": "couche_tension"}),
    ]
    for nom, fn, lufs, usage in (
            ("potager", mu.couche_potager, -21.5, "Couche du Potager : kalimba, cordes pincées et petits bois."),
            ("verger", mu.couche_verger, -21.5, "Couche du Verger : guitare nylon en arpèges et réponses de flûte."),
            ("port", mu.couche_port, -21.5, "Couche du Port : accordéon à contretemps et cloche de bouée."),
            ("observatoire", mu.couche_observatoire, -22.5, "Couche de l’Observatoire : célesta, verre frotté et sifflement qui glisse."),
            ("tension", mu.couche_tension, -20.0, "Couche des deux derniers tours : horloge, cordes serrées, basse et toms.")):
        c.append(S(f"couche_{nom}", fn, "musique", usage + " Huit mesures, à poser sur musique_plateau.", 0.4, True, lufs=lufs, q=2))
    c.append(S("musique_podium", mu.musique_podium, "musique", "Musique de l’écran de fin : cors, cordes, timbales et carillon "
               "(une seule lecture, finit sur un accord tenu).", 0.6, q=3))
    return c


def rendre(entree):
    rng = np.random.default_rng(zlib.crc32(entree["cle"].encode()))
    synth.REV.update(REVERB[entree["cat"]])
    brut = entree["fn"](rng)
    if entree["cat"] in ("musique", "ambiance"):
        couche = entree["cle"].startswith("couche_")  # une couche garde son spectre partiel, elle complète la musique
        return masteriser_musique(brut, entree["lufs"] or -16.0, entree["boucle"], 0.0 if couche or entree["cat"] == "ambiance" else 0.55)
    if brut.shape[1] / SR <= MONO_MAX_S:
        brut = np.repeat(brut.mean(axis=0, keepdims=True), 2, axis=0)
    return masteriser(brut, entree["cat"], entree["boucle"])


def encoder_ogg(x, ogg: Path, q=3):
    """PCM flottant 48 kHz -> Vorbis. Deux canaux identiques donnent un fichier mono."""
    if np.array_equal(x[0], x[1]):
        x = x[:1]
    brut = np.ascontiguousarray(x.T.astype("<f4")).tobytes()
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", str(len(x)),
                    "-i", "-", "-c:a", "libvorbis", "-q:a", str(q), "-ar", str(SR), "-map_metadata", "-1",
                    "-fflags", "+bitexact", "-flags:a", "+bitexact", str(ogg)],
                   input=brut, check=True)


def spectrogramme(ogg: Path, png: Path):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(ogg), "-lavfi",
                    "showspectrumpic=s=900x240:legend=0:scale=log:fscale=log:color=fire:start=80:stop=17000", str(png)], check=True)


def fabriquer(cle: str, ogg: Path) -> tuple[str, int, str]:
    """Rend, encode et mesure un son (dans un processus à part)."""
    e = next(c for c in catalogue() if c["cle"] == cle)
    x = rendre(e)
    encoder_ogg(x, ogg, e["q"] if e["q"] is not None else 3)
    i, tp = ebur(x)
    return cle, x.shape[1], f"{cle:<20} {x.shape[1] / SR:6.2f} s  {i:6.1f} LUFS  {tp:5.1f} dBTP  {ogg.stat().st_size / 1000:6.0f} ko"


def generer(sortie: Path = SORTIE, copies=True, images=True, verbeux=True, seulement=None, processus=1) -> dict:
    sortie.mkdir(parents=True, exist_ok=True)
    entrees = catalogue()
    cles = [e["cle"] for e in entrees]
    choix = [c for c in cles if seulement is None or c in seulement]
    longueurs = {}
    # les plus longs d’abord ; un seul à la fois par défaut, une musique occupe environ 1 Go pendant son mixage
    ordre = sorted(choix, key=lambda c: (not c.startswith("musique_"), not c.startswith(("couche_", "ambiance_"))))
    chemins = [sortie / f"{c}.ogg" for c in ordre]
    piscine = ProcessPoolExecutor(processus) if processus > 1 else None
    for cle, n, ligne in (piscine.map if piscine else map)(fabriquer, ordre, chemins):
        longueurs[cle] = n
        if verbeux:
            print(ligne, flush=True)
    if piscine:
        piscine.shutdown()
    chemin = sortie / "manifeste.json"
    ancien = json.loads(chemin.read_text(encoding="utf-8")) if chemin.exists() else {}
    manifeste = {}
    for e in entrees:
        cle = e["cle"]
        d = longueurs[cle] / SR if cle in longueurs else ancien[cle]["duree_s"]
        manifeste[cle] = {"fichier": f"{cle}.ogg", "duree_s": round(d, 4), "boucle": e["boucle"], "volume": e["volume"],
                          "usage": e["usage"], "categorie": e["cat"],
                          **({"variantes": e["variantes"]} if e["variantes"] else {}), **e["plus"]}
    for f in sortie.glob("*.ogg"):
        if f.stem not in manifeste:
            f.unlink()
    chemin.write_text(json.dumps(manifeste, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if images:
        for base in (sortie, sortie / AVANT):  # la version précédente aussi : les deux images se lisent à la même échelle
            d = base / "spectrogrammes"
            for cle in SPECTROS:
                if (base / f"{cle}.ogg").exists():
                    d.mkdir(exist_ok=True)
                    spectrogramme(base / f"{cle}.ogg", d / f"{cle}.png")
        ecrire_planche(sortie, manifeste)
    if copies:
        copier(sortie)
    return manifeste


def copier(sortie: Path):
    """Copies servies au jeu. La page télé reçoit tout (`/son/`) ; le projet Godot, tout sauf ce qui ne se joue que dans la page."""
    for dest in COPIES:
        dest.mkdir(parents=True, exist_ok=True)
        godot = "plateau-godot" in str(dest)
        voulus = {f.name for f in sortie.glob("*.ogg") if not (godot and seulement_page(f.stem))}
        for f in dest.glob("*.ogg"):
            if f.name not in voulus:
                f.unlink()
                f.with_name(f.name + ".import").unlink(missing_ok=True)
        for nom in sorted(voulus):
            shutil.copy2(sortie / nom, dest / nom)
        shutil.copy2(sortie / "manifeste.json", dest / "manifeste.json")
    subprocess.run([sys.executable, str(ICI / "mp3.py")], check=True)  # la copie que lit un vieux Safari


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--sortie", type=Path, default=SORTIE)
    ap.add_argument("--seulement", type=lambda t: set(t.split(",")))
    ap.add_argument("--processus", type=int, default=1)
    ap.add_argument("--sans-copies", action="store_true")
    ap.add_argument("--sans-images", action="store_true")
    a = ap.parse_args()
    generer(a.sortie, not a.sans_copies, not a.sans_images, seulement=a.seulement, processus=a.processus)

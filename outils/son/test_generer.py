"""Tests du sound design : python3 -m unittest discover -s outils/son -v

Les contrôles portent sur les fichiers livrés dans `assets-son/` (les refaire prend plusieurs minutes, les mesurer une seule).
Un dossier `BLINK_SONS=/chemin` permet de contrôler un rendu d’essai avant de le copier.
"""
import inspect
import json
import os
import sys
import unittest
from pathlib import Path
from unittest import mock

import numpy as np

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))

import batterie  # noqa: E402
import generer  # noqa: E402
import instruments  # noqa: E402
import musiques  # noqa: E402
from master import ebur, energie_hf  # noqa: E402
from mesurer import canaux, decoder, raccord  # noqa: E402
from synth import SR, db, rms_actif  # noqa: E402

DOSSIER = Path(os.environ.get("BLINK_SONS", ICI.parent.parent / "assets-son"))
CLES_MINIMALES = """clic clic_retour rejoindre pret de_roule de_stop saut_case compteur_tic case_bleue
case_rouge case_chaos case_cadeau blink_apparait blink_achat blink_vol station_ouvre achat_objet
objet_utilise piege tour_joueur a_toi annonce_tour transition mini_jeu_intro mini_jeu_fin
victoire_manche podium_fanfare erreur_douce notification ambiance_plateau musique_lobby musique_compte_juste
musique_plateau musique_podium couche_potager couche_verger couche_port couche_observatoire couche_tension""".split()
POIDS_MAX_KO = 6000


class TestSons(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.manifeste = json.loads((DOSSIER / "manifeste.json").read_text(encoding="utf-8"))
        cls.audio = {k: decoder(DOSSIER / e["fichier"]) for k, e in cls.manifeste.items()}

    def cles(self, *cats):
        return [k for k, e in self.manifeste.items() if e["categorie"] in cats]

    def test_manifeste_a_jour(self):
        """Le manifeste livré est celui du catalogue : un son ajouté au code mais pas généré se voit ici."""
        for cle in CLES_MINIMALES:
            self.assertIn(cle, self.manifeste)
        catalogue = {e["cle"]: e for e in generer.catalogue()}
        self.assertEqual(list(catalogue), list(self.manifeste))
        for cle, e in self.manifeste.items():
            for champ, valeur in (("volume", catalogue[cle]["volume"]), ("boucle", catalogue[cle]["boucle"]), ("usage", catalogue[cle]["usage"]),
                                  *json.loads(json.dumps(catalogue[cle]["plus"])).items()):
                self.assertEqual(e[champ], valeur, f"{cle}.{champ}")

    def test_variantes_declarees(self):
        for base, n in (("saut_case", 4), ("compteur_tic", 3)):
            self.assertEqual(self.manifeste[base]["variantes"], [f"{base}_{i}" for i in range(1, n + 1)])
            for v in self.manifeste[base]["variantes"]:
                self.assertIn(v, self.manifeste)

    def test_durees(self):
        for cle, e in self.manifeste.items():
            # au plus un bloc Vorbis (64 à 128 échantillons) d’écart sur un son court ; une boucle est exacte
            self.assertAlmostEqual(self.audio[cle].shape[1] / SR, e["duree_s"], delta=0.0001 if e["boucle"] else 0.06, msg=cle)
            if e["categorie"] == "interface":
                self.assertLess(e["duree_s"], 1.2, cle)
            if e["boucle"]:
                self.assertTrue(20 <= e["duree_s"] <= 90, cle)
        for i in range(1, 5):
            self.assertLessEqual(self.manifeste[f"saut_case_{i}"]["duree_s"], 0.45)

    def test_couches_calees_a_l_echantillon(self):
        m = self.manifeste["musique_plateau"]
        mesure = round(m["mesure_s"] * SR)
        self.assertEqual(self.audio["musique_plateau"].shape[1], 32 * mesure)
        self.assertEqual(mesure % 3, 0, "la mesure doit rester entière à 32 kHz, le taux du lecteur du navigateur")
        for cle in m["couches"].values():
            self.assertEqual(self.audio[cle].shape[1], 8 * mesure, cle)

    def test_boucles_sans_clic(self):
        for cle in [k for k, e in self.manifeste.items() if e["boucle"]]:
            r = raccord(self.audio[cle])
            # de 0,1 à 1,4 en temps normal ; une boucle mal coupée dépasse 200 (voir le test suivant)
            self.assertLess(r["clic_sur_voisins"], 3, f"{cle} : {r}")
            self.assertLess(r["aigus_centile"], 99.95, f"{cle} : {r}")

    def test_un_clic_serait_vu(self):
        """La mesure du raccord sait trouver un clic : la même boucle coupée trop tôt, là où le son n’a pas de percussion."""
        x = self.audio["couche_observatoire"]
        n = max(range(300, 24000, 7), key=lambda n: abs(x[:, -n] - x[:, 0]).max())
        self.assertGreater(raccord(x[:, :-n + 1])["clic_sur_voisins"], 30)

    def test_loudness(self):
        """Sonie ebur128 des .ogg décodés (sons courts répétés bout à bout)."""
        cibles = {e["cle"]: e["lufs"] or -16.0 for e in generer.catalogue() if e["cat"] in ("musique", "ambiance")}
        lufs = {}
        for k, x in self.audio.items():
            lufs[k], crete = ebur(x)
            self.assertLess(crete, -1.0, f"{k} : crête réelle (dBTP)")
            if k in cibles:
                self.assertAlmostEqual(lufs[k], cibles[k], delta=1.0, msg=k)
        ui = {k: lufs[k] for k in self.cles("interface", "effet")}
        self.assertLessEqual(max(ui.values()) - min(ui.values()), 2.0, ui)
        rms = {k: db(rms_actif(self.audio[k])) for k in self.cles("interface", "effet")}
        self.assertLessEqual(max(rms.values()) - min(rms.values()), 6.0, rms)

    def test_aigus_parasites(self):
        """Presque rien au-dessus de 16 kHz : le lecteur du navigateur décode à 32 kHz sans rien perdre."""
        for k, x in self.audio.items():
            self.assertLess(energie_hf(x), -38.0, k)

    def test_compatible_mono(self):
        for k, x in self.audio.items():
            st, mono = np.sqrt(np.mean(x ** 2)), np.sqrt(np.mean(x.mean(axis=0) ** 2))
            self.assertLess(abs(db(mono) - db(st)), 1.5, k)

    def test_sons_courts_en_mono(self):
        for k, e in self.manifeste.items():
            self.assertEqual(canaux(DOSSIER / e["fichier"]), 1 if e["duree_s"] <= generer.MONO_MAX_S else 2, k)

    def test_poids(self):
        ko = sum((DOSSIER / e["fichier"]).stat().st_size for e in self.manifeste.values()) / 1000
        self.assertLess(ko, POIDS_MAX_KO)

    def test_volumes_relatifs(self):
        m = self.manifeste
        self.assertAlmostEqual(m["musique_plateau"]["volume"], 0.4)
        self.assertLess(m["tour_joueur"]["volume"], m["a_toi"]["volume"])
        for cle, e in m.items():
            self.assertTrue(0 < e["volume"] <= 1)
            self.assertTrue(0 <= e.get("baisse_db", 0) <= 9, cle)


class TestPartitions(unittest.TestCase):
    """Relecture des notes, sans calculer le son : les instruments sont remplacés par du silence."""

    def lire(self, fn):
        muet = lambda *a, **k: np.zeros(480)
        with mock.patch.multiple(instruments, **{n: muet for n, f in vars(instruments).items() if _voix(f, instruments)}), \
                mock.patch.multiple(batterie, **{n: muet for n, f in vars(batterie).items() if _voix(f, batterie)}):
            return fn(np.random.default_rng(1), partition_seule=True)

    def test_aucune_fausse_note(self):
        for nom in ("musique_plateau", "musique_lobby", "musique_compte_juste", "musique_podium", "couche_potager", "couche_verger", "couche_port",
                    "couche_observatoire", "couche_tension"):
            j = self.lire(getattr(musiques, nom))
            self.assertGreater(len(j.notes), 20, nom)
            self.assertEqual(j.fausses_notes(), [], nom)

    def test_theme_d_origine(self):
        """Le thème et la signature sol – do – mi restent ceux de la première version."""
        j = self.lire(musiques.musique_plateau)
        theme = [n[3] for n in j.notes if n[0] == "theme" and n[1] < 8]
        self.assertEqual(theme, THEME_V2)


# les huit premières mesures du thème, relevées dans la version précédente
THEME_V2 = """E5 G5 A5 G5 E5 C5 A5 C6 D6 C6 A5 G5 E5 G5 C6 A5 G5 E5 D5 A5 C6 D6 E6 D6 C6""".split()


def _voix(f, module) -> bool:
    """Vrai pour une fonction qui fabrique un son : (f, d, …) ou (notes, …) pour un instrument, (rng, …) pour la batterie."""
    if not inspect.isfunction(f) or f.__module__ != module.__name__ or f.__name__.startswith("_"):
        return False
    return next(iter(inspect.signature(f).parameters), "") in (("rng",) if module is batterie else ("f", "notes"))


class TestDeterminisme(unittest.TestCase):
    def test_deux_rendus_identiques(self):
        for cle in ("a_toi", "case_cadeau", "podium_fanfare"):
            e = next(c for c in generer.catalogue() if c["cle"] == cle)
            self.assertTrue(np.array_equal(generer.rendre(e), generer.rendre(e)), cle)


if __name__ == "__main__":
    unittest.main()

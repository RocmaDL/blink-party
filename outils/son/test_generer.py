"""Tests du sound design : python3 -m unittest discover -s outils/son -v"""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))

import generer  # noqa: E402
from master import ebur, energie_hf  # noqa: E402
from synth import SR, db, rms_actif  # noqa: E402

CLES_MINIMALES = """clic clic_retour rejoindre pret de_roule de_stop saut_case compteur_tic case_bleue
case_rouge case_chaos case_cadeau blink_apparait blink_achat blink_vol station_ouvre achat_objet
objet_utilise piege tour_joueur a_toi annonce_tour transition mini_jeu_intro mini_jeu_fin
victoire_manche podium_fanfare erreur_douce notification ambiance_plateau musique_lobby
musique_plateau musique_podium""".split()


def decoder(chemin: Path, sr: int = SR) -> np.ndarray:
    brut = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(chemin), "-f", "f32le",
                           "-ac", "2", "-ar", str(sr), "-"], check=True, capture_output=True).stdout
    return np.frombuffer(brut, dtype="<f4").reshape(-1, 2).T.astype(float)


class TestSons(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.dossier = Path(cls.tmp.name)
        cls.manifeste = generer.generer(cls.dossier, copies=False, images=False, verbeux=False)
        cls.audio = {k: decoder(cls.dossier / e["fichier"]) for k, e in cls.manifeste.items()}

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def test_cles_minimales_et_fichiers(self):
        for cle in CLES_MINIMALES:
            self.assertIn(cle, self.manifeste, cle)
        for cle, e in self.manifeste.items():
            self.assertTrue((self.dossier / e["fichier"]).is_file(), cle)
            for champ in ("fichier", "duree_s", "boucle", "volume", "usage"):
                self.assertIn(champ, e, f"{cle}.{champ}")
        ecrit = json.loads((self.dossier / "manifeste.json").read_text(encoding="utf-8"))
        self.assertEqual(ecrit, self.manifeste)

    def test_variantes_declarees(self):
        for base, n in (("saut_case", 4), ("compteur_tic", 3)):
            self.assertEqual(self.manifeste[base]["variantes"], [f"{base}_{i}" for i in range(1, n + 1)])
            for v in self.manifeste[base]["variantes"]:
                self.assertIn(v, self.manifeste)

    def test_durees(self):
        for cle, e in self.manifeste.items():
            reelle = self.audio[cle].shape[1] / SR
            self.assertAlmostEqual(reelle, e["duree_s"], delta=0.06, msg=cle)
            if e["categorie"] == "interface":
                self.assertLess(e["duree_s"], 1.2, cle)
            if e["boucle"]:
                self.assertTrue(20 <= e["duree_s"] <= 90, cle)
        self.assertLessEqual(self.manifeste["saut_case"]["duree_s"], 0.45)
        for i in range(1, 5):
            self.assertLessEqual(self.manifeste[f"saut_case_{i}"]["duree_s"], 0.45)

    def test_boucles_sans_clic(self):
        boucles = [k for k, e in self.manifeste.items() if e["boucle"]]
        self.assertGreaterEqual(len(boucles), 3)
        for cle in boucles:
            x = self.audio[cle]
            crete = np.max(np.abs(x))
            ecart = np.max(np.abs(x[:, 0] - x[:, -1]))
            self.assertLess(ecart, 0.01, f"{cle}: écart {ecart:.4f}")
            # le saut au raccord ne dépasse pas le plus grand pas naturel du signal
            raccord = np.max(np.abs(x[:, 0] - x[:, -1]))
            pas_max = np.max(np.abs(np.diff(x, axis=1)))
            self.assertLessEqual(raccord, pas_max, cle)

    def test_pas_d_ecretage(self):
        for cle, x in self.audio.items():
            self.assertLess(db(np.max(np.abs(x))), -1.0, cle)

    def test_loudness_coherente(self):
        niv = {k: db(rms_actif(x)) for k, x in self.audio.items()
               if self.manifeste[k]["categorie"] == "interface"}
        self.assertLessEqual(max(niv.values()) - min(niv.values()), 6.0, niv)
        effets = {k: db(rms_actif(x)) for k, x in self.audio.items()
                  if self.manifeste[k]["categorie"] in ("interface", "effet")}
        self.assertLessEqual(max(effets.values()) - min(effets.values()), 6.0, effets)

    def test_loudness_lufs(self):
        """Mesure ffmpeg ebur128 sur les .ogg décodés (sons courts répétés bout à bout)."""
        lufs = {k: ebur(x)[0] for k, x in self.audio.items()}
        for k, e in self.manifeste.items():
            if e["categorie"] == "musique":
                self.assertAlmostEqual(lufs[k], -16.0, delta=1.0, msg=k)
        ui = [lufs[k] for k, e in self.manifeste.items() if e["categorie"] in ("interface", "effet")]
        self.assertLessEqual(max(ui) - min(ui), 2.0, lufs)
        self.assertAlmostEqual(lufs["ambiance_plateau"], -22.0, delta=1.0)

    def test_crete_reelle(self):
        for k, x in self.audio.items():
            self.assertLess(ebur(x)[1], -1.0, f"{k}: crête réelle (dBTP)")

    def test_aigus_parasites_reduits(self):
        for k, x in self.audio.items():
            self.assertLess(energie_hf(x), -45.0, k)
        v1 = ICI.parent.parent / "assets-son" / "v1"
        if not v1.is_dir():
            self.skipTest("pas de version 1 à comparer")
        avant, apres = [], []
        for k, e in self.manifeste.items():
            f = v1 / e["fichier"]
            if f.exists():
                anc = decoder(f, 44100)
                avant.append(energie_hf(anc, 44100))
                apres.append(energie_hf(self.audio[k]))
        self.assertGreaterEqual(np.mean(avant) - np.mean(apres), 10.0)

    def test_compatible_mono(self):
        for k, x in self.audio.items():
            st = np.sqrt(np.mean(x ** 2))
            mono = np.sqrt(np.mean(((x[0] + x[1]) / 2) ** 2))
            self.assertLess(abs(db(mono) - db(st)), 1.5, k)

    def test_volumes_relatifs(self):
        m = self.manifeste
        self.assertAlmostEqual(m["musique_plateau"]["volume"], 0.4)
        self.assertLess(m["tour_joueur"]["volume"], m["a_toi"]["volume"])
        for e in m.values():
            self.assertTrue(0 < e["volume"] <= 1)

    def test_determinisme(self):
        for cle in ("a_toi", "musique_plateau"):
            e = next(c for c in generer.catalogue() if c["cle"] == cle)
            a, b = generer.rendre(e), generer.rendre(e)
            self.assertTrue(np.array_equal(a, b), cle)


if __name__ == "__main__":
    unittest.main()

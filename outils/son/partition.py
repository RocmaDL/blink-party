"""Écriture musicale : accords, notes permises et jeu « humain » (balancement, avances et retards, accents, forces)."""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from mixage import Console
from synth import fr, note

_NOMS = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"]


@dataclass(frozen=True)
class Accord:
    nom: str
    clavier: tuple      # voicing médium (piano électrique, guitare)
    basse: tuple        # fondamentale, quinte ou tierce, octave
    ukulele: tuple
    cordes: tuple
    permises: str       # notes qui peuvent durer sur cet accord


DO = Accord("Do maj9", ("E3", "G3", "B3", "D4"), ("C2", "G2", "C3"), ("G4", "C4", "E4", "B4"), ("C3", "G3", "E4", "B4"), "C D E G A B")
LAM = Accord("La m9", ("G3", "C4", "E4", "B4"), ("A1", "E2", "A2"), ("G4", "C4", "E4", "A4"), ("A2", "G3", "C4", "E4"), "A B C D E G")
FA = Accord("Fa maj9", ("A3", "C4", "E4", "G4"), ("F2", "C2", "A2"), ("A4", "C4", "E4", "A4"), ("F3", "A3", "C4", "G4"), "F G A B C D E")
SOL = Accord("Sol 6/9", ("B3", "D4", "E4", "A4"), ("G2", "D2", "B2"), ("G4", "D4", "G4", "B4"), ("G2", "D3", "B3", "A4"), "G A B D E")
MIM = Accord("Mi m7", ("G3", "B3", "D4", "G4"), ("E2", "B2", "G2"), ("G4", "D4", "G4", "B4"), ("E3", "G3", "D4", "B4"), "E G A B D")
REM = Accord("Ré m9", ("F3", "A3", "C4", "E4"), ("D2", "A2", "D3"), ("A4", "D4", "F4", "A4"), ("D3", "A3", "C4", "F4"), "D E F G A C")
RE7 = Accord("Ré 9 sur fa dièse", ("A3", "C4", "E4", "F#4"), ("F#2", "A2", "D2"), ("A4", "D4", "F#4", "C5"), ("F#3", "A3", "C4", "E4"), "D E F# A C")
SOLSUS = Accord("Sol 9 sus4", ("A3", "C4", "D4", "F4"), ("G2", "D2", "G2"), ("G4", "D4", "G4", "C5"), ("G2", "F3", "C4", "D4"), "G A C D E F")


def pc(nom: str) -> str:
    return _NOMS[note(nom) % 12]


def permise(nom: str, accord: Accord) -> bool:
    return pc(nom) in accord.permises.split()


def octave(nom: str, n: int) -> str:
    i = 2 if nom[1] in "#b" else 1
    return nom[:i] + str(int(nom[i:]) + n)


def voix_dessous(nom: str, accord: Accord, mini=3, maxi=9) -> str:
    """Note de l’accord juste sous la mélodie (tierce, quarte ou sixte), pour l’harmoniser."""
    m = note(nom)
    for k in range(mini, maxi + 1):
        c = _NOMS[(m - k) % 12]
        if c in [pc(x) for x in accord.clavier]:
            return c + str((m - k) // 12 - 1)
    return octave(nom, -1)


def approche(vers: str, accord: Accord) -> str:
    """Note de passage d’un degré sous ou sur la prochaine fondamentale, dans la gamme."""
    m = note(vers)
    for k in (-2, 2, -1, 1):
        c = _NOMS[(m + k) % 12]
        if c in accord.permises.split():
            return c + str((m + k) // 12 - 1)
    return vers


class Jeu:
    """Place les notes sur une console. Une mesure a quatre temps ; `temps` peut être fractionnaire."""

    def __init__(self, console: Console, rng, grille: list[Accord], balance=0.57):
        self.c, self.rng, self.grille = console, rng, grille
        self.sb = console.tempo_s
        self.balance = balance
        self.niveau = 1.0
        self.resolutions: dict[int, tuple[float, Accord]] = {}   # mesure -> (temps, accord) : l’accord change en cours de mesure
        self.notes: list[tuple] = []   # (piste, mesure, temps, nom, durée) pour la relecture automatique

    def instant(self, mesure, temps, ecart_ms=5.0, retard_ms=0.0) -> float:
        q = temps * 4
        d = (self.balance - 0.5) * self.sb / 2 if abs(q - round(q)) < 1e-6 and int(round(q)) % 2 else 0.0
        h = float(np.clip(self.rng.normal(0, ecart_ms), -2.2 * ecart_ms, 2.2 * ecart_ms))
        return (mesure * 4 + temps) * self.sb + d + (h + retard_ms) / 1000

    def force(self, vel, temps=0.0) -> float:
        appui = 1.0 if temps % 4 == 0 else 0.96 if temps % 2 == 0 else 0.92 if temps % 1 == 0 else 0.84
        return float(np.clip(vel * appui * self.niveau * (1 + self.rng.normal(0, 0.055)), 0.05, 1.0))

    def note(self, piste, instrument, mesure, temps, nom, duree, vel, pan=0.0, ecart=5.0, retard=0.0, g=1.0, **k):
        x = instrument(fr(nom), duree * self.sb, self.force(vel, temps), self.rng, **k)
        self.c.poser(piste, x, self.instant(mesure, temps, ecart, retard), g, pan)
        self.notes.append((piste, mesure, temps, nom, duree))

    def accord(self, piste, instrument, mesure, temps, noms, duree, vel, pan=0.0, etale=0.30, egrene=10.0, retard=0.0, **k):
        """Accord égrené : les doigts ne tombent jamais ensemble, et les notes s’étalent dans la stéréo."""
        base = self.instant(mesure, temps, 4.0, retard)
        for i, nom in enumerate(noms):
            v = self.force(vel, temps) * (0.92 + 0.10 * (i == len(noms) - 1))
            x = instrument(fr(nom), duree * self.sb, min(v, 1.0), self.rng, **k)
            t = base + max(0.0, i * egrene + self.rng.normal(0, 2.0)) / 1000
            self.c.poser(piste, x, t, 1.0, pan + etale * (i / max(len(noms) - 1, 1) * 2 - 1))
            self.notes.append((piste, mesure, temps, nom, duree))

    def phrase(self, piste, instrument, mesure, notes, vel=0.8, pan=0.0, retard=0.0, **k):
        """Phrase liée : les notes qui se touchent sont jouées dans le même souffle."""
        groupes, courant = [], []
        for temps, nom, duree in notes:
            if courant and temps - (courant[-1][0] + courant[-1][2]) > 0.30:
                groupes.append(courant)
                courant = []
            courant.append((temps, nom, duree))
        if courant:
            groupes.append(courant)
        for gr in groupes:
            t0 = self.instant(mesure, gr[0][0], 6.0, retard)
            suite = []
            for i, (temps, nom, duree) in enumerate(gr):
                ti = max(0.0, self.instant(mesure, temps, 5.0, retard) - t0) if i else 0.0
                d = duree * self.sb
                if i + 1 < len(gr):
                    d = max(0.08, min(d + 0.30 * self.sb, (gr[i + 1][0] - temps) * self.sb - 0.01))
                suite.append((ti, fr(nom), d, self.force(vel, temps)))
                self.notes.append((piste, mesure, temps, nom, duree))
            self.c.poser(piste, instrument(suite, self.rng, **k), t0, 1.0, pan)

    def rythme(self, piste, fabrique, mesure, motif, vel=1.0, pan=0.0, ecart=4.0, retard=0.0, bascule=0.0, **k):
        """Motif de seize doubles croches, un chiffre de force par pas (« 9...6... »), « . » pour un silence."""
        for i, ch in enumerate(motif):
            if ch in ". ":
                continue
            v = self.force(vel * int(ch) / 9, 0)
            t = self.instant(mesure, i / 4, ecart, retard)
            p = pan + (bascule if i % 2 else -bascule)
            if piste == "caisse":
                self.c.grosse_caisse(piste, fabrique(self.rng, v, **k), t, v)
            else:
                self.c.poser(piste, fabrique(self.rng, v, **k), t, 1.0, p)

    def coup(self, piste, son, mesure, temps, g=1.0, pan=0.0):
        self.c.poser(piste, son, (mesure * 4 + temps) * self.sb, g, pan)

    def basse(self, instrument, mesure, motif, piste="basse", retard=4.0, **k):
        """Motif de basse : (temps, degré, durée, force) ; degré 0 = fondamentale, 1 = quinte, 2 = octave, « > » = passage."""
        a = self.grille[mesure % len(self.grille)]
        suivant = self.grille[(mesure + 1) % len(self.grille)]
        for temps, deg, duree, v in motif:
            nom = approche(suivant.basse[0], a) if deg == ">" else a.basse[deg]
            self.note(piste, instrument, mesure, temps, nom, duree, v, retard=retard, ecart=3.5, **k)

    def accord_en(self, mesure, temps) -> Accord:
        temps_r, accord = self.resolutions.get(mesure, (99, None))
        return accord if temps >= temps_r else self.grille[mesure % len(self.grille)]

    def fausses_notes(self, duree_min=1.0) -> list:
        """Notes longues étrangères à leur accord : la liste doit rester vide."""
        return [n for n in self.notes if n[4] >= duree_min and not permise(n[3], self.accord_en(n[1], n[2]))]

#!/usr/bin/env python3
"""Dictionnaire du mini-jeu « Ça va sauter ».

Lit le dictionnaire orthographique français Dicollecte (hunspell, licence MPL 2.0, https://grammalecte.net/), applique
ses affixes (pluriels, féminins, conjugaisons), écarte noms propres, sigles, symboles et mots de moins de 3 lettres,
met tout en A-Z et écrit :
  apps/server/src/mini-jeux/ca-va-sauter-dico/mots.ts     tous les mots acceptés, compressés
  apps/server/src/mini-jeux/ca-va-sauter-dico/lettres.ts  les lettres que la bombe peut montrer, avec le nombre de mots

Usage, depuis la racine du dépôt : python3 scripts/ca-va-sauter-mots.py [dossier hunspell]
Un fichier .ts plutôt qu’un .gz : la page « jouer seul » charge le module dans le navigateur, où ni la lecture d’un
fichier ni la décompression immédiate n’existent.
"""
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
DOSSIER = RACINE / "apps/server/src/mini-jeux/ca-va-sauter-dico"
SOURCE = Path(sys.argv[1] if len(sys.argv) > 1 else "/usr/share/hunspell")
LONGUEUR_MIN, LONGUEUR_MAX = 3, 25  # SAUTER_MOT_MAX
REGLES_MAX = 900
# Un mot français courant au moins, et assez de mots : en dessous, les lettres sont injouables.
MOTS_MIN, COURANTS_MIN = 250, 5
# Lettres jamais affichées en grand à la télé.
ECARTEES = {"CUL", "PUT", "BIT", "NIQ", "SEX", "PIP", "NEG", "PD", "ZIZ", "NAZ", "PED", "VIO"}
ENTETE = """// Fichier produit par scripts/ca-va-sauter-mots.py : ne pas modifier à la main.
// Source : dictionnaire orthographique français Dicollecte (Olivier R. et contributeurs), https://grammalecte.net/
// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not
// distributed with this file, You can obtain one at http://mozilla.org/MPL/2.0/.
"""


def normaliser(mot: str) -> str:
    mot = mot.lower().replace("œ", "oe").replace("æ", "ae")
    return "".join(c for c in unicodedata.normalize("NFD", mot) if not unicodedata.combining(c)).upper()


def drapeaux(texte: str) -> set[str]:
    return {texte[i : i + 2] for i in range(0, len(texte), 2)}


def lire_affixes(chemin: Path) -> tuple[dict[str, list], dict[str, list]]:
    regles, prefixes = defaultdict(list), defaultdict(list)
    for ligne in chemin.read_text(encoding="utf-8").splitlines():
        p = ligne.split()
        if len(p) >= 5 and p[0] == "SFX":
            ajout, _, suite = p[3].partition("/")
            condition = None if p[4] == "." else re.compile(p[4] + "$")
            regles[p[1]].append(("" if p[2] == "0" else p[2], "" if ajout == "0" else ajout, drapeaux(suite), condition))
        # Seuls préfixes utiles : ceux des unités (centimètre, kilogramme). Les autres sont des élisions (l’, d’, qu’).
        elif len(p) >= 5 and p[0] == "PFX" and p[1] in ("Um", "Ui"):
            prefixes[p[1]].append(p[3].partition("/")[0])
    return regles, prefixes


def formes(mot: str, drap: set[str], regles: dict[str, list], niveau: int = 0) -> set[str]:
    # « () » : la forme n’existe pas seule, elle ne sert qu’à en fabriquer d’autres.
    sortie = set() if "()" in drap else {mot}
    if niveau < 3:
        for d in drap:
            for retire, ajoute, suite, condition in regles.get(d, ()):
                if (condition is None or condition.search(mot)) and mot.endswith(retire):
                    sortie |= formes(mot[: len(mot) - len(retire)] + ajoute, suite, regles, niveau + 1)
    return sortie


def lire_mots() -> list[str]:
    regles, prefixes = lire_affixes(SOURCE / "fr.aff")
    mots = set()
    for ligne in (SOURCE / "fr.dic").read_text(encoding="utf-8").splitlines()[1:]:
        entree = ligne.split()[0] if ligne.split() else ""
        mot, _, drap = entree.partition("/")
        d = drapeaux(drap)
        # Majuscule : nom propre ou sigle. « || » et « {} » : symbole d’unité, forme interdite. « -- » : élision, ordinal.
        if mot != mot.lower() or d & {"||", "{}", "--"}:
            continue
        # « aujourd’hui », « prud’homme », « chef-d’œuvre » s’écrivent d’un trait ; « m’en », « t’il » ne sont pas des mots.
        if "'" in mot:
            if re.fullmatch(r"\w'[^-]*", mot):
                continue
            mot = mot.replace("'", "")
        debuts = ["", *(p for u in d for p in prefixes.get(u, ()))]
        for forme in (debut + f for f in formes(mot, d, regles) for debut in debuts):
            net = normaliser(forme.replace("-", ""))
            if re.fullmatch(r"[A-Z]+", net) and LONGUEUR_MIN <= len(net) <= LONGUEUR_MAX and re.search(r"[AEIOUY]", net):
                mots.add(net)
    return sorted(mots)


def compresser(mots: list[str]) -> tuple[str, list[str]]:
    """Chaque mot : une minuscule (nombre de lettres à ôter au mot précédent), puis les lettres à ajouter. Les couples de
    signes les plus fréquents sont ensuite remplacés par un seul signe, encore et encore."""
    morceaux, avant = [], ""
    for mot in mots:
        commun = 0
        while commun < min(len(mot), len(avant)) and mot[commun] == avant[commun]:
            commun += 1
        morceaux.append(chr(ord("a") + len(avant) - commun) + mot[commun:])
        avant = mot
    texte = "".join(morceaux)
    regles = []
    while len(regles) < REGLES_MAX:
        couples = Counter(map("".join, zip(texte, texte[1:])))
        # Plusieurs couples par passage, sans signe en commun : bien plus rapide, à peine moins serré.
        pris: set[str] = set()
        ajoutes = 0
        for couple, nombre in couples.most_common(60):
            if nombre < 40 or len(regles) >= REGLES_MAX or ajoutes >= 12:
                break
            if pris & set(couple):
                continue
            pris |= set(couple)
            texte = texte.replace(couple, chr(0x100 + len(regles)))
            regles.append(couple)
            ajoutes += 1
        if ajoutes == 0:
            break
    return texte, regles


def lire_courants(mots: set[str]) -> list[str]:
    source = (DOSSIER / "courants.ts").read_text(encoding="utf-8")
    bruts = re.search(r"`([^`]*)`", source).group(1).replace("’", "").split()
    absents = [m for m in bruts if normaliser(m) not in mots]
    if absents:
        sys.exit(f"Mots courants absents du dictionnaire : {' '.join(absents)}")
    return sorted({normaliser(m) for m in bruts})


def compter(mots: list[str]) -> Counter:
    compte = Counter()
    for mot in mots:
        compte.update({mot[i : i + n] for n in (2, 3) for i in range(len(mot) - n + 1)})
    return compte


def main() -> None:
    mots = lire_mots()
    texte, regles = compresser(mots)
    DOSSIER.mkdir(exist_ok=True)
    (DOSSIER / "mots.ts").write_text(
        f"{ENTETE}/** Nombre de mots. */\nexport const NOMBRE_DE_MOTS = {len(mots)};\n"
        "/** Le signe U+0100 + i vaut les deux signes de rang 2i et 2i + 1. */\n"
        f'export const REGLES =\n  "{"".join(regles)}";\n'
        f'export const MOTS_COMPRESSES =\n  "{texte}";\n',
        encoding="utf-8",
    )
    print(f"{len(mots)} mots, {(DOSSIER / 'mots.ts').stat().st_size / 1024:.0f} Ko")
    courants = lire_courants(set(mots))
    tous, connus = compter(mots), compter(courants)
    lettres = [(l, n) for l, n in tous.most_common() if n >= MOTS_MIN and connus[l] >= COURANTS_MIN and l not in ECARTEES]
    (DOSSIER / "lettres.ts").write_text(
        f"{ENTETE}/** Les lettres que la bombe peut montrer et le nombre de mots qui les contiennent, des plus faciles aux plus rares. */\n"
        f"export const LETTRES: readonly (readonly [lettres: string, mots: number])[] = [\n"
        + "".join(f'  ["{l}", {n}],\n' for l, n in lettres)
        + "];\n",
        encoding="utf-8",
    )
    print(f"{len(courants)} mots courants, {len(lettres)} suites de lettres, de {lettres[0]} à {lettres[-1]}")


if __name__ == "__main__":
    main()

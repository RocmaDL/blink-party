"""Typographie française : espace insécable (U+00A0) avant « : ; ! ? » et
à l’intérieur des guillemets « ». Ne touche ni au code (`…`, blocs ```), ni
aux balises, styles et scripts HTML, ni aux URL.

Usage : python3 outils/typo_fr.py fichier.md [fichier.html …]
Appelé aussi par generer.py sur planche.html et maquettes/ecrans.html.
"""
import re
import sys

NBSP = " "


def _texte(s):
    s = re.sub(r"(?<=[^\s (\[|]) ([:;!?])(?=[\s )\]<|*]|$)", NBSP + r"\1", s)
    s = re.sub(r"« ", "«" + NBSP, s)
    s = re.sub(r" »", NBSP + "»", s)
    return s


def markdown(src):
    out, dans_bloc = [], False
    for ligne in src.split("\n"):
        if ligne.lstrip().startswith("```"):
            dans_bloc = not dans_bloc
            out.append(ligne)
            continue
        if dans_bloc:
            out.append(ligne)
            continue
        gardes = []

        def garder(m):
            gardes.append(m.group(0))
            return f"\x00{len(gardes) - 1}\x00"
        ligne = re.sub(r"`[^`]*`|https?://[^\s)|]+", garder, ligne)
        ligne = _texte(ligne)
        out.append(re.sub(r"\x00(\d+)\x00", lambda m: gardes[int(m.group(1))], ligne))
    return "\n".join(out)


def html(src):
    morceaux = re.split(r"(<style[\s\S]*?</style>|<script[\s\S]*?</script>|<[^>]+>)", src)
    return "".join(m if m.startswith("<") else _texte(m) for m in morceaux)


if __name__ == "__main__":
    for chemin in sys.argv[1:]:
        with open(chemin, encoding="utf-8") as fh:
            src = fh.read()
        res = html(src) if chemin.endswith(".html") else markdown(src)
        if res != src:
            with open(chemin, "w", encoding="utf-8") as fh:
                fh.write(res)
            print("corrigé :", chemin)

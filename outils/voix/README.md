# Voix off du jeu

Une seule voix, clonée de `docs/video/film-2/source/voix/ref.wav`, pour les astuces, les mini-jeux et les films.
Sortie : `apps/web/public/voix/<id>.ogg` (avec sa copie `.mp3` pour Safari d’avant 18.4) et `packages/shared/src/voix.json` (texte et durée de chaque réplique).

`repliques.json` est la source : un identifiant, une phrase. Les clés `film.…` ne servent qu’aux films.

## Refaire les voix sur Google Colab

Sur une carte T4, les 41 prises en trois versions ont pris 6 min 36 s (28/12/2026).

```bash
python3 outils/voix/colab.py                 # écrit colab.ipynb, à ouvrir sur Colab avec un GPU : il rend prises-voix.zip
bash outils/colab/colis.sh colis.tgz         # à envoyer avec prises-voix.zip dans /content
```

Dans le notebook :

```bash
!mkdir -p /content/blink && tar xzf /content/colis.tgz -C /content/blink
!bash /content/blink/outils/colab/travail.sh           # « voix » : les voix seules ; « films intro » : un film seul
```

`RETOUR_PRET` annonce `/content/retour.zip` : `voix/`, `presentations/`, `films-voix/`, `voix.json`, `presentations.json` et
`mots.json`. Ranger les deux premiers dans `apps/web/public/`, les deux `.json` suivants dans `packages/shared/src/`.

Les films, eux, ne vont pas plus vite sur Colab : leur calcul se fait sur le processeur.

## Refaire une réplique sur le PC

```bash
PY=~/.config/VoiceStudio/runtime/project/.venv/bin/python
bash outils/lourd.sh $PY outils/voix/generer.py --seulement chaos.recul --graine 61
bash outils/lourd.sh $PY outils/voix/decouper.py
```

`decouper.py` réécoute chaque prise et ne livre pas une réplique mal dite : il la liste, à refaire avec une autre graine.
Une phrase courte se refait seule : dite d’une traite avec d’autres, elle garde parfois un bout de la précédente.

Un texte modifié demande de refaire sa voix, puis le film qui s’en sert (`outils/films/README.md`). En attendant,
`python3 outils/voix/decouper.py --textes` recopie les textes dans `voix.json` : une réplique dont la voix n’est plus juste y
perd son `ms`, la télé montre alors son texte et se tait. Les répliques qui attendent une voix sont dans `a-refaire.md`.

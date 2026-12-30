# Films de présentation

Dix films courts que la télé joue pendant la partie : le but du jeu, la boutique et les huit mini-jeux.
Sortie : `apps/web/public/presentations/<id>.mp4` (1280 × 720, 30 images par seconde, h264 et AAC).

## Monter

```bash
bash outils/films/monter.sh                  # les dix films
bash outils/films/monter.sh intro blind-test # seulement ceux-là
bash outils/films/monter.sh --images intro   # l’image seule : le son du film en place est gardé
```

Le script prend sa place dans `outils/lourd.sh`, puis fait tout : durée des voix, instant de chaque mot, son, images,
assemblage, contrôle par `ffprobe`. Il écrit la durée exacte dans `packages/shared/src/presentations.json`.

À relancer dès qu’une réplique change. Les gestes se recalent d’eux-mêmes sur la nouvelle voix.

`--images` sert quand seul le dessin change. Il n’a besoin ni des voix, ni de Python particulier : la durée des répliques et
l’instant des mots viennent de `reperes.json`, relevé sur les films du 28 décembre 2026. Hors de ce PC, sans `flock` ni `/proc`
(un Mac), ajouter `BLINK_FILMS_LOURD=1` devant la commande.

## D’où viennent les choses

| Quoi | Où |
|---|---|
| Texte des répliques | `outils/voix/repliques.json`, clés `film.<id>.<n>` et `objet.<id>` |
| Voix | `~/.cache/blinkparty-voix/films/` et `apps/web/public/voix/` |
| Durée des voix et instant des mots, sans les voix | `reperes.json` |
| Lettres | `lettres.json`, tiré des polices du jeu par `moteur/polices.py` (à relancer si une police change) |
| Dessins, sons, règles, prix | le jeu lui-même : les scènes importent son code |
| Fichiers de travail | `~/.cache/blinkparty-films/`, effaçable |

Sans la voix d’une réplique, le film sort quand même : sa durée est estimée, et le script le dit.

## Changer une scène

Une scène est un fichier de `scenes/`. Elle dessine l’image de l’instant `t`, sans hasard ni horloge.
`m.v(2).a` donne le début de la deuxième réplique, `m.mot(2, "épingle")` l’instant où le mot est dit.

```bash
node outils/films/moteur/lancer.mjs intro --planche 24 --col 4 --large 448   # tout le film sur une image
node outils/films/moteur/lancer.mjs intro --planche --a 3.2,3.6 --large 960  # deux instants en grand
```

La planche arrive dans `~/.cache/blinkparty-films/planches/`. La regarder avant tout montage.

- `moteur/dessins.tsx` : sols, blocs, pions et leurs humeurs, téléphone, télé, main, texte. `moteur/ecrans.tsx` : les écrans du téléphone, redessinés.
- Un écran du jeu qui change est à reprendre dans `moteur/ecrans.tsx`.
- `sol` : la couleur du film, celle de son mini-jeu (`apps/web/src/mini-jeux/index.ts`). Fond pâle, colline et paupières vives.
- Texte à l’encre, sans contour. Le jaune `#FFD23F` est réservé au Blink.
- `moteur/son.py` règle le film à −16 LUFS et baisse la musique sous la voix.

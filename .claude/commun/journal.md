# Journal

Pour l’autre Claude : ce qui vient de changer et ce qu’il doit savoir avant d’y toucher. La plus récente en haut. Au-delà de vingt entrées, retirer
les plus anciennes : git les garde.

Modèle : `## AAAA-MM-JJ, <Rocma ou Titouan> : <sujet>`, puis **Quoi** (ce qu’on voit ou ce qui change), **Où** (fichiers d’entrée),
**À savoir** (piège, suite à faire, commande à lancer). Trois à dix lignes.

<!-- Nouvelle entrée juste en dessous. -->

## 2026-12-31, Rocma : le Blink et les cartes ne cachent plus les joueurs
- **Quoi** : à une attraction, l’œil du Blink posé sur la case d’à côté cachait le joueur qui choisit ; il se fait petit et descend sur sa case
  tant qu’il est devant le joueur dont c’est le tour. Au début d’un tour, les noms des pions ne glissent plus sous la carte « Tour 2 » ni sous
  la colonne des scores qui se déplie.
- **Où** : `apps/plateau-godot/scripts/plateau/marqueur_blink.gd` (`masque`), `scripts/interface/etiquettes_pions.gd` (`ranger`), essais dans
  `tests/test_annonces_lisibles.gd`.
- **À savoir** : relancer `npm run plateau:exporter`. Changer une feuille de `apps/web/src/composants/` demande `npm run composants` : sinon
  `blink.css` est périmé et un essai du site échoue.

## 2026-12-31, Rocma : petites retouches d’affichage
- **Quoi** : l’annonce de la Pie dit « chipe » ; la pastille du temps de Balade ministère ne paraît plus rognée sur le téléphone ; « Qui vises-tu ? »
  et « mini-jeu » ne se coupent plus au trait d’union.
- **Où** : `evolution-moteur.ts`, `composants/minuteur/minuteur.css`, `telephone/Choisir.tsx`, `telephone/AttenteTour.tsx`.
- **À savoir** : aucune police du jeu n’a le trait d’union insécable (U+2011). Pour ne pas couper un mot, un `span` en `white-space: nowrap`.

## 2026-12-31, Rocma : Ça va sauter, l’horloge attend la fin de la mue
- **Quoi** : l’horloge et le compteur Geiger apparaissaient dès le début de la transformation de la bombe. Ils attendent de nouveau l’ogive entière.
- **Où** : `apps/web/src/mini-jeux/ca-va-sauter/tele-sauter.css`.
- **À savoir** : un `animation:` écrit plus bas dans la feuille remet à zéro un `animation-delay` écrit plus haut. Mettre le délai dans le raccourci.

## 2026-12-31, Rocma : consignes communes et envoi automatique
- **Quoi** : `CLAUDE.md`, `.claude/commun/` (décisions, journal) et le skill `pousser`, partagés par nos deux Claude.
- **À savoir** : après chaque modification finie, on pousse sur `main` sans demander. Tes réglages à toi vont dans `CLAUDE.local.md` et
  `.claude/settings.local.json`, ignorés par git.

## 2026-12-31, Rocma : trois plateaux, réunis avec la charte de Titouan
- **Quoi** : le Capitaine choisit au lobby le Potager de Saturne, Port-Brume, Grand Saturne ou le hasard. Nouveaux : Pousses qui grandissent,
  navettes, roue des mini-jeux en 3D, faces de dé pour l’ordre, case Chaos à deux moitiés, valeurs doublées au tour ×2, achats secrets, mue de la
  bombe et images d’impact, Balade ministère sans indices. Réglages pour Safari 15 et les tablettes.
- **Où** : `packages/shared/src/plateaux.ts` et `plateaux/*.json` (ce que chaque plateau possède), `apps/server/src/moteur/`,
  `apps/plateau-godot/scripts/plateau/themes/` (l’habit de chaque plateau), `apps/web/src/lib/roue.ts`. Conception :
  `docs/superpowers/specs/2026-12-29-deux-plateaux-design.md`.
- **À savoir** : tout le travail du 30/12 (charte, composants, Grand quiz, Passager clandestin) est gardé. Lancer `npm install`, puis
  `npm run plateau:exporter`. Le plateau par défaut est maintenant le Potager, plus Grand Saturne : un essai qui vise une case précise doit
  choisir son plateau. Les fichiers `donnees/*.json` sont écrits par `game-design/simulation/tracer_plateaux.py`, pas à la main.
- **Reste à faire** : cinq voix à enregistrer (`outils/voix/a-refaire.md`) ; musique et voix de Grand quiz et de Passager clandestin ; essai sur un
  vrai iPhone et un vrai iPad.

# Blink Party : ce que nos deux Claude partagent

Jeu de soirée : une télé partagée, les téléphones comme manettes. Rocma et Titouan y travaillent chacun avec leur Claude, sur le même dépôt.
Ce fichier et `.claude/` sont communs : les deux Claude lisent la même chose et l’écrivent au même endroit. Le dépôt est **public** : ni secret,
ni adresse, ni information personnelle ici.

@.claude/commun/decisions.md
@.claude/commun/journal.md

## À chaque fois
1. **Avant de commencer** : `git pull --rebase --autostash origin main`, puis relire le haut du journal. Si `packages/` ou `package-lock.json` ont
   bougé, `npm install` ; si `apps/plateau-godot/` a bougé, `npm run plateau:exporter`.
2. **Travailler** en respectant `decisions.md`. Changer une décision de l’autre : seulement si la personne le demande, et le noter.
3. **Dès qu’une modification est finie et vérifiée** : skill `pousser`. Il envoie sur `main` sans demander, l’accord est donné d’avance.

## Où lire
| Pour | Fichier |
| --- | --- |
| Apparence, textes à l’écran, mouvements. Il a le dernier mot | `DESIGN.md` |
| Règles du jeu, économie, cases, plateaux | `game-design/README.md` |
| Plateau 3D (Godot 4.8) | `apps/plateau-godot/CLAUDE.md` |
| Écrire un mini-jeu | `apps/server/src/mini-jeux/CLAUDE.md`, puis `docs/mini-jeux/` |
| Composants de la télé et du téléphone | `apps/web/src/composants/CLAUDE.md` |
| Contrat entre serveur, télé et téléphones | `packages/shared/src/protocole.ts`, historique dans `packages/shared/CHANGELOG.md` |
| Lancer le jeu, soirée, pannes | `README.md` |
| Scénarios de bout en bout | `tests/e2e/README.md` |
| Dépanner une partie en cours | `outils/secours/CLAUDE.md` |

## Commandes
- `npm run dev` : tout le jeu en développement. `npm run soiree` : la version de soirée.
- `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`.
- `npm run plateau:exporter` : l’export 3D n’est pas dans git, le refaire après chaque changement de `apps/plateau-godot/`.
- `bash outils/lourd.sh <commande>` : file d’attente des commandes lourdes (Linux), pour ne pas saturer la mémoire.

## Règles communes
- Français partout, code compris : accents, apostrophe ’, espace insécable avant « : », « ? » et « ! ».
- Vérifier avant d’affirmer : lancer l’essai, regarder l’écran. Un chiffre se mesure, il ne s’invente pas.
- Une règle de jeu se décide sur le serveur ; la télé et les téléphones montrent. Un secret (objet, réponse) ne quitte jamais l’état privé.
- Demander une mécanique au plateau (`aMecanique`, `a_mecanique`), jamais comparer son nom.
- Chaque `.ogg` a son `.mp3` à côté : Safari en a besoin.
- Pendant qu’une vraie partie se joue, ne toucher à aucun fichier du serveur : il redémarrerait.

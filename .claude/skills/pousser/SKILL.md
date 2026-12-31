---
name: pousser
description: À utiliser dès qu’une modification du dépôt Blink Party est finie (code, dessin, son, règle, texte, documentation), sans attendre qu’on le demande, et quand quelqu’un dit « pousse », « push », « envoie sur GitHub », « récupère le travail de Titouan » ou « de Rocma », ou quand un push est refusé.
---

# Pousser sur main

Rocma et Titouan travaillent chacun avec leur Claude sur le même dépôt. Chaque modification finie part aussitôt sur `main`, pour que
l’autre parte toujours de la dernière version. **L’accord est donné d’avance** (Rocma, 31/12/2026) : ne pas demander, pousser, puis le dire.

## Quand

| Situation | Geste |
| --- | --- |
| La modification demandée marche : l’essai qui la concerne passe et, si elle se voit, l’écran a été regardé | pousser tout de suite, une modification par envoi |
| Elle est à moitié faite, ou un essai échoue | finir d’abord ; rien de cassé ne va sur `main` |
| Question, lecture, essai jetable | rien à envoyer |
| La personne dit de ne pas pousser | ne pas pousser |

## Comment

1. **Mettre à jour les textes que la modification rend faux** : `grep` l’ancienne valeur dans `game-design/`, `DESIGN.md` et `decisions.md`.
2. **Écrire l’entrée du journal**, en haut de `.claude/commun/journal.md`, sur le modèle qui y est donné. Une décision de Rocma ou de Titouan
   va aussi dans `.claude/commun/decisions.md`.
3. **Envoyer**, en nommant les fichiers de cette modification et le journal :

   ```bash
   bash .claude/skills/pousser/pousser.sh "Boutique : l’étal garde son stock d’ouverture" apps/server/src/moteur/vues.ts apps/server/tests/halte.test.ts .claude/commun/journal.md
   ```

   Message en français, `Sujet : ce qui change`, sans ligne d’attribution. Prévoir plusieurs minutes si du code change : lancer en arrière-plan.
   Le script cherche les secrets, commite, récupère le travail de l’autre, relance lint, types, essais et build, puis pousse.
4. **Dire** en une phrase ce qui est parti, avec le numéro du commit, et ce qui n’a pas été contrôlé.

## Si le script s’arrête

Rien n’est parti. Le code de sortie dit pourquoi.

| Code | Cause | Suite |
| --- | --- | --- |
| 2 | message, fichiers ou journal manquants, réseau | corriger et relancer |
| 3 | conflit avec le travail de l’autre | suivre « Conflit » ci-dessous |
| 4 | secret ou fichier interdit | le retirer du commit ; le dépôt est public |
| 5 | un contrôle échoue | corriger la cause, puis relancer avec les fichiers corrigés |

### Conflit
1. `git pull --rebase --autostash origin main`. Regarder `git status` même si la commande réussit : une modification pas encore commitée peut être
   en conflit elle aussi, et sa copie reste alors dans `git stash list`.
2. Garder **les deux** intentions : le haut du journal et `decisions.md` disent ce que l’autre a voulu.
3. Relire sa propre entrée de journal : un chiffre ou un fichier cité a pu changer avec le travail de l’autre.
4. `git add` des fichiers résolus, `GIT_EDITOR=true git rebase --continue`, puis `bash .claude/skills/pousser/pousser.sh --reprendre`. Si rien n’était
   encore commité : `git restore --staged .`, puis l’envoi normal.

Deux choix de Rocma et de Titouan qui se contredisent, sans que le journal tranche : demander à la personne, ne pas choisir à sa place.

## Toujours demander avant

L’accord couvre l’envoi normal sur `main`, rien d’autre. Demander avant de forcer un push, de réécrire l’historique, de supprimer une branche,
de sauter un contrôle, d’effacer le travail de l’autre, de reconstruire le jeu installé ou de redémarrer un serveur.

# 07. Règles générales

Règles revues le 28 décembre 2026 après la première vraie soirée : en cas de doute, `docs/superpowers/specs/2026-12-28-retours-soiree.md` l’emporte. La boucle courante (tour par tour) est décrite dans `01-boucle-de-tour.md` ; les durées viennent de `apps/server/src/moteur/reglages.ts` (`dureeTourSecondes`, `toursPour`) et de `packages/shared/src/rythme.json`.

## Préréglages de durée et nombre de tours

Le chef choisit 60, 90 ou 120 minutes ; 90 par défaut. Le moteur calcule le nombre de tours et affiche l’heure de fin estimée dans le lobby.

**Formule.**

- Durée d’une manche : `18 + 35 × N + 330` secondes (N = joueurs présents au lancement ; 18 s d’annonce, 35 s de plateau par joueur, 330 s de mini-jeu tout compris ; voir `01-boucle-de-tour.md`).
- Temps réservé hors manches : 420 s (`duree.ouverture_et_fin_s` : règles, bonus et classement final).
- Nombre de tours : `arrondi((durée × 60 − 420) / durée d’une manche)`, 6 au moins pour que le plateau ait le temps de s’ouvrir, 12 au plus.

| Durée | 3 joueurs | 4 joueurs | 5 joueurs | 6 joueurs | 7 joueurs | 8 joueurs | 9 joueurs | 10 joueurs |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 60 min | 7 | 7 | 6 | 6 | 6 | 6 | 6 | 6 |
| **90 min** | 11 | 10 | 10 | 9 | 8 | 8 | 8 | 7 |
| 120 min | 12 | 12 | 12 | 12 | 11 | 11 | 10 | 10 |

(Durées de manche : 453 s, 488 s, 523 s, 558 s, 593 s, 628 s, 663 s, 698 s de 3 à 10 joueurs.)

**À neuf et dix joueurs.** Dix joueurs au plus depuis le 1er janvier 2027 (décision de Rocma). Mesuré ce jour-là avec les faux téléphones du simulateur, qui répondent vite : 24 parties de 90 minutes à dix, sur le Potager et Port-Brume, ont fait 7 tours et duré de 70 à 92 minutes, sans anomalie. « Trait pour trait », où chacun dessine une fois, y prend 14 minutes.

La longueur de la partie ne change plus le prix du Blink : 20, 30 puis 40 pièces, le même pour toute la table (`02-economie.md`). Personne n’est pressé et les mini-jeux n’ont pas tous la même longueur : l’heure de fin est une estimation, et le lobby le dit.

Pour un essai, `BLINK_TOURS_MAX` plafonne le nombre de tours (`README.md`).

## Réglages du chef de partie

| Réglage | Choix | Valeur par défaut |
| --- | --- | --- |
| Durée | 60, 90 ou 120 minutes | 90 |
| Préréglage | « Fête » (rattrapage, ordre de priorité du dernier) ou « Compétition » (pas de rattrapage, tirage pour l’ordre) | Fête |
| Mini-jeux exclus | Liste à cocher | Aucun |
| Plateau | Un seul le 31 | Potager de Saturne |
| Langue | Français ou anglais, passée aux mini-jeux | Français |
| Couper le son de la télé | Oui / Non | Non |
| Accepter les arrivées en cours de partie | Oui / Non | Oui |

Seul le chef modifie ces réglages, depuis son téléphone, avant le lancement. Une fois lancée, la partie ne change plus de réglage.

## Rattrapage

Voir `02-economie.md`. En résumé : actif seulement si 1 Blink d’écart au moins entre le premier et le dernier, les ⌈N/4⌉ derniers concernés, plafonné à 6 pièces de valeur par tour, annoncé à l’écran. Coupé dans le préréglage « Compétition ».

## Égalités

| Situation | Règle |
| --- | --- |
| Classement général en cours (pour l’ordre de priorité) | Blinks, puis pièces, puis tirage unique par tour |
| Classement final | Blinks (bonus compris), puis pièces, puis tirage animé à l’écran (PRD) |
| Égalité dans une catégorie de bonus | Le moins bien classé l’emporte, puis tirage |
| Classement d’un mini-jeu | Impossible : le mini-jeu rend un classement sans ex æquo (`08-contrat-mini-jeu.md`) |
| Deux joueurs se partagent la première place après tirage | Partage impossible : le tirage rend un seul vainqueur ; les autres suivent dans l’ordre du tirage |

Tirage animé : 8 s, un gros curseur qui s’arrête sur un joueur, les égalités traitées une à une.

## Déconnexion et retour

Statuts d’un joueur : connecté, déconnecté, en veille.

| Événement | Règle |
| --- | --- |
| Déconnexion | La partie ne s’arrête jamais. Le joueur apparaît grisé avec une icône. |
| Phase objets et dé | Dé lancé automatiquement après 1,5 s (`auto_absent`). Aucun objet utilisé. |
| Route | Route par défaut, après 1,5 s. |
| Achat du Blink | Aucun : un absent passe sans qu’on lui pose la question. |
| Boutique et attractions | Aucun achat, aucune halte en passant devant. |
| Présent, mais endormi | Rien ne se joue tout seul : la table le réveille. Après 30 s, le Capitaine peut jouer à sa place le choix par défaut. |
| Mini-jeu | Classé dernier (PRD), sauf si le mini-jeu autorise le retour (`08-contrat-mini-jeu.md`). Il reçoit les gains du dernier rang. |
| Retour | Il reprend la main à l’étape en cours, profil, pièces, Blinks et objets intacts. Retour pendant un mini-jeu : voir le contrat. |
| Objet utilisé contre lui | Autorisé (`01-boucle-de-tour.md`). |
| 2 tours consécutifs d’absence | « En veille » : il n’est plus ciblable par les objets ; son pion reste. |
| 4 tours consécutifs d’absence | Il est retiré de la partie : son pion disparaît à la fin du tour et son rang est fixé. S’il revient ensuite, il devient spectateur. S’il ne devait plus rester que deux joueurs, un bot prend sa place, comme après « Quitter » : à deux, aucun mini-jeu ne se joue. |
| À trois, un absent depuis un tour entier | Pas de mini-jeu ce tour-ci, et la télé dit pourquoi. Joué à deux, il serait annulé à la fin. |
| Retrait sans retour | Les joueurs restants ne reçoivent pas de compensation. |

Moins de 3 joueurs connectés pendant plus de 2 minutes : le chef voit une alerte et peut terminer la partie. La partie continue sinon.

## Départ du chef

Règle du PRD : le rôle passe au joueur connecté depuis le plus longtemps, et reste à ce joueur si l’ancien chef revient. Ajouts :

- Si personne ne peut prendre le rôle (tous déconnectés), la partie continue en automatique jusqu’au retour d’au moins un joueur.
- Le chef perd ses réglages à la transmission ; le moteur garde ceux fixés au lancement.
- Le nouveau chef est annoncé sur la télé et sur son téléphone.

## Joueur qui arrive en cours de partie

**Permis jusqu’à la fin du tour 3, interdit ensuite** (valeur à tester), tant que la partie compte moins de 10 joueurs et que le chef a coché « Accepter les arrivées ».

| Élément | Règle |
| --- | --- |
| Pièces à l’arrivée | Médiane des pièces actuelles |
| Blinks à l’arrivée | Minimum actuel des Blinks (jamais plus que le dernier) |
| Objets | Aucun |
| Position | Case A0, ou l’emplacement du dernier joueur |
| Entrée | Au début du tour suivant. Le joueur regarde le tour en cours en spectateur. |
| Mini-jeu | Il joue à partir du tour suivant |
| Après le tour 3 | Il peut rejoindre comme spectateur (voit la télé et le classement), mais ne joue pas  |

Pourquoi tard permis : la soirée du 31 voit des gens arriver. Pourquoi plafonné au tour 3 : après, le décalage de pièces et d’objets rend les règles d’arrivée injustes et complexes.

## Fin de partie

Dernier tour terminé : 3 catégories de Blinks filants, quel que soit le nombre de joueurs (`06-bonus-de-fin.md`, `bonus_fin.categories_tirees`), tirage éventuel, classement final avec les 3 premiers sur un podium, puis retour au lobby (même code, mêmes joueurs) pour rejouer.

# 07. Règles générales

Valeurs de départ à valider en test.

## Préréglages de durée et nombre de tours

Le chef choisit 30, 60 ou 90 minutes. Le moteur calcule le nombre de tours et affiche l’heure de fin estimée dans le lobby.

**Formule.**

- Durée d’un tour : `58 + 7,5 × N + 188` secondes (N = joueurs présents au lancement ; voir `01-boucle-de-tour.md`).
- Temps réservé hors tours : 420 s (règles et annonce des catégories : 2 min ; bonus et classement final : 5 min).
- Nombre de tours : `arrondi((durée × 60 − 420) / durée d’un tour)`, minimum 4.

| Durée | 3 joueurs | 4 joueurs | 5 joueurs | 6 joueurs | 7 joueurs | 8 joueurs |
| --- | --- | --- | --- | --- | --- | --- |
| 30 min | 5 | 5 | 5 | 5 | 5 | 5 |
| 60 min | 12 | 12 | 11 | 11 | 11 | 10 |
| 90 min | 19 | 18 | 18 | 17 | 17 | 16 |

(Durées de tour : 268 s, 276 s, 284 s, 291 s, 298 s, 306 s de 3 à 8 joueurs.)

Le prix du Blink suit le nombre de tours (`02-economie.md`). Un mini-jeu qui dépasse son temps nominal retarde l’heure de fin ; le lobby l’indique comme « estimation ».

Le chef peut aussi fixer **à la main** un nombre de tours (de 4 à 20), l’heure de fin se recalcule.

## Réglages du chef de partie

| Réglage | Choix | Valeur par défaut |
| --- | --- | --- |
| Durée | 30, 60 ou 90 minutes | 60 |
| Préréglage | « Fête » (rattrapage, ordre de priorité du dernier) ou « Compétition » (pas de rattrapage, tirage pour l’ordre) | Fête |
| Mini-jeux exclus | Liste à cocher | Aucun |
| Plateau | Un seul le 31 | Anneau et navettes |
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
| Phase objets et dé | Dé lancé automatiquement à la fin de la phase (15 s au maximum). Aucun objet utilisé sauf ceux déjà enregistrés. |
| Route | Route par défaut. |
| Achat du Blink | Automatique si les pièces suffisent. |
| Boutique | Aucun achat. |
| Mini-jeu | Classé dernier (PRD), sauf si le mini-jeu autorise le retour (`08-contrat-mini-jeu.md`). Il reçoit les gains du dernier rang. |
| Retour | Il reprend la main à l’étape en cours, profil, pièces, Blinks et objets intacts. Retour pendant un mini-jeu : voir le contrat. |
| Objet utilisé contre lui | Autorisé (`01-boucle-de-tour.md`). |
| 2 tours consécutifs d’absence | « En veille » : il n’est plus ciblable par les objets ; son pion reste. |
| 4 tours consécutifs d’absence | Le chef peut le retirer de la partie ; son pion disparaît à la fin du tour et son rang est fixé. S’il revient ensuite, il devient spectateur. |
| Retrait sans retour | Les joueurs restants ne reçoivent pas de compensation. |

Moins de 3 joueurs connectés pendant plus de 2 minutes : le chef voit une alerte et peut terminer la partie. La partie continue sinon.

## Départ du chef

Règle du PRD : le rôle passe au joueur connecté depuis le plus longtemps, et reste à ce joueur si l’ancien chef revient. Ajouts :

- Si personne ne peut prendre le rôle (tous déconnectés), la partie continue en automatique jusqu’au retour d’au moins un joueur.
- Le chef perd ses réglages à la transmission ; le moteur garde ceux fixés au lancement.
- Le nouveau chef est annoncé sur la télé et sur son téléphone.

## Joueur qui arrive en cours de partie

**Permis jusqu’à la fin du tour 3, interdit ensuite** (valeur à tester), tant que la partie compte moins de 8 joueurs et que le chef a coché « Accepter les arrivées ».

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

Dernier tour terminé : 2 catégories de bonus (`06-bonus-de-fin.md`), tirage éventuel, classement final avec les 3 premiers sur un podium, puis retour au lobby (même code, mêmes joueurs) pour rejouer.

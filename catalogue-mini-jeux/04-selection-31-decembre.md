# Sélection pour le 31 décembre 2026

Cette sélection répond à l’objectif du PRD : 4 à 6 mini-jeux, dont au moins deux qui se renouvellent par leur contenu, plus une version minimale garantie de 3 mini-jeux. Les durées et les efforts sont des **estimations de design** ; l’effort est exprimé pour une équipe web, hors socle (S : un jour ou moins, M : un à trois jours, L : plus de trois jours, par développeur).

## Les six mini-jeux

| # | Mini-jeu Blink | Type | Famille | Minutage estimé | Joueurs | Effort | Renouvelé par | Dépendances risquées |
|---|---|---|---|---|---|---|---|---|
| 1 | Quiz éclair (Q1) | Culture | 04 | 190 s, soit 3 min 10 | 3 à 8 | S | 120 questions | Aucune |
| 2 | Pont secret (E2) | Choix secrets, paris | 08 | 158 s, soit 2 min 38 | 3 à 8 | S | Hasard (pas de contenu) | Aucune |
| 3 | Faux fait (R1) | Bluff | 02 | 195 s, soit 3 min 15 | 3 à 8 | M | 40 questions vérifiées | Saisie de texte |
| 4 | Mot de travers (S1) | Parole, déduction | 03 | 185 s, soit 3 min 05 | 4 à 8 | M | 60 paires de mots | Saisie de texte |
| 5 | Vente aux enchères (E1) | Enchères | 08 | 174 s, soit 2 min 54 | 3 à 8 | M | 40 objets, valeurs tirées | Aucune |
| 6 | Légende truquée (D1) | Dessin, bluff | 01 | 195 s, soit 3 min 15 | 3 à 8 | L | 40 consignes | Canevas tactile, transport des dessins |

Les minutages comptent l’explication de 15 s, le jeu et les résultats de 15 s. Avec 15 à 30 s de transitions entre écrans (estimation), les six tiennent dans la fourchette de 3 à 4 minutes du PRD ; Pont secret (2 min 38) et Vente aux enchères (2 min 54) sont les plus courts et laissent de la marge. Le détail du calcul est dans chaque fiche.

**Quatre mini-jeux se renouvellent par leur contenu** (Quiz éclair, Faux fait, Mot de travers, Légende truquée), contre deux demandés. Mot de travers couvre Undercover, cité par le PRD ; Quiz éclair couvre le quiz.

## Pourquoi ces six

- **Équilibre des types.** Culture (Quiz éclair), bluff écrit (Faux fait), parole et déduction (Mot de travers), enchères (Vente aux enchères), dessin (Légende truquée), anticipation sans contenu (Pont secret). Aucun jeu nerveux, aucun jeu à capteur.
- **Dépendances risquées écartées.** Pas de caméra, pas de micro, pas d’audio sur la télé, pas d’API externe. Le blind test du PRD reste hors liste tant que la source d’extraits n’est pas vérifiée (voir plus bas).
- **Un seul gros morceau technique.** Seule Légende truquée (canevas, dessins sur la télé) demande une brique nouvelle. Si elle glisse, on joue à cinq mini-jeux, ce qui reste dans la cible du PRD.
- **Briques partagées.** Quiz éclair et Faux fait partagent le vote et la saisie ; Pont secret et Vente aux enchères partagent le mécanisme de choix secret simultané ; Mot de travers partage les rôles secrets avec les autres jeux de déduction du backlog.

## Version minimale garantie : 3 mini-jeux

| Mini-jeu | Pourquoi |
|---|---|
| **Quiz éclair** | Le plus simple, il valide le contrat de mini-jeu et se renouvelle par son contenu |
| **Faux fait** | Il apporte le bluff écrit et le vote, deuxième jeu renouvelable ; sa logique de vote sert à plusieurs jeux du backlog |
| **Pont secret** | Il demande presque rien (aucun contenu) et change du texte : un jeu de pur choix social |

Ensemble : deux jeux de contenu, un jeu sans contenu, trois mécaniques différentes (choix multiple, saisie de texte, choix secret), aucune dépendance risquée. Cela satisfait la règle du PRD « au moins deux jeux qui se renouvellent » même sans les trois suivants.

## Ordre de développement

| Ordre | Mini-jeu | Raison de la place |
|---|---|---|
| 1 | Quiz éclair | Premier mini-jeu du PRD (étape 3) ; sert de test du contrat ; il débloque une partie complète |
| 2 | Pont secret | Rapide, valide un jeu sans contenu et le choix secret simultané |
| 3 | Faux fait | Complète la version minimale ; ajoute la saisie de texte et le vote |
| 4 | Mot de travers | Rôles secrets, deux tours de saisie, vote nominatif |
| 5 | Vente aux enchères | S’appuie sur le choix secret du 2 ; l’économie se règle avec les premières parties de test |
| 6 | Légende truquée | Dernier car le plus lourd ; réutilise la saisie, le vote et la galerie |

La version minimale est complète dès le troisième mini-jeu. Les trois suivants sont du bonus : on s’arrête à n’importe lequel sans casser la sélection.

## À mesurer à la partie de test du 27 ou 28 décembre

- Durée réelle de chaque mini-jeu avec 8 vrais téléphones, transitions comprises (tous les chiffres de ce dossier sont des estimations).
- Lisibilité de la télé pour la galerie de dessins et la liste des réponses de Faux fait.
- Bon équilibre des points de Vente aux enchères (budget, valeurs) et de Mot de travers.
- Qualité des 120 questions du quiz et des 40 questions de Faux fait : chaque fait doit avoir une source avant d’entrer dans la liste.

## Contenu à écrire avant le 31 (estimation)

| Mini-jeu | Quantité | Remarque |
|---|---|---|
| Quiz éclair | 120 questions à 4 choix | Réponse vérifiée pour chacune |
| Faux fait | 40 questions à trou | Vérité vérifiée pour chacune |
| Mot de travers | 60 paires de mots | Paires proches, pas trop connues |
| Légende truquée | 40 consignes absurdes | Version familiale uniquement |
| Vente aux enchères | 40 noms d’objets | Valeurs tirées par le serveur |

## Piste conditionnelle : blind test

Le PRD le cite. Il remplacerait Pont secret en sixième position **si** trois choses sont vérifiées avant le 22 décembre (estimation de calendrier) : l’API d’extraits (par exemple Deezer) donne un accès autorisé à des extraits lisibles depuis le navigateur de la télé ; ses conditions d’utilisation permettent l’usage ; la lecture audio démarre sur la télé (un clic sur la télé au lancement de partie lève le blocage de lecture automatique habituel des navigateurs). Aucun de ces points n’est vérifié dans ce dossier. Fiche : `02-familles/04-quiz-et-culture.md`, fiche Q5.

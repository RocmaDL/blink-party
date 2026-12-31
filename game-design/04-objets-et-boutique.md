# 04. Objets et boutique (la Station)

Prix et effets sont des **valeurs de départ à valider en test**. Valeurs actives lues dans `apps/server/src/moteur/reglages.json` ; effets dans `apps/server/src/objets/`. Le premier Blink de la partie coûte 20 pièces, le deuxième 30, les suivants 40 ; un objet actif coûte 11 à 22 pièces : c’est ce rapport qui fabrique le dilemme du PRD (garder pour le Blink ou dépenser pour gêner).

**La boutique arrive en cours de partie** (28 décembre 2026, `docs/superpowers/specs/2026-12-28-retours-soiree.md`). Un film présente les objets à toute la table à son ouverture. Elle vend 3 objets (Dé double, Bouclier, Peau de banane), puis 6 quand le Chaos s’ouvre (plus Ancre, Main baladeuse, Demi-tour), puis les 9. Avant son ouverture, personne n’a d’objet et les cases Cadeau sont des cases +2.

Règles communes (boucle au tour par tour, `01-boucle-de-tour.md`) :

- Inventaire privé de 3 objets (`inventaire_max`), visible sur le seul téléphone du joueur.
- Un joueur utilise ses objets au début de son propre tour, avant de lancer le dé, jusqu’à 2 objets ; les effets sont immédiats. Il n’y a plus de fenêtre commune, de couches de résolution ni d’ordre de priorité entre objets.
- Un objet sans effet (cible déjà à 0 pièce, protégée) est consommé. Le téléphone grise les cibles invalides au moment du choix.
- Un joueur « en veille » (absent depuis 2 tours) ne peut pas être ciblé.
- Module d’objet : nom, prix, effet, comme le PRD.

## Catalogue (18 objets et la Graine)

Les 9 premiers sont vendus à la Station. La Graine, dixième objet actif, ne se trouve qu’à la Serre. Les 9 autres sont des idées gardées pour une extension : **aucun prix n’est fixé** (les prix du 18 décembre appartenaient à une échelle abandonnée de 4 à 14 pièces). Prix des objets actifs : `reglages.json`.

| # | Objet (nom de travail) | Prix | Effet exact | Cible | Contre-jeu |
| --- | --- | --- | --- | --- | --- |
| 1 | Dé double | 11 | Lance un second dé ; le déplacement est la somme (2 à 12) | Soi | Ancre (divise le total) |
| 2 | Dé choisi | 20 | Remplace la valeur du dé par un nombre de 1 à 6 au choix | Soi | Ancre |
| 3 | Demi-tour | 13 | Le pion avance cette fois dans le sens inverse du sens normal | Soi | Aucun |
| 4 | Clé de navette | 11 | Les 3 navettes sont ouvertes **pour ce joueur** ce tour : les trois vaisseaux viennent à quai | Soi | Aucun |
| 5 | Main baladeuse | 13 | Chipe 6 pièces au joueur choisi (ou ce qu’il a si moins de 6) | Un joueur | Bouclier |
| 6 | Bouclier | 11 | Annule le premier objet ciblant son porteur, jusqu’à son prochain tour | Soi | Aucun |
| 7 | Ancre | 13 | Le déplacement de la cible est divisé par 2 (arrondi au supérieur, minimum 1) | Un joueur | Bouclier |
| 8 | Échangeur de places | 22 | Échange la position du joueur avec celle d’un joueur choisi | Un joueur | Bouclier |
| 9 | Peau de banane | 11 | Pose un piège sur une case à 3 à 6 cases devant un joueur choisi. Le premier joueur qui **s’arrête** dessus (le poseur excepté) perd 5 pièces. Dure 3 tours. | Un joueur (sert à placer) | Aucun |
| – | Graine | 5 | Se plante au début de son tour, sur la case où l’on est : bleue ou rouge, sans Pousse. Elle devient une Pousse à la couleur du joueur. **Passer dessus ou s’y arrêter** coûte 3 pièces à tout autre joueur le tour où on la plante, 5 au suivant, 8 ensuite, le double au Crépuscule, versées au propriétaire. Deux Pousses au plus par joueur, une seule dès 5 joueurs : en planter une de plus fait faner la plus ancienne. | Soi (case actuelle) | Un autre chemin |
| 10 | Rallonge | à fixer | +2 à la valeur du dé | Soi | Ancre |
| 11 | Miroir | à fixer | Renvoie le premier objet ciblant son porteur à son lanceur | Soi | Un objet déjà renvoyé n’est pas renvoyé de nouveau |
| 12 | Assurance | à fixer | Annule la prochaine perte de pièces du joueur (case Rouge, facture, vol), ce tour et le suivant | Soi | Aucun |
| 13 | Dé limité | à fixer | Le dé de la cible ne peut pas dépasser 3 ce tour | Un joueur | Bouclier, Miroir |
| 14 | Péage | à fixer | Idée reprise par la Graine. Pose un péage sur la case du joueur ; tout autre joueur qui s’y **arrête** lui verse 2 pièces. Dure 3 tours. | Soi (case actuelle) | Assurance |
| 15 | Troc | à fixer | Échange un de ses objets au hasard avec un objet au hasard de la cible | Un joueur | Bouclier, Miroir |
| 16 | Révélateur | à fixer | La télé montre à tous un objet au hasard de l’inventaire de la cible | Un joueur | Bouclier |
| 17 | Déménageur | à fixer | Si le joueur achète un Blink ce tour, il choisit sa nouvelle place entre 2 emplacements proposés | Soi | Aucun |
| 18 | Mégaphone | à fixer | Affiche sur la télé pendant 3 s l’un de 6 messages prédéfinis | Soi | Aucun |

Le Dé double (11 pièces) paraît très fort : un joueur qui s’en sert double sa vitesse. Il est contrable par l’Ancre.

### Équilibre des prix actifs

| Famille | Objets | Prix | Idée |
| --- | --- | --- | --- |
| Courir | Dé double, Clé de navette (11), Demi-tour (13), Dé choisi (20) | 11 à 20 | Aller au Blink plus vite |
| Gêner | Peau de banane (11), Main baladeuse, Ancre (13), Échangeur (22) | 11 à 22 | Ralentir un rival ou le détrousser |
| Protéger | Bouclier | 11 | Réponse aux objets de gêne et à la Pie |
| Prendre place | Graine | 5 | Laisser une trace sur le plateau, qui rapporte à chaque passage |

## Sélection du 31 : 9 objets

Les 9 objets ci-dessus sont proposés à la Station, par paliers. **Version minimale garantie, 3 objets** (PRD) : **Dé double**, **Main baladeuse** (l’« objet qui vole des pièces » du PRD) et **Bouclier**.

**Objets gratuits** (`objets_gratuits` : pour le gagnant d’un mini-jeu, la case Cadeau et l’événement Cadeau mystère) : Dé double, Main baladeuse, Bouclier, Ancre, Demi-tour, Clé de navette, Peau de banane. Les deux objets chers (Dé choisi, Échangeur) restent réservés à la Station pour que les pièces servent à quelque chose, et la Graine à la Serre.

## Fonctionnement de la Station

| Élément | Règle (valeur du moteur) |
| --- | --- |
| Accès | Passer devant une Station ou s’y arrêter, à son tour (6 cases sur le Potager : quatre sur la boucle, deux sur la route extérieure). Le pion fait halte et le joueur choisit « Entrer » ou « Passer ». S’il entre, il achète puis ferme, et le pion finit ses pas. Une seule fenêtre par tour, même si le pion croise deux Stations. |
| Offre | Les objets déjà en vente (3, 6 ou 9), tirée au début de chaque manche et commune à toutes les Stations. |
| Stock | 2 exemplaires de chaque objet, partagés par tous les joueurs pendant la manche. |
| Achats par passage | 3 au plus (`cases.boutique_achats_max`) ; inventaire de 3 objets au plus. |
| Fenêtre | Sans limite de temps, réservée au joueur dont c’est le tour. La télé montre l’étal, jamais l’objet qu’il regarde ou achète : l’achat est secret. Elle ne s’ouvre pas s’il ne peut rien acheter : il passe sans s’arrêter ou, s’il finit son tour sur la case, il lit « Rien à ta portée pour l’instant. » Un absent ne fait pas halte en passant. |
| Règlement | À la fermeture de la fenêtre. Une demande refusée (stock épuisé, pièces manquantes) ne coûte rien. |
| Prix de rattrapage | −30 % (arrondi au supérieur, minimum 1) pour les derniers du classement, avec un insigne visible ; plafond de 6 pièces de valeur par manche, prime de mini-jeu comprise. |
| Inventaire plein | La fenêtre ne s’ouvre pas : il faut jouer un objet avant de passer. Pendant l’achat, un joueur peut jeter un objet pour faire de la place. |
| Revente | Aucune. |

Dilemme visible : sur le téléphone, la Station rappelle le prix du prochain Blink sous son total de pièces, pour que la décision se lise.

## Objet gratuit du gagnant de mini-jeu

- Une fois la boutique ouverte, le moteur tire **3 propositions** parmi les objets gratuits déjà en vente (`mini_jeu.objet_gratuit_gagnant` : actif). Le gagnant en choisit une sur son téléphone, sans limite de temps. Avant, il ne reçoit que ses pièces.
- Inventaire plein : il peut en jeter un ou renoncer pour 3 pièces (`cases.cadeau_pieces_si_plein`). Un bot ou un absent dans ce cas reçoit les 3 pièces.
- Le tirage est le même pour tous les mini-jeux, aucune dépendance au mini-jeu.
- La simulation (`simulation/simuler.py`) le garde actif depuis le 21 décembre 2026, comme le moteur ; elle tire un objet au hasard (le choix parmi 3 n’est pas simulé).
- À regarder en test : si le premier du classement gagne trop souvent, restreindre à 2 propositions.

## Appuis dans les analyses

- Objets et cases de Jamboree : `analyses/super-mario-party-jamboree/05b-objets-et-cases.md`.
- Pummel Party, un objet par tour, objets gagnés au mini-jeu, demande de choisir son objet : `analyses/pummel-party/06-economie-et-progression.md`.

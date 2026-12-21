# 04. Objets et boutique (la Station)

Prix et effets sont des **valeurs de départ à valider en test**. Valeurs actives lues dans `apps/server/src/moteur/reglages.json` ; effets dans `apps/server/src/objets/`. Le Blink coûte 20 pièces ; un objet actif coûte 11 à 22 pièces, soit 55 à 110 % d’un Blink : c’est ce rapport qui fabrique le dilemme du PRD (garder pour le Blink ou dépenser pour gêner).

Règles communes (boucle au tour par tour, `01-boucle-de-tour.md`) :

- Inventaire privé de 3 objets (`inventaire_max`), visible sur le seul téléphone du joueur.
- Un joueur utilise ses objets au début de son propre tour, avant de lancer le dé, jusqu’à 2 objets ; les effets sont immédiats. Il n’y a plus de fenêtre commune, de couches de résolution ni d’ordre de priorité entre objets.
- Un objet sans effet (cible déjà à 0 pièce, protégée) est consommé. Le téléphone grise les cibles invalides au moment du choix.
- Un joueur « en veille » (absent depuis 2 tours) ne peut pas être ciblé.
- Module d’objet : nom, prix, effet, comme le PRD.

## Catalogue (18 objets)

Seuls les 9 premiers sont actifs dans le moteur. Les 9 autres sont des idées gardées pour une extension : **aucun prix n’est fixé** (les prix du 18 décembre appartenaient à une échelle abandonnée de 4 à 14 pièces). Prix des objets actifs : `reglages.json`.

| # | Objet (nom de travail) | Prix | Effet exact | Cible | Contre-jeu |
| --- | --- | --- | --- | --- | --- |
| 1 | Dé double | 11 | Lance un second dé ; le déplacement est la somme (2 à 12) | Soi | Ancre (divise le total) |
| 2 | Dé choisi | 20 | Remplace la valeur du dé par un nombre de 1 à 6 au choix | Soi | Ancre |
| 3 | Demi-tour | 13 | Le pion avance cette fois dans le sens inverse du sens normal | Soi | Aucun |
| 4 | Clé de navette | 11 | Les 3 navettes sont ouvertes **pour ce joueur** ce tour | Soi | Aucun |
| 5 | Main baladeuse | 13 | Vole 6 pièces au joueur choisi (ou ce qu’il a si moins de 6) | Un joueur | Bouclier |
| 6 | Bouclier | 11 | Annule le premier objet ciblant son porteur, jusqu’à son prochain tour | Soi | Aucun |
| 7 | Ancre | 13 | Le déplacement de la cible est divisé par 2 (arrondi au supérieur, minimum 1) | Un joueur | Bouclier |
| 8 | Échangeur de places | 22 | Échange la position du joueur avec celle d’un joueur choisi | Un joueur | Bouclier |
| 9 | Peau de banane | 11 | Pose un piège sur une case à 3 à 6 cases devant un joueur choisi. Le premier joueur qui **s’arrête** dessus (le poseur excepté) perd 5 pièces. Dure 3 tours. | Un joueur (sert à placer) | Aucun |
| 10 | Rallonge | à fixer | +2 à la valeur du dé | Soi | Ancre |
| 11 | Miroir | à fixer | Renvoie le premier objet ciblant son porteur à son lanceur | Soi | Un objet déjà renvoyé n’est pas renvoyé de nouveau |
| 12 | Assurance | à fixer | Annule la prochaine perte de pièces du joueur (case Rouge, facture, vol), ce tour et le suivant | Soi | Aucun |
| 13 | Dé limité | à fixer | Le dé de la cible ne peut pas dépasser 3 ce tour | Un joueur | Bouclier, Miroir |
| 14 | Péage | à fixer | Pose un péage sur la case du joueur ; tout autre joueur qui s’y **arrête** lui verse 2 pièces. Dure 3 tours. | Soi (case actuelle) | Assurance |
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
| Protéger | Bouclier | 11 | Réponse aux objets de gêne |

## Sélection du 31 : 9 objets

Les 9 objets ci-dessus sont proposés à la Station. **Version minimale garantie, 3 objets** (PRD) : **Dé double**, **Main baladeuse** (l’« objet qui vole des pièces » du PRD) et **Bouclier**.

**Objets gratuits** (`objets_gratuits` : pour le gagnant d’un mini-jeu, la case Cadeau et l’événement Cadeau mystère) : Dé double, Main baladeuse, Bouclier, Ancre, Demi-tour, Clé de navette, Peau de banane. Les deux objets chers (Dé choisi, Échangeur) restent réservés à la Station pour que les pièces servent à quelque chose.

## Fonctionnement de la Station

| Élément | Règle (valeur du moteur) |
| --- | --- |
| Accès | S’arrêter sur une case Station (13 cases sur le Potager). Seul le joueur qui s’arrête y accède, à son tour. |
| Offre | 9 objets (`boutique.objets_proposes`, soit les 9 objets actifs), tirée au début de chaque manche et commune à toutes les Stations. |
| Stock | 2 exemplaires de chaque objet, partagés par tous les joueurs pendant la manche. |
| Achats par passage | 3 au plus (`cases.boutique_achats_max`) ; inventaire de 3 objets au plus. |
| Fenêtre | 8 s (`achat_max`), réservée au joueur arrêté ; il peut la fermer plus tôt. Elle ne s’ouvre pas si rien n’est achetable (par exemple à 0 pièce) : « Rien à ta portée pour l’instant. » |
| Règlement | À la fermeture de la fenêtre. Une demande refusée (stock épuisé, pièces manquantes) ne coûte rien. |
| Prix de rattrapage | −30 % (arrondi au supérieur, minimum 1) pour les derniers du classement, avec un insigne visible ; plafond de 6 pièces de valeur par manche, prime de mini-jeu comprise. |
| Inventaire plein | Le joueur peut jeter un objet pour en acquérir un autre ; la décision est prise sur son téléphone dans la fenêtre. |
| Revente | Aucune. |

Dilemme visible : la Station affiche le prix du Blink en rappel à côté du total de pièces, pour que la décision se lise.

## Objet gratuit du gagnant de mini-jeu

- Le moteur tire **3 propositions** parmi les objets gratuits actifs (`mini_jeu.objet_gratuit_gagnant` : actif). Le gagnant en choisit une sur son téléphone dans les 8 s (`objetGratuitMs`) ; sans choix, la première proposition lui est donnée.
- Inventaire plein : il peut en jeter un ou renoncer pour 3 pièces (`cases.cadeau_pieces_si_plein`). Un bot ou un absent dans ce cas reçoit les 3 pièces.
- Le tirage est le même pour tous les mini-jeux, aucune dépendance au mini-jeu.
- La simulation (`simulation/simuler.py`) le garde actif depuis le 21 décembre 2026, comme le moteur ; elle tire un objet au hasard (le choix parmi 3 n’est pas simulé).
- À regarder en test : si le premier du classement gagne trop souvent, restreindre à 2 propositions.

## Appuis dans les analyses

- Objets et cases de Jamboree : `analyses/super-mario-party-jamboree/05b-objets-et-cases.md`.
- Pummel Party, un objet par tour, objets gagnés au mini-jeu, demande de choisir son objet : `analyses/pummel-party/06-economie-et-progression.md`.

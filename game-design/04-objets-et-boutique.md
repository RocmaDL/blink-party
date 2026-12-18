# 04. Objets et boutique

Prix et effets sont des **valeurs de départ à valider en test**. Le Blink coûte 20 pièces (partie de 60 min) ; un objet coûte 4 à 14, soit 20 à 70 % d’un Blink : c’est ce rapport qui fabrique le dilemme du PRD (garder pour le Blink ou dépenser pour gêner).

Règles communes :

- Inventaire privé de 3 objets, visible sur le seul téléphone du joueur.
- Utilisation pendant la phase objets et dé, fenêtre de 10 s, 2 objets au plus par tour et par joueur (`01-boucle-de-tour.md`).
- Résolution en trois couches (protections, ciblage, déplacement), puis ordre de priorité.
- Un objet sans effet (cible déjà à 0 pièce, protégé) est consommé. Le téléphone grise les cibles invalides au moment du choix.
- Un joueur « en veille » (absent depuis 2 tours) ne peut pas être ciblé.
- Module d’objet : nom, prix, effet, comme le PRD.

## Catalogue (18 objets)

Colonnes d’interaction : « Sim. » = comment l’objet se comporte quand tous jouent en même temps.

| # | Objet (nom de travail) | Prix | Effet exact | Cible | Contre-jeu | Simultanéité (couche) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Dé double | 6 | Lance un second dé ; le déplacement est la somme (2 à 12) | Soi | Ancre (divise le total) | Couche 3 |
| 2 | Dé choisi | 11 | Remplace la valeur du dé par un nombre de 1 à 6 au choix du joueur, après avoir vu son dé | Soi | Ancre, Dé limité | Couche 3 |
| 3 | Rallonge | 5 | +2 à la valeur du dé | Soi | Ancre | Couche 3 |
| 4 | Demi-tour | 7 | Le pion avance cette fois dans le sens inverse du sens normal | Soi | Aucun | Couche 3 ; les navettes se parcourent à l’envers si elles sont ouvertes |
| 5 | Clé de navette | 6 | Les 3 navettes sont ouvertes **pour ce joueur** ce tour | Soi | Aucun | Couche 3 |
| 6 | Main baladeuse | 7 | Vole 6 pièces au joueur choisi (ou ce qu’il a si moins de 6) | Un joueur | Bouclier, Miroir, Assurance | Couche 2 ; le second voleur sur la même cible vole le reste |
| 7 | Bouclier | 6 | Annule le premier objet ciblant son porteur ce tour | Soi | Aucun (Révélateur pour l’espionner) | Couche 1 |
| 8 | Miroir | 9 | Renvoie le premier objet ciblant son porteur à son lanceur | Soi | Un objet déjà renvoyé n’est pas renvoyé de nouveau | Couche 1 |
| 9 | Assurance | 6 | Annule la prochaine perte de pièces du joueur (case Rouge, facture, vol), valable ce tour et le suivant | Soi | Aucun | Couche 1 |
| 10 | Ancre | 7 | La valeur de dé de la cible est divisée par 2 (arrondi au supérieur, minimum 1) | Un joueur | Bouclier, Miroir | Couche 2, avant le Dé double et le Dé choisi |
| 11 | Dé limité | 6 | Le dé de la cible ne peut pas dépasser 3 ce tour | Un joueur | Bouclier, Miroir | Couche 2 |
| 12 | Échangeur de places | 12 | Échange la position du joueur avec celle d’un joueur choisi | Un joueur | Bouclier, Miroir | Couche 2 ; plusieurs échanges se chaînent dans l’ordre de priorité |
| 13 | Peau de banane | 6 | Pose un piège sur une case à 3 à 6 cases devant un joueur choisi. Le premier joueur qui **s’arrête** dessus (le poseur excepté) perd 5 pièces. Dure 3 tours. | Un joueur (sert à placer) | Assurance | Couche 2 ; plusieurs pièges peuvent se superposer |
| 14 | Péage | 8 | Pose un péage sur la case du joueur. Tout autre joueur qui **s’arrête** dessus lui verse 2 pièces. Dure 3 tours. | Soi (case actuelle) | Assurance | Couche 2 |
| 15 | Troc | 5 | Échange un de ses objets au hasard avec un objet au hasard de la cible. Si la cible n’a rien, le joueur reçoit un objet au hasard de son inventaire sans perdre le sien. | Un joueur | Bouclier, Miroir | Couche 2 |
| 16 | Révélateur | 4 | La télé montre à tous un objet au hasard de l’inventaire de la cible | Un joueur | Bouclier | Couche 2 ; pour le rire |
| 17 | Déménageur | 14 | Si un Blink est acheté ce tour, le joueur choisit sa nouvelle place entre 2 emplacements proposés | Soi | Un autre Déménageur : priorité au dernier | Couche 3, après les achats |
| 18 | Mégaphone | 4 | Affiche sur la télé pendant 3 s l’un de 6 messages prédéfinis choisi par le joueur | Soi | Aucun | Couche 3 ; purement social |

Le Dé double (6 pièces) paraît très fort : un joueur qui s’en sert double sa vitesse. Il est volontairement cher en tour (un objet consommé) et contrable par l’Ancre.

### Équilibre des prix

| Famille | Objets | Prix | Idée |
| --- | --- | --- | --- |
| Courir | Dé double, Dé choisi, Rallonge, Demi-tour, Clé de navette | 5 à 11 | Aller au Blink plus vite |
| Gêner | Main baladeuse, Ancre, Dé limité, Échangeur, Peau de banane, Troc, Révélateur | 4 à 12 | Ralentir un rival ou le détrousser |
| Protéger | Bouclier, Miroir, Assurance | 6 à 9 | Réponse aux objets de gêne |
| Social | Péage, Déménageur, Mégaphone | 4 à 14 | Variantes, plus rares |

## Sélection pour le 31

**Neuf objets**, ceux que la simulation joue :

| Objet | Prix | Rôle |
| --- | --- | --- |
| Dé double | 6 | Courir |
| Dé choisi | 11 | Courir, précis |
| Demi-tour | 7 | Courir, tactique |
| Clé de navette | 6 | Courir, lié au plateau |
| Main baladeuse | 7 | Gêner, vol de pièces |
| Ancre | 7 | Gêner, contre le Dé double |
| Peau de banane | 6 | Gêner, piège |
| Échangeur de places | 12 | Gêner, retournement |
| Bouclier | 6 | Protéger |

**Version minimale garantie, 3 objets** (PRD) : **Dé double**, **Main baladeuse** (l’« objet qui vole des pièces » du PRD) et **Bouclier**. Un objet pour courir, un pour gêner, un pour se protéger : le dilemme existe déjà.

Les 9 autres du catalogue restent prêts pour une extension (Rallonge, Dé limité, Miroir, Assurance, Péage, Troc, Révélateur, Déménageur, Mégaphone).

**Objets gratuits** (tirés pour le gagnant d’un mini-jeu ou ouverts par la case Cadeau et l’événement Cadeau mystère) : Dé double, Main baladeuse, Bouclier, Ancre, Demi-tour, Clé de navette, Peau de banane. Les deux objets chers (Dé choisi, Échangeur) restent réservés à la boutique pour que les pièces servent à quelque chose.

## Fonctionnement de la boutique

| Élément | Règle |
| --- | --- |
| Accès | S’arrêter sur une case Boutique (6 cases sur le plateau du 31). |
| Offre | 4 objets tirés parmi les objets actifs au début de chaque tour, commune à toutes les cases Boutique. Affichée sur la télé et sur le téléphone des joueurs présents. |
| Stock | 2 exemplaires de chaque objet proposé, pour tout le tour. |
| Achats par passage | 2 au plus ; inventaire de 3 objets au plus. |
| Fenêtre | 15 s, en parallèle du récap. |
| Conflit de stock | Résolu à la fermeture de la fenêtre, dans l’ordre de priorité (le dernier du classement d’abord). Une demande refusée ne coûte rien. |
| Prix de rattrapage | −30 % (arrondi au supérieur, minimum 1) pour les derniers du classement, avec un insigne visible. |
| Inventaire plein | Le joueur peut jeter un objet pour en acquérir un autre ; la décision est prise sur son téléphone dans la fenêtre. |
| Revente | Aucune. |

Dilemme visible : la boutique affiche le prix du Blink en rappel à côté du total de pièces, pour que la décision se lise.

## Objet gratuit du gagnant de mini-jeu

- Le moteur tire **3 propositions** parmi les objets gratuits. Le gagnant en choisit une sur son téléphone en 8 s ; sans choix, la première.
- Inventaire plein : il peut en jeter un ou renoncer pour 3 pièces.
- Proposition retenue : le tirage est le même pour tous les mini-jeux, aucune dépendance au mini-jeu.
- À regarder en test : si le premier du classement gagne trop souvent, restreindre à 2 propositions. Non simulé (la simulation tire un objet au hasard).

## Appuis dans les analyses

- Objets et cases de Jamboree : `analyses/super-mario-party-jamboree/05b-objets-et-cases.md`.
- Pummel Party, un objet par tour, objets gagnés au mini-jeu, demande de choisir son objet : `analyses/pummel-party/06-economie-et-progression.md`.

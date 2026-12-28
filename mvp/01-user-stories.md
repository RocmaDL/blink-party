# User stories du socle (MVP)

Le socle, c’est tout Blink Party sauf le contenu des mini-jeux : connexion, lobby, plateau, cases, objets, Station, mini-jeu branché par contrat, fin de partie, base de données, Docker. Un mini-jeu de démonstration permet de jouer une partie complète.

**Principe directeur : le moins d’effort possible pour le joueur.** Aucun compte, aucune installation, une seule saisie obligatoire (le pseudo, déjà remplie au retour), des choix par défaut partout, jamais plus de deux écrans entre le scan du QR code et le lobby, une seule action attendue à la fois sur le téléphone.

Rôles : **Télé** (l’écran partagé, dans un navigateur), **Joueur** (son téléphone), **Capitaine** (le premier joueur arrivé), **Rocma** (le développeur qui lance le projet).

Références : PRD, `mvp/00-decisions.md`, `game-design/`, `DESIGN.md`.

## 1. Lancer le projet

- **US-01. Démarrer en une commande.** En tant que Rocma, je lance une seule commande et tout démarre (base, serveur de jeu, site).
  - La commande détecte l’adresse IP du PC sur le réseau local et la transmet aux services.
  - La base est créée et migrée automatiquement ; une relance ne perd pas les données.
  - Le terminal affiche l’adresse à ouvrir sur la télé (avec l’IP locale).
- **US-02. Jouer depuis mon téléphone sur le même Wi-Fi.** En tant que Rocma, je scanne le QR code avec mon téléphone et j’arrive sur la partie.
  - Le QR code contient l’adresse IP locale, même si la télé a été ouverte sur `localhost`.
  - Tout fonctionne en HTTP sur le réseau local (aucune fonction réservée au HTTPS n’est indispensable).
  - Le README explique quoi faire si le pare-feu bloque les ports.

## 2. Ouvrir une partie (Télé)

- **US-03. Créer une partie.** En tant que Télé, j’ouvre la page d’accueil et une partie se crée avec un code de 4 caractères sans ambiguïté (alphabet de la DA).
- **US-04. Inviter.** En tant que Télé, j’affiche en grand le QR code, le code et l’adresse courte, la durée choisie avec l’heure de fin estimée, les catégories de Blinks filants possibles, et la liste des places (occupées, libres).
- **US-05. Voir les arrivées.** Chaque joueur qui arrive apparaît en direct avec son astre et sa couleur ; le premier porte le badge Capitaine.
- **US-06. Reprendre après un rechargement.** Si la page de la Télé est rechargée, elle retrouve la même partie au même moment.

## 3. Rejoindre (Joueur)

- **US-07. Rejoindre en scannant.** En tant que Joueur, je scanne le QR code et j’arrive directement sur l’écran de profil de cette partie ; si j’arrive par l’adresse courte, je tape le code (4 cases).
- **US-08. Mon profil en un geste.** Je choisis un pseudo, un astre et une couleur ; les astres et couleurs déjà pris sont grisés ; un astre et une couleur libres sont proposés par défaut. Je valide avec un seul bouton.
- **US-09. Être reconnu au retour.** Si j’ai déjà joué sur ce téléphone, mon pseudo, mon astre et ma couleur préférés sont pré-remplis (profil gardé en base, lié à un identifiant d’appareil).
- **US-10. Navigateur intégré.** Si la page s’ouvre dans le navigateur d’une autre app (lecteur de QR code, messagerie), un bandeau propose de l’ouvrir dans le vrai navigateur.
- **US-11. Attendre.** Une fois à bord, mon téléphone prend ma couleur et affiche « Tu es à bord » et le nombre de joueurs.

## 4. Régler et lancer (Capitaine)

- **US-12. Régler la durée.** En tant que Capitaine, je choisis 60, 90 ou 120 minutes (90 par défaut) ; le nombre de tours et l’heure de fin s’affichent aussitôt sur la Télé et sur mon téléphone.
- **US-13. Ajouter des bots (mode test).** Je peux ajouter ou retirer des bots pour compléter la partie ; ils jouent seuls (dé, choix, Station, mini-jeu).
- **US-14. Lancer.** Le bouton « Lancer la partie » n’est actif qu’à partir de 3 participants (bots compris) ; au lancement, l’ordre et les positions de départ sont fixés.
- **US-15. Passer le relais.** Si le Capitaine se déconnecte, le rôle passe au joueur connecté depuis le plus longtemps, et lui reste.

## 5. Jouer un tour (Télé et Joueurs)

- **US-16. Annonce du tour.** La Télé annonce le numéro du tour, la navette ouverte, l’emplacement du Blink et le classement.
- **US-17. Objets, puis dé.** Au début de son tour, le joueur actif peut utiliser jusqu’à 2 objets, puis lance son dé, sans limite de temps ; après 30 s, le Capitaine peut jouer à la place d’un endormi. Il n’y a plus de fenêtre commune.
- **US-18. Révélation.** La Télé montre les objets utilisés par le joueur actif, puis son dé, avant le déplacement.
- **US-19. Choisir sa route.** Si mon déplacement passe par un embranchement, mon téléphone me propose les directions, et je prends mon temps.
- **US-20. Voir le pion avancer.** Le pion du joueur actif avance case par case sur le plateau 3D ; plusieurs pions sur une case sont décalés et restent lisibles.
- **US-21. Acheter un Blink en passant.** Si je passe sur le Blink avec assez de pièces, mon téléphone me propose de l’acheter ou de le laisser, un seul par tour ; la télé fête l’achat. Mon pion finit ensuite ses pas. Acheté, le Blink change de place tout de suite, jamais sur un joueur ni à moins de 5 cases devant un joueur. Au premier tour, il est sur P11.
- **US-22. Résoudre les cases.** Les effets des cases (bleue, rouge, Chaos, Cadeau, Vol de Blink, Station) sont appliqués selon les règles et l’ordre du game design. Les petits effets s’affichent ensemble au-dessus des pions (récap express) ; seuls les gros événements ont leur scène, de 8 s au plus.
- **US-23. Passer à la Station.** Si je passe devant une Station ou si je m’y arrête, et que je peux acheter quelque chose, mon pion fait halte (une fois par tour) et mon téléphone me demande si j’entre ou si je passe. Si j’entre, il affiche les objets proposés, leur prix (avec la remise de rattrapage s’il y a lieu) et ce que je peux acheter ; « Rien pour moi » ferme la Station, et mon pion finit ses pas.
- **US-24. Rattrapage visible.** Quand un mécanisme de rattrapage s’applique, il est annoncé à l’écran ; il est plafonné selon les réglages.

## 6. Objets

- **US-25. Mon inventaire privé.** Mon téléphone affiche mes objets (3 au plus) ; personne d’autre ne les voit.
- **US-26. Les 9 objets du 31.** Dé double, Dé choisi, Demi-tour, Clé de navette, Main baladeuse, Ancre, Peau de banane, Échangeur de places et Bouclier fonctionnent selon `game-design/04-objets-et-boutique.md`, y compris les cas où des objets se ciblent en même temps.
- **US-27. Choisir une cible.** Pour un objet qui vise quelqu’un, je choisis la cible parmi les joueurs, affichés avec leur astre et leur couleur.
- **US-28. Ajouter un objet facilement.** En tant que développeur, j’ajoute un objet en créant un fichier et en le déclarant, sans toucher au moteur. Même chose pour une case.

## 7. Mini-jeu

- **US-29. Brancher un mini-jeu par contrat.** En tant que développeur, j’ajoute un mini-jeu en copiant le modèle : un module serveur qui respecte `game-design/08-contrat-mini-jeu.md`, et deux vues (Télé, téléphone) côté web, sans toucher au plateau ni aux autres mini-jeux.
- **US-30. Enchaîner plateau et mini-jeu.** Après le plateau, la Télé annonce « Clin d’œil n° X » et le nom du mini-jeu ; film et entraînement la première fois, rappel de 7 s ensuite, puis le jeu et des résultats de 15 s au plus.
- **US-31. Récompenses par rang.** Le moteur applique lui-même les gains selon le classement rendu par le mini-jeu (15 à 4 pièces selon le rang et le nombre de joueurs, prime de rattrapage) et donne un objet gratuit au gagnant ; un mini-jeu ne modifie jamais pièces, Blinks ou objets.
- **US-32. Mini-jeu de démonstration.** « Compte juste » est jouable sur la Télé et les téléphones, et sert de modèle à copier.
- **US-33. Sélection.** Le moteur écarte un mini-jeu si le nombre de joueurs est sous son minimum et ne tire jamais le même deux tours de suite (quand il y en a plusieurs).

## 8. Fin de partie

- **US-34. Blinks filants.** Après le dernier tour, la Télé révèle les 3 catégories tirées et attribue 1 Blink à chaque gagnant de catégorie.
- **US-35. Classement final et podium.** La Télé affiche le podium (Blinks, puis pièces, puis tirage animé en cas d’égalité) et tous les autres joueurs ; chaque téléphone affiche mon rang.
- **US-36. Rejouer.** Le Capitaine peut relancer une partie avec les mêmes joueurs, sans rescanner.
- **US-37. Garder l’historique.** La partie, ses réglages, les participants et le classement final sont enregistrés en base.

## 9. Robustesse

- **US-38. Revenir après une coupure.** Si mon téléphone s’éteint, se met en veille ou si je ferme l’onglet, je retrouve ma place en rouvrant la page, avec mon profil, mes pièces, mes Blinks et mes objets intacts.
- **US-39. Joueur absent.** La partie ne se met jamais en pause : le dé d’un absent se lance seul après 1,5 s, il est classé dernier au mini-jeu ; il est retiré après 4 tours d’absence.
- **US-40. Arriver en retard.** Un joueur peut rejoindre jusqu’au tour 3, avec le rattrapage prévu par le game design.
- **US-41. Survivre à un redémarrage du serveur.** L’état de la partie est enregistré en base à chaque phase ; si le serveur redémarre, la partie reprend au début de la phase en cours.
- **US-42. Garder l’écran allumé.** Pendant la partie, le téléphone ne se met pas en veille (API Wake Lock si disponible, sinon méthode de repli compatible HTTP).

## 10. Rendu

- **US-43. Un plateau beau et lisible.** Le plateau 3D suit « Ciel de poche » : planète au centre, cases sur l’anneau, navettes, ciel étoilé, pions-astres avec leurs yeux, Blink jaune qui cligne. Tout le plateau tient à l’écran, lisible à 3 m, fluide sur le navigateur du PC.
- **US-44. Classement toujours visible.** La Télé affiche en permanence le classement (rang, astre, pseudo, Blinks, pièces).
- **US-45. Animations utiles.** Gains et pertes de pièces, achat et vol de Blink, transitions « paupières » entre plateau et mini-jeu, selon `direction-artistique/08-motion-et-feedback.md` et ses durées.
- **US-46. Son.** Effets sonores de la DA sur la Télé (avec un bouton couper le son) ; aucun son obligatoire sur les téléphones.

## Hors MVP

Contenu des mini-jeux (hors démonstration), jeu à distance, comptes avec mot de passe, plusieurs plateaux, HTTPS et déploiement en ligne, statistiques entre soirées, accessibilité au-delà de `DESIGN.md`.

# Retours de la première vraie partie, 22 décembre 2026

Partie HD9U, sur la télé : Rocma, un autre joueur et deux bots. Arrêtée au tour 5 sur 10, vers 23 h 18.
Demande de Rocma : noter seulement ce soir-là, corriger le 23 décembre.

## Corrigé le 23 décembre

- [x] **Pause par le Capitaine.** Menu du téléphone, « Mettre en pause ». Tous les chronos s’arrêtent, la télé dit qui relance. Si le Capitaine se déconnecte pendant sa pause, un autre joueur peut relancer.
- [x] **Passer le rang de Capitaine.** Menu du téléphone, « Changer de Capitaine », puis un prénom. Les bots et les absents ne sont pas proposés.
- [x] **Musique pendant la présentation.** Les règles et « Tous prêts ? » gardent la musique du lobby, la visite du plateau joue celle du plateau. Mesuré à la sortie du navigateur : aucun blanc.
- [x] **Musique dans « Compte juste ».** Une boucle à elle, de l’intro à la fin du jeu.
- [x] **« Tout pour ma pomme » mieux expliqué.** Règle réécrite, les trois fins possibles dessinées pendant l’intro et redites à la première manche, le risque écrit sous chaque bouton, 14 s pour choisir au lieu de 10.
- [x] **Rythme et regard.** Voir ci-dessous.

### Rythme et regard : ce qui a changé

Rocma n’a pas nommé les moments. Ceux-ci viennent d’une lecture du code, pas d’une partie rejouée avec des gens : **à confirmer à la prochaine soirée.**

| Moment | Avant | Maintenant |
| --- | --- | --- |
| Début de chaque mini-jeu | il partait sans prévenir | 3, 2, 1 sur tous les écrans, et l’écran à regarder est dit |
| Mini-jeu déjà joué | intro de 5 s | 7 s, avec le rappel court |
| Trait pour trait | dessin à la télé, clavier au téléphone | le dessin est aussi sur le téléphone |
| Compte juste | le pot s’ouvrait 0,8 s après l’annonce, le téléphone donnait le résultat avant la télé | 1,8 s pour lever les yeux, résultat au téléphone après la télé |
| Roulette à tartes | le téléphone montrait la tarte avant la télé | il attend l’impact |
| Balade mystère | la carte prenait tout de suite le regard | 6 s de télé d’abord, avec un bouton pour ouvrir la carte plus tôt |
| Blind test | indice à la télé seulement | il arrive aussi au téléphone, à la même heure |
| Station | 12 s | 18 s |
| Attractions | 12 s, question ouverte pendant l’arrivée du pion | 16 s, une fois l’arrivée montrée |
| Objet offert au gagnant | choix pendant les 8 s des gains | 15 s, et la télé dit qui choisit |
| Duel | les pièces du téléphone donnaient le résultat avant les dés | elles attendent la fin du duel |
| Pendant son tour | une vibration au début | une à chaque fois que le téléphone attend un choix (Android ; Safari ne sait pas vibrer) |

## Ajouté le 25 décembre

- [x] **On s’ennuie pendant les lancers des autres.** Dit par Rocma le 23 décembre. On parie maintenant ses pièces sur leur dé, et le dé ralentit avant de s’arrêter : `docs/superpowers/specs/2026-12-23-paris-sur-le-de.md`. **À confirmer à la prochaine soirée :** est-ce amusant, et les 5 s d’attente du dé passent-elles bien ?

## Constaté pendant la partie

- Le serveur n’a relevé aucune erreur.
- La pause a été posée par l’outil de secours, faute de bouton dans le jeu.
- Le téléphone de Rocma s’est déconnecté à 23 h 16 et à 23 h 17, l’autre à 23 h 17. Cause cherchée le 26 décembre : sans doute un changement d’application. Le téléphone de Rocma part à 23 h 16 min 22 s, et son message « Met en pause la partie » arrive à Claude à 23 h 16 min 37 s ; il revient à 23 h 17 min 16 s, repart à 23 h 17 min 27 s, puis « Stop le jeu » arrive à 23 h 18 min 24 s. Rien ne le prouve pour l’autre téléphone, parti pendant la pause. Le journal écrit maintenant pourquoi un téléphone se déconnecte.
- Le son à 100 % était trop fort. À 75 %, plus de remarque.

Traces, hors du dépôt : `~/.cache/blinkparty-session/soiree/` (`dossier-HD9U.json`, `journal-HD9U.txt`, `serveur-HD9U.txt`).

# 08 UX/UI

## Flux
1. **Accueil** : fond de page chargé, deux blocs « Start a new room » (nom, public ou privé, choix du jeu avec icône, nom et description courte) et « Join a private room » (code 4 lettres), puis la liste des salles publiques avec filtre [S1], [S3], code de central.js.
2. **Pseudo** : demandé à l’entrée ; invité par défaut (salles nommées « GuestNNNN’s room » observées) [S4].
3. **Salle** : le jeu est chargé dans une fenêtre intégrée (iframe) servie par un serveur de jeu séparé ; le chat et la liste des joueurs sont dans la page parente [S5].
4. **Fin de partie** : retour au salon, relance ou changement de jeu via le sélecteur.

## Friction d’entrée
Très faible : aucun compte, aucun téléchargement, une page. Un seul obstacle technique : le chargement affiche « Loading… » puis une erreur générique « Something went wrong. Reload » en cas d’échec [S1].

## Lisibilité
Non évaluée visuellement en détail. La liste des jeux est une grille d’icônes avec une phrase de description (« Explosive word game », « Blind test for your eyes ») [S3].

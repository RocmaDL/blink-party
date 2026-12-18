# Décisions du back (lectures retenues)

- **Fenêtre objets et dé** : ajout d’une action `pret` (compatible) ; sans elle, la phase dure 15 s ou se ferme quand tous ont lancé le dé et n’ont plus d’objet jouable.
- **Route** : une route est identifiée par sa case d’arrivée (`direction`) ; `chemin` est ajouté. La phase est sautée si personne n’a de choix.
- **Ancre** : divise le total final (Dé double et Dé choisi compris), arrondi au supérieur, minimum 1. Dé choisi + Dé double : valeur choisie + second dé tiré.
- **Peau de banane** : ignore le Bouclier (elle vise une case) ; active les tours t à t+2.
- **Station** : fenêtre de 15 s ouverte au début de la résolution ; la phase `station` n’existe que si le récap est fini avant. Pas de « jeter un objet » : inventaire plein = achat refusé.
- **Objet gratuit** : actions `choisir_objet_gratuit` / `objet_gratuit` ajoutées ; inventaire plein = +3 pièces.
- **Roulette à la tarte** : la tarte est tirée par le serveur (pas d’écran de choix).
- **Absence** : 2 tours = veille (non ciblable), 4 tours = retiré automatiquement (rang après les actifs). Retiré qui revient = spectateur.
- **Lobby** : un absent est écarté au lancement et peut revenir comme arrivant en retard. Arrivée tardive en case A0, jouant au tour suivant.
- **Fin** : `fin` complet dès la phase `bonus_fin`. Catégories éligibles selon le minimum d’activité ; `top` en valeur absolue.
- **Rejouer** : retour au lobby (mêmes joueurs, nouvel identifiant de partie).
- **Reprise** : instantané avant l’entrée de chaque phase ; un mini-jeu repris recommence à son intro avec la même graine.
- **Build** : exécution par `tsx` (le paquet partagé est en source) ; `build` = vérification de types.

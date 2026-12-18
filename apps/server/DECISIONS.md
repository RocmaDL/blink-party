# Décisions du back (lectures retenues)

- **Fenêtre objets et dé** : ajout d’une action `pret` (compatible) ; sans elle, la phase dure 15 s ou se ferme quand tous ont lancé le dé et n’ont plus d’objet jouable.
- **Route** : une route est identifiée par sa case d’arrivée (`direction`) ; `chemin` est ajouté. La phase est sautée si personne n’a de choix.
- **Ancre** : divise le total final (Dé double et Dé choisi compris), arrondi au supérieur, minimum 1. Dé choisi + Dé double : valeur choisie + second dé tiré.
- **Peau de banane** : ignore le Bouclier (elle vise une case) ; active les tours t à t+2.
- **Station** : fenêtre de 15 s ouverte au début de la résolution ; la phase `station` n’existe que si le récap est fini avant. Inventaire plein = achat refusé, sauf si le joueur jette un objet avant (voir « Jeter un objet »).
- **Objet gratuit** : actions `choisir_objet_gratuit` / `objet_gratuit` ajoutées. Inventaire plein : un humain connecté choisit entre jeter un objet pour prendre le sien, ou refuser (+3 pièces) ; sans réponse en 8 s = +3 pièces. Un bot ou un absent reçoit directement les +3 pièces.
- **Roulette à la tarte** : la tarte est tirée par le serveur (pas d’écran de choix).
- **Absence** : 2 tours = veille (non ciblable), 4 tours = retiré automatiquement (rang après les actifs). Retiré qui revient = spectateur.
- **Lobby** : un absent est écarté au lancement et peut revenir comme arrivant en retard. Arrivée tardive en case A0, jouant au tour suivant.
- **Fin** : `fin` complet dès la phase `bonus_fin`. Catégories éligibles selon le minimum d’activité ; `top` en valeur absolue.
- **Rejouer** : retour au lobby (mêmes joueurs, nouvel identifiant de partie).
- **Reprise** : instantané avant l’entrée de chaque phase ; un mini-jeu repris recommence à son intro avec la même graine.
- **Build** : exécution par `tsx` (le paquet partagé est en source) ; `build` = vérification de types.
- **Jeter un objet** (`jeter_objet`) : autorisé seulement quand la Station est ouverte pour le joueur, ou quand son objet gratuit est en attente. Refusé ailleurs : en phase objets/résolution, jeter permettrait d’esquiver un vol ou un échange visant l’inventaire. Jeter est définitif, sans gain ni événement visible autre qu’un message.
- **Préréglages** : `fete` (défaut) et `competition`, modifiables par le Capitaine au lobby seulement. `competition` coupe le rattrapage (prime, remise, Chaos favorable) et tire l’ordre de priorité au sort (tirage du tour) au lieu du dernier d’abord. Aucune information cachée à révéler : le game design (`07`, `02`) ne prévoit rien de tel pour le plateau Anneau (le Blink, la navette et les catégories de bonus sont déjà publics ; l’« emplacement d’étoile » du retour d’expérience Mario Party n’a pas d’équivalent). À revoir si un plateau introduit une information secrète.
- **Retour au lobby** : `retour_lobby` (podium, Capitaine) a le même effet que `rejouer` : même joueurs et bots, réglages conservés, nouvel identifiant de partie ; le lobby permet alors de changer durée, préréglage et bots. `rejouer` est inchangé.
- **Pot de « Compte juste »** : reste secret, rien n’est ajouté aux vues. Le pot est le nombre à deviner (la règle est « Combien de pièces y a-t-il dans le pot ? ») ; le publier avant les résultats ferait gagner tout le monde. Le front doit afficher le pot seulement à l’étape `resultats` (`bonNombre`), ; « ? » pendant la saisie est donc le comportement voulu.

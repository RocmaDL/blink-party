# 14 Enseignements pour Blink Party

## À reprendre
1. **Entrée sans installation, sans compte** : pseudo, une salle, un lien ou un code de 4 lettres. C’est le cœur de la réussite observée.
2. **Code de salle court** (4 lettres) lisible à voix haute en stream.
3. **Liste de salles publiques** immédiate pour jouer seul sans amis.
4. **Sélecteur de jeu par vote** dans une salle : retient le groupe quand un jeu s’essouffle.
5. **Capacité variable** selon le jeu (16 à 100) : choisir le jeu pour la taille du groupe.
6. **Contenu alimenté par la communauté** avec des éditeurs de confiance.

## À éviter
1. Zéro identité persistante : prévoir au moins un profil léger (pseudo réservé, stats) sans mur d’inscription.
2. Triche : prévoir dès la conception des validations serveur, des délais minimaux de réponse, un signalement.
3. Retirer un jeu sans trace : afficher l’état des jeux (bêta, suspendu).
4. Dépendre d’une seule personne pour la modération et le contenu.

## Opportunités laissées ouvertes
- Parties courtes à durée garantie (JKLM ne documente aucune durée) : afficher « 5 minutes » avant de lancer.
- Jeu au tactile soigné (les deux jeux sont au clavier).
- Mode spectateur ou stream natif avec vote du public.
- Accessibilité (contraste, taille de texte) absente.

## Recommandations concrètes
Viser pour Blink Party : lancement en 2 clics, une partie inférieure à 8 minutes, 4 à 16 joueurs, salle par lien, profil optionnel avec stats, et un tableau d’état des jeux. Mesurer l’occupation par une API publique de salles comme celle de JKLM (outil de communication et de validation de l’audience).

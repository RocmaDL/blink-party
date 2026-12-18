# 10. Technique : le système jackbox.tv

## Ce qui est documenté

- **Code de salon** : 4 lettres affichées par le jeu ; le joueur les saisit sur jackbox.tv [Support-start].
- **Navigateur, sans application ni compte** : tout appareil avec accès Internet [Support-start]. Exception : Netflix, avec l’application Netflix Game Controller et un QR code [W-PP].
- **Rôle de l’hôte** : la console ou le PC exécute le jeu et affiche l’écran partagé ; les téléphones sont des contrôleurs.
- **Rôle du VIP** : le premier connecté démarre la partie et gère certains choix [Support-start].
- **Public** : les joueurs au-delà du nombre de places deviennent public ; réglage activé par défaut ; jusqu’à 10 000 spectateurs annoncés sur les pages jeu récentes (Quiplash 3 : « Audience capacity 10 000 ») [Support-start] [JG-Quiplash3]. Le plafond ne s’applique pas à tous les jeux : YDKJ 2015, Drawful, Word Spud, Lie Swatter et Fibbage XL du Pack 1 n’ont pas de public, par exemple, selon les pages lues [fichiers 04-jeux].
- **Audience Kit Twitch** (11 déc. 2020) : extension qui permet aux spectateurs de jouer dans Twitch sans ouvrir jackbox.tv ; activation automatique de l’overlay quand la catégorie est Jackbox Party Packs [JB Audience Kit].
- **Verrouillage** : mot de passe, démarrage réservé à la manette, masquage du code, vérification Twitch [JB PP8 streaming].

## Architecture

Seul indice trouvé : un outil communautaire (jackbox_scanner, GitHub) montre une réponse de serveur nommée `ecast.jackboxgames.com` indiquant, pour un code de salon, si le public est autorisé et si un mot de passe est requis [GitHub scanner]. Cela suggère un service central qui résout le code en salon, mais ni le protocole, ni l’usage de WebSocket, ni la latence ne sont confirmés par une source officielle. **Non trouvé** : serveurs, protocole, latence, charge pour 10 000 spectateurs, reconnexion, comportement quand un joueur part.

## Reconnexion et départs

Non trouvé dans les sources officielles lues (pages support en 403 pour la plupart). À tester en jeu avant toute reprise de ces idées : fermer l’onglet, verrouiller le téléphone, changer de réseau.

## Limites connues

- Aucun jeu sans réseau (les téléphones passent par Internet) [Support-start].
- Les minuteurs allongés servent aussi à compenser le délai de diffusion en streaming [JB PP8 streaming].
- Un code visible à l’écran peut être utilisé par des tiers en streaming, d’où les options de masquage [JB PP8 streaming].

## Ce qu’on ne peut pas affirmer

Toute affirmation sur le trafic, la cadence des messages, la compatibilité de navigateurs précise ou les protocoles est une hypothèse tant qu’une source technique (talk GDC, rétro-ingénierie lue en entier) n’est pas citée.

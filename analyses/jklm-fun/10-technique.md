# 10 Technique

- **Transport** : Socket.IO (script `/socket.io/socket.io.js` sur toutes les pages), donc WebSocket avec repli [S1], [S5].
- **Architecture** : une page parente (salle, chat) et un serveur de jeu séparé (`nodeUrl`) qui sert chaque jeu dans une iframe sous `/games/<id>` ; un serveur central répond aux API `/api/games`, `/api/rooms` [S3], [S4], [S5].
- **Hébergement** : réponses derrière Cloudflare (en-tête observé) [S4].
- **Stabilité** : la FAQ signale des coupures de WebSocket chez un fournisseur d’accès américain (Spectrum) et conseille la 4G [S2]. Écran blanc sur Safari ancien [S2].
- **Anti-robot** : reCAPTCHA v3 chargé sur les pages de salle [S5].
- **Triche** : des scripts utilisateur et robots de réponse (BombParty, PopSauce) sont publiés ouvertement [S14] ; la FAQ demande de ne pas partager les listes de mots car elles servent à tricher [S2]. Parade technique côté serveur : non trouvé.
- **Modération** : bannissement des pseudos explicites, règles de conduite dans les conditions de Sparklin Labs [S1], [S15].
- **Capacité observée** : 698 joueurs simultanés le 2026-12-18 [S4].

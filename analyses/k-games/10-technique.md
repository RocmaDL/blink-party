# 10 Technique

- **Front** : Nuxt (Vue) avec Vuetify, application mono-page [S8].
- **Temps réel** : client WebSocket (`wss://` vers le sous-domaine du jeu) avec la bibliothèque Colyseus (framework de salles multijoueurs Node) repérée dans le code des pages Spyfall, Kculture et L’infiltré ; Imposteur et Géoquizz : même schéma probable, non vérifié [S8].
- **Données** : identifiants de type MongoDB dans l’API, API REST `/api/games` [S2].
- **Médias** : images de Kculture hébergées sur Amazon S3 (région Paris), image de Géoquizz sur Imgur [S2].
- **Mesure et anti-robot** : Google Analytics (identifiant de type UA, ancienne version) et reCAPTCHA à l’inscription [S1].
- **Latence, stabilité, triche, modération** : non trouvés ; un canal Discord par jeu pour les bugs [S4].

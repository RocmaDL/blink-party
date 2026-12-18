# 08. UX et interface

L’application n’a pas pu être installée pour ce dossier. Le flux ci-dessous est reconstitué à partir de la FAQ, des actualités, des notes de version des stores, des pages de jeux et des avis. Les écrans non décrits par ces sources sont signalés.

## Flux des écrans

```
Premier lancement
  └─ Compte créé sans inscription (pas d’e-mail ni de téléphone exigés)
       └─ Accueil
            ├─ Conversations : privées, groupes, parties en cours, parties terminées
            ├─ Jeux : catalogue par catégories, tri ; fiche de jeu ► Quick Play / Ranked / partie privée / tutoriel
            ├─ Salons publics (« Rooms ») : chat du salon de sa langue + liste des tables ouvertes
            ├─ Discover / Explore : profils à découvrir, Aura, Hype, cadeaux
            ├─ News : actualités, événements, tournois
            ├─ Boutique : objets par catégorie, offres, soldes
            └─ Profil ► collection, réglages (confidentialité, langues, appareils, compte)
```

Sources : barre de navigation refaite avec les jeux au centre (iOS 4.3.10, avril 2024) et onglet Jeux avec catégories et tri (été 2024) [S-NEWS-12] ; onglet News sous l’accueil [S-FAQ] ; Discover et Explore [S-AURA] ; nouvelle boutique (iOS, juin 2026 ; Android 7.2.0, juillet 2026) [S-NEWS-2] ; réglages de confidentialité, d’appareils et de compte [S-FAQ].

## Onboarding et compte

| Étape | Fonctionnement | Source |
|---|---|---|
| Entrée | Aucun compte à créer avant de jouer, pas de numéro de téléphone, pas de lecture des contacts | [S-NEWS-1], [S-DOWNLOAD] |
| Sécurisation | Enregistrer un e-mail est facultatif mais seul moyen de récupérer le compte : connexion par code à usage unique envoyé par e-mail, valable 24 h ; l’e-mail ne peut plus être changé | [S-FAQ], [S-NEWS-6] |
| Offre d’accueil | Welcome Offer pendant les 7 premiers jours (inclut un Chat Pass) ; auparavant Starter Pack | [S-NEWS-2], [S-NEWS-16] |
| Apprentissage | Tutoriel dans certains jeux (Bloko, Legions) ; règles détaillées sur le site ; pas de tutoriel général documenté | Fiches de jeux |
| Premier contact social | PlatoBot ajouté d’office aux amis | [S-FAQ] |

Ce choix d’entrée sans compte réduit la friction mais crée une perte silencieuse : sans e-mail enregistré, un changement de téléphone ou une déconnexion fait perdre le compte, ce que la FAQ assume (« vous ne pouvez pas ») [S-FAQ]. Des avis de novembre et décembre 2026 décrivent des joueurs déconnectés bloqués sur « Waiting for network » à l’écran de connexion [S-AS-RSS], [S-GP].

## Matchmaking

| Élément | Constat | Source |
|---|---|---|
| Files Quick Play | Chaque jeu expose une ou plusieurs files paramétrées (nombre de joueurs, minuteur, difficulté, langue) : par exemple Ocho à 2, à 4 ou en 2 contre 2, Werewolf à 7, Bowling en 5 frames | Données des pages de jeux [S-GAMES-PAGES] |
| Ranked | File séparée par jeu, suspendue pendant les maintenances et entre les saisons | [S-NEWS-2] |
| Critères | Langue des joueurs pour Explore ; l’éditeur prévoit d’étendre au matchmaking la priorité aux joueurs de même langue et culture (octobre 2026) | [S-AURA], [S-NEWS-1] |
| Appariement par niveau | Non documenté ; des avis signalent des débutants opposés à des joueurs très expérimentés | [S-AS-RSS] |
| Liste de blocage | Respectée pour les parties qu’on crée, pas en Ranked ni en matchmaking | [S-NEWS-15] |
| Attente | Un avis de novembre 2026 se plaint de devoir attendre une minute dans l’application avant de pouvoir rejoindre une partie ; la raison (anti-robot ?) n’est pas documentée | [S-AS-RSS] |
| Parties annulées | Reconnues par l’éditeur comme un problème : matchmaking et enchaînement « rejouer » revus fin 2025 pour en réduire le nombre | [S-NEWS-6] |

## Lobby et salons

- Dans un salon public, on discute et l’on crée ou rejoint une table ; la plupart des salons exigent un Chat Pass pour parler, créer ou rejoindre une partie [S-FAQ].
- Le créateur d’une table peut échanger les places et exclure un joueur absent ou indésirable [S-NEWS-15].
- Les parties privées existent hors de toute conversation, se partagent par lien et voient leur délai d’annulation allongé pour permettre de programmer une partie [S-NEWS-15].
- Pour Ocho, le lien ouvre une partie dans un navigateur, sans compte ni téléchargement [S-NEWS-8].
- Un avis de 2018 relevait une limite de deux à trois parties ouvertes par salon et des parties abandonnées impossibles à fermer [S-AS-US]. On ignore si cette limite existe encore.

## Pendant la partie

- Chat en direct à côté du jeu ; sur iPad, chat en grand panneau latéral en paysage [S-AS-US].
- Affichage des adversaires, accès à leur profil.
- En Live, la partie continue si un joueur est inactif ; certains jeux le déclarent forfait après quelques tours manqués (Legions : 2 tours) [S-GAMES-PAGES].
- Bouton d’abandon : absent de certains jeux selon un avis de septembre 2026 [S-AS-US].

## Fin de partie

Écran de résultat, gain d’XP et de victoires, enchaînement « rejouer » (revu fin 2025) [S-NEWS-6], retour à la conversation. Les parties terminées restent visibles sur l’accueil (correctif Android 7.4.0, août 2026) [S-NEWS-2]. Le détail visuel de l’écran de fin n’a pas été trouvé.

## Évolutions de l’interface

| Date | Changement | Source |
|---|---|---|
| Février 2019 | Groups 2.0 : interface de groupe calquée sur les salons | [S-MED-GROUPS] |
| Avril 2024 | Barre de navigation centrée sur les jeux, sélection et traduction de texte | [S-NEWS-12] |
| Été 2024 | Onglet Jeux avec catégories et tri, nouvelle interface de réponse | [S-NEWS-12] |
| Fin 2025 | Objectif : même apparence sur iOS et Android | [S-NEWS-6] |
| Mars 2026 | Discover, Aura, Hype | [S-AURA] |
| Juin-juillet 2026 | Nouvelle boutique, tri par nom ou prix | [S-NEWS-2] |
| Août 2026 | Interface « Liquid Glass » sur iOS | [S-NEWS-2] |
| Septembre 2026 | Collection en album (objets possédés et manquants) | [S-NEWS-2] |
| Décembre 2026 | Habillage du 10e anniversaire | [S-AS-US] |

## Points de friction relevés

| Friction | Fréquence et source |
|---|---|
| Connexion au serveur impossible après une mise à jour, « Connecting to server », « Waiting for network » | 8 avis App Store sur 80 depuis décembre 2025 évoquent la connexion ; avis Google Play des 3 et 16 décembre 2026 [S-AS-RSS], [S-GP] |
| Blocage qui n’empêche pas de retomber sur la personne | 8 avis sur 80 [S-AS-RSS] |
| Joueurs qui quittent la table, absence de bouton d’abandon | Avis de septembre et octobre 2026 [S-AS-US], [S-AS-RSS] |
| Perte de compte faute d’e-mail ou après suppression | FAQ, avis de juin 2026 [S-FAQ], [S-AS-RSS] |
| Affichage paysage imposé sur iPad | Avis App Store 2026 [S-AS-US] |
| Application absente des nouveaux téléphones Huawei (pas de Google Play) | Avis Google Play du 2026-11-24 [S-GP] |
| Lancement impossible sur iOS 16 après une mise à jour | Avis du 2026-12-10 [S-AS-RSS] |
| Notifications push en panne, sons imposés | Avis d’octobre et novembre 2026 [S-AS-RSS] |
| Boutique Android différente d’iOS pendant les soldes d’été 2026 | L’éditeur conseille de demander à un ami sur iOS [S-NEWS-2] |

Les comptages par mots-clés portent sur un échantillon de 272 avis App Store (flux public, 4 pays) dont 80 postérieurs au 2025-12-01 ; ils indiquent des tendances, pas des proportions représentatives.

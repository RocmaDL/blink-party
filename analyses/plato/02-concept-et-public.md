# 02. Concept et public

## Pitch

Plato est une messagerie dont les jeux sont un mode de conversation. On y discute en privé, en groupe ou dans des salons publics, et l’on lance une partie de billard, d’Ocho (genre Uno) ou de Loup-garou sans quitter la discussion. Le slogan de la page À propos résume l’intention : venir pour les jeux, rester pour les gens [S-ABOUT]. Le site se présente comme « The Messenger for Multiplayer Games » [S-HOME].

Le catalogue compte 58 entrées au 2026-12-18, toutes développées en interne, du jeu de dés de 3 minutes à la partie d’échecs à 24 heures par coup (voir [04-jeux/00-index.md](04-jeux/00-index.md)).

## Piliers de design déclarés par l’éditeur

| Pilier | Ce que l’éditeur en dit | Traduction dans le produit |
|---|---|---|
| Les jeux comme lien social | Les jeux sont « la colle sociale » qui rapproche les gens [S-ABOUT] | Chat à côté de chaque partie, parties lancées depuis une conversation, salons publics, groupes |
| Jeu « pur » | Refus du pay-to-win et des « gimmicks prédateurs » de l’industrie [S-ABOUT] | Achats présentés comme cosmétiques ; exceptions relevées : jetons de Poker rechargeables, Légions achetables dans Legions, Chat Pass payant pour parler dans les salons publics (voir [06-economie-et-progression.md](06-economie-et-progression.md)) |
| Respect des joueurs | Pas de publicité, pas de pistage inutile [S-ABOUT] ; publicités supprimées en 2021 après deux ans d’essai [S-MED-KILLADS] | Aucune régie publicitaire détectée par AppGoblin sur Android [S-APPGOBLIN] |
| Les millisecondes comptent | Citation de Frank Herbert sur le temps volé [S-ABOUT] | Application unique qui se veut légère, jeux sans téléchargement séparé, conçue pour les réseaux lents [S-DOWNLOAD] |
| Entrée sans friction | Pas de compte à créer avant de jouer, pas de numéro de téléphone, pas d’aspiration des contacts [S-NEWS-1], [S-DOWNLOAD] | Compte créé à l’ouverture, e-mail facultatif (mais nécessaire pour récupérer le compte) [S-FAQ] ; Ocho jouable dans un navigateur sans compte |

## Public visé

L’éditeur ne publie pas de profil démographique. Les indices disponibles dessinent quatre usages, que le site cible explicitement avec ses pages « Why Plato? » [S-SOL] :

| Usage | Ce que dit le site | Indices complémentaires |
|---|---|---|
| Couples à distance | Jouer au billard, au bowling ou à Ocho pendant un appel vidéo, pour meubler les silences | Avis App Store d’octobre 2026 : un joueur joue avec une amie qui vit à l’autre bout du pays [S-AS-RSS] |
| Groupes d’amis | Réveiller une conversation de groupe en y lâchant un lien de partie (WhatsApp, Telegram, iMessage) ; Werewolf et Bingo pour les grands groupes | Parties privées à lien, invitations directes [S-NEWS-15] |
| Amis sur iOS et Android | Jouer ensemble malgré la barrière iMessage (« green bubble ») | Le site ne nomme pas de concurrent, mais l’argument vise les jeux réservés à iMessage comme GamePigeon (déduction) |
| Rencontre de nouvelles personnes | Salons publics, Explore, Aura, Perfect Match | Perfect Match (octobre 2026, iOS) : préférences de genre, de type de relation, de langue et de lieu, puis partie d’Ocho au tour par tour [S-NEWS-1] |

Géographie : l’application est traduite en 20 langues, dont l’arabe, le persan, le hindi, l’indonésien, le malais, le thaï et le turc [S-AS-US]. Les actualités célèbrent le Ramadan, l’Aïd, Norouz, Holi, le Nouvel An lunaire et le carnaval brésilien ; un message est adressé aux joueurs persans à propos d’achats frauduleux de pièces ; l’annonce de Truco est rédigée d’abord en espagnol [S-NEWS-*]. Les leaderboards publics montrent des pseudonymes de nombreuses origines [S-LEADER]. Plato vise donc un public mondial, avec un poids visible du Moyen-Orient, de l’Asie du Sud-Est et de l’Amérique latine. La répartition réelle par pays n’a pas été trouvée.

Âge : inscription interdite aux moins de 13 ans [S-TERMS], classement 18+ sur l’App Store US et Teen sur Google Play [S-AS-US], [S-GP]. Plusieurs avis récents décrivent des mineurs exposés à des adultes mal intentionnés (voir [13-moderation-et-securite.md](13-moderation-et-securite.md)). Le public réel compte donc des adolescents, sans chiffre disponible.

## Positionnement face aux autres offres de jeu social

| Offre | Support | Modèle | Ce qui la distingue de Plato | Source |
|---|---|---|---|---|
| **Plato** | Application mobile iOS et Android (et Mac), Ocho sur le web | Gratuit, sans pub, cosmétiques et monnaie premium | Messagerie complète (privé, groupes, salons publics), 58 jeux maison, multiplateforme | Ce dossier |
| GamePigeon | Extension iMessage, iOS uniquement | Non étudié | Vit dans iMessage : aucun Android, pas de salons publics ni de rencontre ; catalogue d’une vingtaine de jeux courts (billard, mini-golf, basket, cup pong, fléchettes, échecs) très proche des jeux de sport de Plato | Fiche App Store, Wikipédia [S-GAMEPIGEON] |
| Board Game Arena | Navigateur et applications | Gratuit avec abonnement premium | Plus de 800 à 900 jeux de société sous licence, public d’amateurs de jeux de société ; propriété d’Asmodee ; 10 millions de comptes en août 2024 | Asmodee, GamesBeat [S-BGA] |
| Jackbox Games | Un écran partagé (console, PC, TV) plus les téléphones des joueurs comme manettes via jackbox.tv | Packs payants, un seul acheteur par groupe | Soirée en présentiel ou en visioconférence partagée ; pas de messagerie ni de jeu asynchrone | Site officiel [S-JACKBOX] |
| Discord Activities | Jeux lancés dans un salon vocal ou un appel Discord, ordinateur et mobile | Non étudié | Repose sur la voix et sur les communautés Discord existantes ; Plato mise au contraire sur le texte, notamment pour la déduction sociale | Blog et documentation Discord [S-DISCORD] |
| Facebook Instant Games (Messenger) | Jeux HTML5 dans Messenger | Gratuit, publicité | Cité comme concurrent direct au lancement de Plato en 2016 | PocketGamer.biz [S-PGB-2016] |

Autres concurrents qu’il faudrait étudier pour Blink Party, non analysés dans ce dossier faute de sources consultées : les applications de jeux de société en ligne mono-titre très populaires (Ludo, billard, dominos, jeux de cartes régionaux) et les applications de « party games » vocaux.

## Ce que Plato revendique et que les autres n’ont pas

1. **Une seule application pour tout le groupe**, quel que soit le téléphone : c’est l’argument le plus martelé par le site [S-SOL].
2. **La partie comme message** : une partie au tour par tour vit dans une conversation privée, comme un fil de discussion [S-NEWS-1].
3. **La déduction sociale par écrit** : le site présente Werewolf et Conspiracy comme jouables en silence, en classe ou au travail, sans maître du jeu, l’application gérant rôles, phases de nuit et votes [S-SOL]. Une file Werewolf « English (Voice) » existe toutefois (voir [04-jeux/04-social.md](04-jeux/04-social.md)).
4. **La rencontre** : Aura, Explore, Hype et Perfect Match font de Plato un réseau social de rencontre par le jeu, au-delà du cercle d’amis.

## Tension de positionnement

Plato tire dans deux directions. Côté « amis », il promet un outil discret pour jouer entre proches. Côté « inconnus », il pousse la découverte de nouvelles personnes, la visibilité payante (Hype) et la rencontre (Perfect Match). La seconde direction alimente l’engagement mais aussi les problèmes de modération relevés par les avis (harcèlement, prédateurs). Un avis de novembre 2026 reproche justement à l’application de « pousser le social » même quand ce n’est pas souhaité [S-AS-RSS]. Pour Blink Party, ce choix de positionnement est à trancher tôt.

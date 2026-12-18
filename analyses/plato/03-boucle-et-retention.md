# 03. Boucle principale et rétention

## Boucle principale

Plato n’a pas une boucle mais trois portes d’entrée vers la même partie, et toutes ramènent à une conversation.

```
Ouvrir l’app ──► Accueil (conversations en cours, parties à mon tour, onglet Jeux, Actualités)
     │
     ├─► Jouer avec des amis : conversation ou groupe ► créer une partie ► amis invités ou lien partagé
     ├─► Jouer avec des inconnus : onglet Jeux ► Quick Play (matchmaking) ou Ranked
     └─► Traîner : salon public de sa langue ► discuter ► rejoindre une table ouverte
                         │
                         ▼
     Partie (chat à côté du jeu) ► résultat ► « rejouer » ou retour au chat
                         │
                         ▼
     Ajouter en ami, donner de l’Aura, offrir un cadeau ► nouvelle conversation ► prochaine partie
```

Sources de la boucle : parties privées, invitations directes et contrôle des parties [S-NEWS-15] ; salons publics par langue [S-COMMUNITY] ; Quick Play et files par jeu dans les données des pages de jeux [S-GAMES-PAGES] ; Aura, Explore et cadeaux ouverts [S-AURA] ; lien de partie Ocho jouable dans un navigateur [S-NEWS-8].

Ce qui distingue cette boucle d’un jeu classique :

- **La conversation est l’état persistant**, pas la partie. Une partie au tour par tour vit dans un fil privé ; on joue un coup, on laisse un message, on revient quand l’autre a joué. L’éditeur rappelle que c’était le cœur de l’application à son lancement [S-NEWS-1].
- **Le jeu sert de prétexte à la relation.** La version française du site le formule ainsi : le jeu est le prétexte, le lien est l’objectif [S-FR-JEUX]. Les pages « Why Plato? » vendent la partie comme un remède aux silences d’un appel vidéo ou d’un groupe WhatsApp endormi [S-SOL].
- **L’inconnu devient un ami en une partie** : profil consultable depuis la table, demande d’ami, Aura donnée d’un double tap dans Discover [S-AURA].

## Sessions types

Aucune donnée publique ne décrit les sessions réelles. Les quatre profils ci-dessous sont déduits des fonctions documentées et des avis ; leurs durées sont des estimations.

| Session | Déroulé | Durée estimée | Base de l’estimation |
|---|---|---|---|
| Micro-session asynchrone | Notification ou ouverture spontanée, un ou plusieurs coups dans des parties Turn-Based en cours, un message | Moins de 2 min | Mode Turn-Based jusqu’à 24 h par coup [FAQ des pages de jeux] |
| Partie rapide | Quick Play sur un jeu court (Bowling, Mini Golf, Ocho), éventuellement « rejouer » une ou deux fois | 3 à 15 min | Durées de partie de [04-jeux/07-durees-de-partie.md](04-jeux/07-durees-de-partie.md) |
| Soirée entre proches | Appel vidéo ou vocal en parallèle, enchaînement de parties dans un groupe privé ou une partie privée | 30 à 90 min | Pages « For Couples » et « For Groups » [S-SOL] ; avis de couples et de familles [S-AS-RSS] |
| Présence en salon public | Discussion dans le salon de sa langue, parties de Werewolf, Ludo ou Backgammon entre habitués, Aura et cadeaux | Variable, longue chez les joueurs assidus | Avis décrivant des communautés de salon, groupes communautaires [S-PLATOPEDIA] |

## Durée moyenne d’une session

**Non trouvée.** Ni l’éditeur, ni la presse, ni les outils tiers consultés ne publient de durée de session.

Estimation d’un plafond, à prendre avec prudence. L’éditeur annonce environ 57 parties lancées par seconde en 2026, soit environ 4,9 millions par jour, et plus d’un million de joueurs par jour [S-NEWS-1]. Avec 2 à 3 joueurs par partie en moyenne (hypothèse : la plupart des jeux se jouent à 2), cela fait 10 à 15 millions de participations par jour, donc au plus 10 à 15 parties par joueur quotidien. Multipliées par la durée médiane pondérée de 4,7 à 5,4 minutes, on obtient **au plus 47 à 80 minutes de jeu par joueur quotidien et par jour**. C’est un plafond : le nombre réel de joueurs quotidiens est supérieur à un million, ce qui fait baisser le résultat, et le temps passé à discuter hors partie n’est pas compté. L’ordre de grandeur indique néanmoins un noyau de joueurs très assidus, ce que confirment des avis de joueurs présents depuis des années (« plus de 1 200 jours », avis de novembre 2026) [S-AS-RSS].

## Leviers de retour

| Levier | Fonctionnement documenté | Source |
|---|---|---|
| Parties au tour par tour en attente | Un coup attend le joueur ; jusqu’à 24 h par coup selon les jeux | FAQ des pages de jeux |
| Amis, groupes, conversations privées | Le cercle social est dans l’application ; statut en ligne visible des amis (désactivable) | [S-FAQ], lettre du producteur 2024 [S-NEWS-12] |
| Quête quotidienne | Depuis juin 2025 : quêtes différentes chaque jour, récompenses exclusives, plus de pièces, surtout le week-end. Plus ancien : quête validée en gagnant deux parties Ranked ou de tournoi | [S-NEWS-8], [S-NEWS-20] |
| Récompense quotidienne | Un objet gratuit par jour à l’ouverture de l’application (article migré, date inconnue) | [S-NEWS-19] |
| Saisons Ranked | Saisons numérotées (saison 23 terminée en octobre 2026), paliers Bronze, Silver, Gold, prix en fin de saison ; « Protection Pass » payant qui retient le meilleur classement de la saison | [S-NEWS-2], [S-NEWS-7] |
| Tournois | Inscription à 5 pièces, objets à gagner ; tournois organisés par les joueurs. Un avis de novembre 2026 regrette leur annulation, sans annonce officielle trouvée | [S-NEWS-20], [S-AS-US], [S-AS-RSS] |
| Événements thématiques | Collection d’objets à thème presque chaque semaine (Halloween, Ramadan, Norouz, Saint-Valentin, univers fantastiques), objets « vaultés » qui reviennent pendant les soldes | 21 pages d’actualités [S-NEWS-*] |
| Collection | Depuis septembre 2026 sur iOS, la collection affiche aussi les objets manquants, comme un album d’autocollants | [S-NEWS-2] |
| Aura, Hype, vues de profil | Aura : jusqu’à 5 par personne et par jour, gratuite ; Hype : visibilité payante de 24 h dans Discover ; compteur de vues du profil | [S-AURA] |
| Nouveaux jeux | Rythme de sortie irrégulier (3 jeux entre septembre et décembre 2026) ; objectif 2027 : un nouveau jeu par mois | [S-NEWS-1] |
| Notifications | Notifications de messages, d’invitations et de tour ; mise en sourdine d’une conversation pour une durée choisie (annoncée en 2024). À l’origine, l’éditeur revendiquait l’absence de notifications « inutiles » | [S-NEWS-12], [S-MED-INTRO] |

## Indicateurs de rétention publiés

Aucun taux de rétention (J1, J7, J30) n’a été trouvé. Seuls repères indirects : 30 millions d’inscrits pour 5 millions de joueurs mensuels en février 2021 [S-MED-KILLADS], soit environ un inscrit sur six actif dans le mois ; plus d’un million de joueurs par jour en décembre 2026 [S-NEWS-1].

## Lecture pour Blink Party

La rétention de Plato repose moins sur la progression que sur le graphe social : on revient parce qu’un ami a joué son coup, parce que le groupe discute, parce qu’un habitué du salon est en ligne. Les systèmes de progression (Ranked, quêtes, collection) existent mais restent secondaires, et le Ranked a été suspendu à l’automne 2026, le temps de renforcer l’anti-triche. La partie courte, la conversation persistante et la partie au tour par tour forment le trio qui fait revenir.

# 08. Contrat de mini-jeu

Destinataire : un développeur qui crée un mini-jeu **sans toucher au plateau ni aux autres mini-jeux**. Contexte supposé (PRD) : Next.js pour les téléphones, serveur temps réel Colyseus avec état centralisé, plateau 2D sur la télé. Les types ci-dessous sont une **ébauche** ; le code du projet les reprendra.

Principe : le mini-jeu **joue**, le moteur **décide de ce que ça rapporte**. Un mini-jeu rend un classement ; il ne touche jamais aux pièces, Blinks, objets ou au plateau.

## 1. Ce que le moteur transmet

| Donnée | Contenu |
| --- | --- |
| `joueurs` | Les joueurs **présents au lancement** : `id`, `pseudo`, `avatar`, `couleur`, `connecte` |
| `classementActuel` | Rang général de chaque joueur dans la partie (information : un mini-jeu peut s’en servir pour l’équilibrage, par exemple un handicap, mais **jamais pour modifier le résultat**) |
| `nombreJoueurs` | Entier de 3 à 8 |
| `graine` | Nombre entier de 32 bits propre à ce lancement. Tout hasard du mini-jeu doit venir d’un générateur initialisé avec cette graine, pour rejouer une partie à l’identique |
| `reglages` | Langue, son de la télé coupé ou non, indice de difficulté éventuel |
| `langue` | `fr` ou `en` |
| `numeroTour`, `toursTotal` | Pour adapter la durée d’explication si le jeu a déjà été joué |
| `dejaJoue` | Booléen : le mini-jeu a déjà été joué dans cette partie (règle en une phrase au lieu de la démonstration) |
| `horloge` | Fonctions fournies par le moteur : heure serveur, minuteur |

Rien d’autre : pas d’accès aux pièces, aux Blinks, aux objets, ni au plateau.

## 2. Cycle de vie

Le moteur pilote les phases ; le mini-jeu les implémente.

| Phase | Durée | Contenu | Qui la termine |
| --- | --- | --- | --- |
| `intro` | 15 s au plus | Règle en une phrase, démonstration de 15 s au plus. Mini-jeu déjà joué : rappel en une phrase, 5 s | Le mini-jeu (appel `introTerminee`) ou le moteur à 15 s |
| `jeu` | `dureeJeuSecondes`, déclarée | Le mini-jeu proprement dit | Le mini-jeu quand tout est fini, ou le moteur à la durée maximale |
| `resultats` | 15 s au plus | Affichage du classement et de faits marquants, **sans** les récompenses (le moteur les affiche après) | Le moteur à 15 s |

Durées de référence : intro + jeu + résultats ≤ 3 min nominales, 4 min au plus (PRD : 3 à 4 min tout compris). Le plafond du moteur est 240 s ; un mini-jeu qui a besoin de plus doit se justifier devant le chef de projet.

### Déconnexion pendant le mini-jeu
- Le moteur prévient avec `joueurDeconnecte(id)`.
- Par défaut, le joueur est **classé dernier** (PRD). S’il y a plusieurs déconnectés, ils sont classés derniers, dans l’ordre où ils sont partis (le premier parti est le dernier).
- Le mini-jeu peut déclarer `retourAutorise: true`. Alors, si le joueur revient avant la fin de la phase `jeu`, `joueurReconnecte(id)` est appelé et le mini-jeu peut le replacer en jeu avec l’état courant (son classement n’est plus forcé au dernier rang). Sinon, il revient en spectateur.
- Un joueur déconnecté ne doit jamais bloquer la phase : le mini-jeu doit prévoir une saisie manquante (valeur par défaut ou tirage).

### Abandon
- Si le nombre de joueurs présents tombe **sous le minimum déclaré**, le moteur annule le mini-jeu. Aucun classement, aucune récompense d’objet. Chaque joueur présent reçoit les pièces du rang ⌈N/2⌉ (voir tableau). Le tour continue.
- Si le mini-jeu lève une erreur ou ne rend pas son résultat dans les 5 s qui suivent la fin de la phase, le moteur traite le tour comme annulé (même règle) et consigne l’erreur.
- Le chef n’a pas de bouton d’abandon : la durée maximale suffit.

## 3. Ce qu’un mini-jeu doit renvoyer

```ts
interface ResultatMiniJeu {
  // Classement COMPLET, sans ex æquo : un identifiant de joueur par rang, du 1er au dernier.
  classement: IdJoueur[];
  // Tous les joueurs du contexte apparaissent exactement une fois.
  // Statistiques utiles aux bonus de fin (facultatives, voir plus bas).
  stats?: Record<IdJoueur, StatsMiniJeu>;
  // Faits marquants pour l’écran de résultats (une phrase par fait, traduite).
  faitsMarquants?: string[];
}
```

**Départage.** Le mini-jeu écrit sa règle de départage et la déclare (`regleDepartage`). Elle doit être déterministe pour une graine donnée. Exemples : « le plus rapide à répondre », « le tirage de la graine ». Aucun ex æquo n’est accepté : si le classement contient un doublon ou omet un joueur, le moteur rejette le résultat et traite le tour comme annulé.

**Statistiques pour les bonus de fin.** Le moteur suit déjà les victoires et le rang moyen. Un mini-jeu peut ajouter des statistiques facultatives (`stats`), par exemple `reponsesCorrectes`, `fauxFrancs`. Elles ne rapportent rien d’elles-mêmes ; elles servent à des catégories de bonus futures (`06-bonus-de-fin.md`). Format libre mais sérialisable.

## 4. Ce qu’un mini-jeu fait gagner ou perdre

Le moteur applique les récompenses **à partir du classement**. Le mini-jeu ne choisit rien.

**Exception, tout ou rien** : un mini-jeu peut renvoyer `partage` (liste de gagnants). Le moteur donne alors la cagnotte, somme de la ligne du barème, aux gagnants à parts égales (arrondi inférieur) ; les autres ne touchent rien. Le mini-jeu ne fixe toujours aucun montant. Utilisé par Passager clandestin.

| Joueurs | 1er | 2e | 3e | 4e | 5e | 6e | 7e | 8e |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 3 | 8 | 5 | 2 | | | | | |
| 4 | 8 | 6 | 4 | 2 | | | | |
| 5 | 8 | 6 | 5 | 4 | 2 | | | |
| 6 | 8 | 7 | 6 | 4 | 3 | 2 | | |
| 7 | 8 | 7 | 6 | 5 | 4 | 3 | 2 | |
| 8 | 8 | 7 | 6 | 5 | 5 | 4 | 3 | 2 |

Source : `simulation/reglages.json`, clé `gains_mini_jeu_par_rang`. Valeurs de départ, à valider en test.

- **Objet gratuit** : le gagnant en choisit un parmi 3 tirés par le moteur (`04-objets-et-boutique.md`).
- **Prime de rattrapage** : +2 pièces pour les derniers du classement général, ajoutée par le moteur (`02-economie.md`).
- **Mini-jeu annulé** : tous les présents reçoivent les pièces du rang ⌈N/2⌉ (3e pour 5 joueurs, 2e pour 4), pas d’objet.
- **Pièces négatives** : aucune. Un mini-jeu ne retire jamais de pièces.

### Interdictions

Un mini-jeu **n’a pas le droit** de :

1. modifier les pièces, les Blinks, les objets ou les positions d’un joueur ;
2. lire l’inventaire d’un joueur ;
3. décider de ses récompenses (le moteur lit le classement) ;
4. rendre un classement avec ex æquo ou incomplet ;
5. utiliser un hasard non dérivé de la graine ;
6. attendre indéfiniment un joueur (dépendance bloquante) ;
7. exiger plus de 8 joueurs ou moins de 3 ;
8. dépendre de réflexes (PRD : « aucun jeu nerveux ») ;
9. envoyer au téléphone une information privée d’un autre joueur ;
10. écrire dans l’état global de la partie en dehors de son propre espace.

## 5. Ce qu’il déclare

Le mini-jeu s’enregistre auprès du moteur avec une déclaration, **un fichier par mini-jeu** (comme les cases et les objets).

```ts
interface DeclarationMiniJeu {
  id: string;                   // "compte-juste"
  nom: Traductions;             // { fr: "…", en: "…" }
  regleEnUnePhrase: Traductions;// affichée à la télé en intro
  rappelEnUnePhrase: Traductions;
  joueursMin: number;           // ≥ 3
  joueursMax: number;           // ≤ 8
  dureeJeuSecondes: number;     // phase jeu, ≤ 150 nominale
  dureeMaxSecondes: number;     // ≤ 240, intro et résultats inclus
  retourAutorise: boolean;      // un joueur qui revient peut-il rejouer ?
  regleDepartage: Traductions;
  besoins: Besoin[];            // "audioTele" | "saisieTexte" | "camera" | "micro" | "capteurs"…
  contenuRenouvelable: boolean; // le contenu change à chaque partie ?
  sourceContenu?: string;       // ex. "api-deezer", "fichier:questions.json"
  etiquettes?: string[];        // "quiz", "bluff", "estimation"
}
```

**Besoins.** Un besoin non disponible sur la télé ou un téléphone écarte le mini-jeu (comme « joueurs sous le minimum »). Exemple : « audioTele » est écarté si le chef a coupé le son.

**Sélection.** Le moteur écarte un mini-jeu si le nombre de joueurs présents est sous son minimum ou sur son maximum, et ne tire jamais le même mini-jeu deux tours de suite (PRD).

## 6. Contrat technique

```ts
type IdJoueur = string;
type Traductions = { fr: string; en?: string };

interface JoueurMiniJeu {
  id: IdJoueur;
  pseudo: string;
  avatar: string;          // identifiant d’avatar, la DA fournit les images
  couleur: string;         // identifiant de couleur
  connecte: boolean;
}

interface ContexteMiniJeu {
  joueurs: JoueurMiniJeu[];            // présents au lancement
  classementActuel: IdJoueur[];        // classement général, du 1er au dernier
  nombreJoueurs: number;
  graine: number;                      // entier 32 bits
  reglages: { sonTele: boolean; difficulte?: "facile" | "normal" };
  langue: "fr" | "en";
  numeroTour: number;
  toursTotal: number;
  dejaJoue: boolean;
  horloge: { maintenant(): number; apres(ms: number, rappel: () => void): void };
  // Outils fournis par le moteur : envoi d’état à la télé et aux téléphones.
  tele: { afficher(vue: unknown): void };
  telephone: (id: IdJoueur) => { afficher(vue: unknown): void };
  // Fin de phase : à appeler quand le mini-jeu a fini avant la durée max.
  signaler: { introTerminee(): void; jeuTermine(): void };
}

interface StatsMiniJeu { [nom: string]: number | string | boolean }

interface InstanceMiniJeu {
  demarrerIntro(): void;
  demarrerJeu(): void;
  // Message d’un téléphone (saisie, choix). Rejeter ce qui est hors phase ou invalide.
  recevoir(joueur: IdJoueur, message: unknown): void;
  joueurDeconnecte(joueur: IdJoueur): void;
  joueurReconnecte(joueur: IdJoueur): void;
  // Appelé à la fin de la phase jeu (naturelle ou forcée) : rend le résultat.
  terminer(): ResultatMiniJeu;
  // Appelé à la phase résultats : aucune règle côté moteur sur l’affichage.
  demarrerResultats(): void;
  // Libère minuteurs et ressources. Appelé quoi qu’il arrive.
  detruire(): void;
}

interface ModuleMiniJeu {
  declaration: DeclarationMiniJeu;
  creer(contexte: ContexteMiniJeu): InstanceMiniJeu;
}
```

Pour les bots du mode test, un module peut aussi définir `messageBot(alea, joueur, vue)` : le serveur le rappelle à chaque nouvelle vue téléphone du bot pendant la phase jeu ; `undefined` = ne rien envoyer.

Les téléphones et la télé reçoivent des « vues » (données d’affichage) produites par le mini-jeu ; le moteur ne connaît pas leur forme. Les interfaces d’affichage restent hors de ce contrat (elles dépendent de la DA et de Next.js).

**Rôle de Colyseus.** L’instance vit dans la salle de partie, côté serveur : l’état est tenu par le serveur, ce qui rend possible le retour d’un joueur déconnecté. Le mini-jeu n’ouvre jamais de connexion de son côté.

## 7. Exemple minimal : « Compte juste » (fictif)

Règle : « Combien de pièces y a-t-il dans le pot ? Le plus proche gagne. » Chaque joueur envoie un nombre ; le plus proche l’emporte. Aucun réflexe, aucun contenu externe, 45 s de jeu.

```ts
// Mini-jeu fictif pour illustrer le contrat. Pas du code de production.
import type { ModuleMiniJeu, ContexteMiniJeu, ResultatMiniJeu, IdJoueur } from "./contrat";

export const compteJuste: ModuleMiniJeu = {
  declaration: {
    id: "compte-juste",
    nom: { fr: "Compte juste", en: "Spot On" },
    regleEnUnePhrase: { fr: "Devine le nombre de pièces dans le pot : le plus proche gagne." },
    rappelEnUnePhrase: { fr: "Même règle : le plus proche du bon nombre l’emporte." },
    joueursMin: 3,
    joueursMax: 8,
    dureeJeuSecondes: 45,
    dureeMaxSecondes: 120,
    retourAutorise: true,
    regleDepartage: { fr: "En cas d’égalité, celui qui a répondu le premier." },
    besoins: [],
    contenuRenouvelable: true,
    etiquettes: ["estimation"],
  },

  creer(ctx: ContexteMiniJeu) {
    // Hasard dérivé de la graine du moteur, jamais Math.random().
    const alea = mulberry32(ctx.graine);
    const vraiNombre = 20 + Math.floor(alea() * 180);
    const reponses = new Map<IdJoueur, { valeur: number; heure: number }>();
    let phaseJeu = false;

    return {
      demarrerIntro() { /* afficher la règle ; dejaJoue → rappel de 5 s */ },
      demarrerJeu() { phaseJeu = true; /* envoyer la vue de saisie aux téléphones */ },

      recevoir(joueur, message) {
        if (!phaseJeu || reponses.has(joueur)) return;           // hors phase ou déjà répondu
        const valeur = Number((message as { valeur: unknown }).valeur);
        if (!Number.isFinite(valeur)) return;                     // saisie invalide ignorée
        reponses.set(joueur, { valeur, heure: ctx.horloge.maintenant() });
        if (reponses.size === ctx.joueurs.filter(j => j.connecte).length) ctx.signaler.jeuTermine();
      },

      joueurDeconnecte() { /* rien : il sera classé après les répondants */ },
      joueurReconnecte() { /* peut encore répondre tant que la phase dure */ },

      terminer(): ResultatMiniJeu {
        phaseJeu = false;
        const ordre = [...ctx.joueurs.map(j => j.id)].sort((a, b) => {
          const ra = reponses.get(a), rb = reponses.get(b);
          if (!ra && !rb) return a < b ? -1 : 1;                  // départage stable
          if (!ra) return 1;                                       // pas de réponse : derrière
          if (!rb) return -1;
          const ecart = Math.abs(ra.valeur - vraiNombre) - Math.abs(rb.valeur - vraiNombre);
          return ecart !== 0 ? ecart : ra.heure - rb.heure;        // égalité : le plus rapide
        });
        return {
          classement: ordre,                                       // complet, sans ex æquo
          stats: Object.fromEntries(ordre.map(id => [id, { ecart: reponses.has(id) ? Math.abs(reponses.get(id)!.valeur - vraiNombre) : -1 }])),
          faitsMarquants: [`Le bon nombre était ${vraiNombre}.`],
        };
      },

      demarrerResultats() { /* afficher classement et fait marquant */ },
      detruire() { reponses.clear(); },
    };
  },
};

function mulberry32(a: number) {
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
```

Remarques sur l’exemple : il n’écrit rien en dehors de son instance ; il ne touche aucune pièce ni aucun objet ; son départage est déterministe pour une graine et un ordre de réponse donnés ; son classement contient chaque joueur une fois.

## 8. Liste de contrôle avant de livrer un mini-jeu

- [ ] Déclaration complète, 3 à 8 joueurs gérés (ou un minimum et un maximum assumés).
- [ ] Intro de 15 s au plus, résultats de 15 s au plus, durée maximale respectée.
- [ ] Rappel court si déjà joué.
- [ ] Classement complet, sans ex æquo, départage écrit dans la déclaration.
- [ ] Un joueur déconnecté ne bloque jamais la phase.
- [ ] Hasard dérivé de la graine seulement.
- [ ] Aucune écriture sur pièces, Blinks, objets ou plateau.
- [ ] Textes en français (accents, apostrophe ’, espace insécable avant « : », « ? » et « ! ») et anglais si déclaré.
- [ ] Testé à 3 et à 8 joueurs, avec un joueur déconnecté en cours de jeu.
- [ ] La règle tient en une phrase.

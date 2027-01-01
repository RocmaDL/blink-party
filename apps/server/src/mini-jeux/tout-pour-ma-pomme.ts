// Mini-jeu « Tout pour ma pomme » : un coffre de pièces en chocolat, un choix en secret, cinq fois de suite.
// Personne ne rafle : parts égales. Un seul rafle : il a tout. Plusieurs raflent : ils perdent leur mise, et le coffre va à ceux
// qui partagent. Tout le monde rafle : chacun perd sa mise et le coffre se referme.
//
// Le secret d’abord. Un choix n’existe que dans la vue de son auteur jusqu’à la révélation. Ni la télé, ni un autre
// téléphone, ni une heure, ni le hasard du jeu n’en dépendent avant : deux parties où un seul choix diffère envoient les
// mêmes vues aux mêmes heures jusque-là (essai « parties jumelles »).
import type { ChoixPomme, IssueMiniJeu, JoueurPomme, MainPomme, ManchePomme, MessagePomme, VerdictPomme, VueTelephonePomme, VueTelePomme } from "@blink/shared";
import { ID_TOUT_POUR_MA_POMME, POMME_MISE } from "@blink/shared";
import { issueDuClassement } from "./classement.js";
import type { BotMiniJeu, IdJoueur, MinuteurMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { ACTION_MIN_MS, derniereManche, dureeJeuManches } from "./manches.js";
import { S } from "./schema.js";
import { botPomme } from "./tout-pour-ma-pomme-bot.js";
import { CONSIGNES_POMME, creerConteur, detailDuVerdict, pieces, titreDuVerdict } from "./tout-pour-ma-pomme-phrases.js";

type Mode = Extract<VueTelePomme, { etape: "jeu" }>["mode"];

const REGLE = "En secret, partage le coffre ou rafle-le\u00a0: seul à rafler, tu prends tout\u00a0!";
const RAPPEL = "Seul à rafler, tu prends tout\u00a0; à plusieurs, vous perdez.";
const DEPARTAGE = "À égalité\u00a0: le plus gros coup, puis le plus de mains dans le coffre.";
const PERSONNE = "Personne n’a gagné de pièce.";
const TROP_TARD = "Trop tard, la partie a avancé.";

const MANCHES = 5;
/**
 * Pièces dans chaque coffre, selon le nombre de joueurs : de 5 à 12, plus au dernier, et toujours de quoi faire des parts égales.
 * Réglé par simulation avec la mise (fiche du jeu).
 */
const COFFRES: Readonly<Record<number, readonly number[]>> = {
  3: [6, 6, 9, 9, 12],
  4: [8, 8, 8, 12, 16],
  5: [5, 10, 10, 10, 15],
  6: [6, 6, 12, 12, 18],
  7: [7, 7, 7, 7, 14],
  8: [8, 8, 8, 8, 16],
};

/** Durées (ms). `n` : joueurs. À trois, personne n’attend plus de 15 s entre deux choix. */
const PREMIERE_CLOCHE_MS = 1_600;
/** À grande table, les cloches se suivent plus vite : la révélation et le bilan tiennent de 10 à 14 s, de 3 à 8 joueurs. */
const ecartDesCloches = (n: number): number => (n <= 4 ? 1_200 : n <= 6 ? 900 : 700);
const D = {
  annonce: 3_400,
  /** Entraînement : le temps de lire. */
  annonceEssai: 5_500,
  choix: ACTION_MIN_MS,
  /** Tout le monde a choisi : on n’attend pas la fin. */
  choixApres: 800,
  /** Les cloches, puis un souffle avant le verdict. */
  revelation: (n: number) => PREMIERE_CLOCHE_MS + ecartDesCloches(n) * (n - 1) + 1_100,
  bilan: 5_500,
  bilanEssai: 7_500,
} as const;

const MANCHE_MAX_MS = D.annonce + D.choix + Math.max(...[3, 4, 5, 6, 7, 8].map(D.revelation)) + D.bilan;
const DUREE_JEU_S = dureeJeuManches(MANCHES, MANCHE_MAX_MS);

interface Joueur extends JoueurPomme {
  plusGrosCoup: number;
}

export const toutPourMaPomme: ModuleMiniJeu = {
  declaration: {
    contrat: 1,
    absent: "valeur_par_defaut",
    id: ID_TOUT_POUR_MA_POMME,
    nom: { fr: "Tout pour ma pomme" },
    regleEnUnePhrase: { fr: REGLE },
    rappelEnUnePhrase: { fr: RAPPEL },
    joueursMin: 3,
    joueursMax: 10,
    manches: MANCHES,
    dureeJeuSecondes: DUREE_JEU_S,
    dureeMaxSecondes: DUREE_JEU_S + 30,
    retourAutorise: true,
    regleDepartage: { fr: DEPARTAGE },
    besoins: [],
    contenuRenouvelable: true,
    etiquettes: ["bluff", "humour"],
  },

  creer(ctx) {
    const pseudos = new Map(ctx.joueurs.map((x) => [x.id, x.pseudo]));
    const maintenant = (): number => ctx.horloge.maintenant();
    const melanger = <T,>(liste: readonly T[]): T[] => {
      const copie = [...liste];
      for (let i = copie.length - 1; i > 0; i--) {
        const k = ctx.alea.entier(0, i);
        [copie[i], copie[k]] = [copie[k] as T, copie[i] as T];
      }
      return copie;
    };

    /** Le cercle : tiré au sort une fois, il ne change plus. */
    const ids = melanger(ctx.joueurs.map((x) => x.id));
    const n = ids.length;
    const joueurs = new Map(ids.map((id): [IdJoueur, Joueur] => [id, { joueurId: id, pieces: 0, rafles: 0, plusGrosCoup: 0 }]));
    const j = (id: IdJoueur): Joueur => joueurs.get(id) as Joueur;
    const conter = creerConteur(melanger);
    const essai = ctx.entrainement;

    let etape: "intro" | "jeu" | "fini" = "intro";
    let mode: Mode = "annonce";
    let manche: ManchePomme = { numero: 0, titre: "", derniere: false };
    let coup = 0;
    let finA = 0;
    let dureeMs = 0;
    let modeDepuis = 0;
    let phrase = "";
    let coffre = 0;
    /** Pièces restées dans le coffre d’avant, déjà comptées dans celui-ci. */
    let report = 0;
    let choix = new Map<IdJoueur, ChoixPomme>();
    /** Tout le monde a choisi : plus personne ne change d’avis. */
    let ferme = false;
    /** L’ordre des cloches, tiré avant les choix : il ne peut rien en dire. */
    let ordre: IdJoueur[] = ids;
    let verdict: VerdictPomme | null = null;

    let minuteur: MinuteurMiniJeu | null = null;
    let classement: IdJoueur[] = ids;
    let issue: IssueMiniJeu = { gagnant: false, departage: PERSONNE };

    // ─── Vues ─────────────────────────────────────────────────────────────────────────────────────────────────────
    const ligne = ({ joueurId, pieces, rafles }: Joueur): JoueurPomme => ({ joueurId, pieces, rafles });
    /** Ceux dont on attend encore, ou dont on a déjà, le choix. */
    const attendus = (): number => new Set([...ctx.presents(), ...choix.keys()]).size;
    const commun = () => ({
      etape: "jeu" as const,
      mode,
      manche,
      entrainement: essai,
      coup,
      joueurs: ids.map((id) => ligne(j(id))),
      coffre,
      report,
      mise: POMME_MISE,
      ontChoisi: mode === "choix" ? [...choix.keys()] : [],
      attendus: attendus(),
      verdict,
      finA,
      dureeMs,
    });
    const afficherTele = (): void => ctx.tele.afficher({ ...commun(), phrase } satisfies VueTelePomme);
    const afficherTelephone = (id: IdJoueur): void => {
      const gain = mode === "bilan" ? (verdict?.mains.find((x) => x.joueurId === id)?.gain ?? 0) : 0;
      ctx.telephone(id).afficher({ ...commun(), moi: ligne(j(id)), monChoix: choix.get(id) ?? null, gain, part: Math.floor(coffre / n) } satisfies VueTelephonePomme);
    };
    const afficherTout = (): void => {
      afficherTele();
      for (const id of ids) afficherTelephone(id);
    };

    // ─── Temps ────────────────────────────────────────────────────────────────────────────────────────────────────
    const programmer = (ms: number, suite: () => void): void => {
      minuteur?.annuler();
      minuteur = ctx.horloge.apres(ms, suite);
    };
    const passerA = (m: Mode, ms: number, suite: () => void): void => {
      mode = m;
      coup++;
      modeDepuis = maintenant();
      finA = Math.min(modeDepuis + ms, ctx.finJeuA() ?? Infinity);
      dureeMs = finA - modeDepuis;
      programmer(ms, suite);
      afficherTout();
    };

    // ─── Manche ───────────────────────────────────────────────────────────────────────────────────────────────────
    const commencerManche = (): void => {
      if (ctx.presents().size === 0) return finir();
      const numero = manche.numero + 1;
      const derniere = derniereManche(ctx, numero);
      manche = { numero, titre: essai ? "Essai" : derniere ? "Dernier coffre" : `Coffre ${numero}`, derniere };
      report = verdict?.reste ?? 0;
      // À l’entraînement, le premier coffre : le plus simple à partager.
      const montants = COFFRES[n] ?? [];
      coffre = (essai ? n * 2 : (montants[Math.min(numero, montants.length) - 1] ?? n)) + report;
      choix = new Map();
      ferme = false;
      ordre = melanger(ids);
      verdict = null;
      phrase = essai ? CONSIGNES_POMME.annonce : numero === 1 ? conter("premiere") : derniere ? conter("derniere") : (report > 0 && conter("report")) || conter("coffre");
      passerA("annonce", essai ? D.annonceEssai : D.annonce, ouvrirChoix);
    };

    const ouvrirChoix = (): void => {
      if (ctx.presents().size === 0) return finir();
      phrase = essai ? CONSIGNES_POMME.choix : conter("choix");
      passerA("choix", D.choix, reveler);
    };
    /** Tout le monde a choisi : le choix se ferme, et la révélation arrive. `dureeMs` suit, la jauge à l’écran reste juste. */
    const verifierChoix = (): void => {
      if (mode !== "choix" || ferme || ![...ctx.presents()].every((id) => choix.has(id))) return;
      ferme = true;
      if (maintenant() + D.choixApres >= finA) return;
      finA = maintenant() + D.choixApres;
      dureeMs = finA - modeDepuis;
      programmer(D.choixApres, reveler);
      afficherTout();
    };

    // ─── Verdict ──────────────────────────────────────────────────────────────────────────────────────────────────
    const juger = (): VerdictPomme => {
      const choixDe = (id: IdJoueur): ChoixPomme => choix.get(id) ?? "partage";
      const voleurs = ordre.filter((id) => choixDe(id) === "rafle");
      const partageurs = ordre.filter((id) => choixDe(id) === "partage");
      const issueDuCoffre = voleurs.length === 0 ? "partage" : voleurs.length === 1 ? "rafle" : partageurs.length > 0 ? "voleurs" : "personne";
      const part = issueDuCoffre === "partage" || issueDuCoffre === "voleurs" ? Math.floor(coffre / partageurs.length) : 0;
      const gainDe = (id: IdJoueur): number => {
        if (choixDe(id) === "rafle") return issueDuCoffre === "rafle" ? coffre : 0 - Math.min(POMME_MISE, j(id).pieces);
        // Rien touché : la place est vide, sa part reste dans le coffre.
        return choix.has(id) ? part : 0;
      };
      const mains = [...partageurs, ...voleurs].map((id, i): MainPomme => ({
        joueurId: id,
        choix: choixDe(id),
        aChoisi: choix.has(id),
        leveeMs: PREMIERE_CLOCHE_MS + ecartDesCloches(n) * i,
        gain: gainDe(id),
      }));
      const reste = part === 0 ? 0 : coffre - mains.reduce((somme, x) => somme + Math.max(0, x.gain), 0);
      const compte = { issue: issueDuCoffre, coffre, mise: POMME_MISE, part, reste, voleur: pseudos.get(voleurs[0] ?? "") ?? "", derniere: manche.derniere } as const;
      if (choix.size === 0) return { issue: issueDuCoffre, titre: "Personne n’a choisi\u00a0!", detail: `Le coffre garde ses ${pieces(coffre)}.`, mains, reste };
      return { issue: issueDuCoffre, titre: titreDuVerdict(compte), detail: detailDuVerdict(compte), mains, reste };
    };

    const reveler = (): void => {
      verdict = juger();
      // Les pions gardent leurs comptes d’avant jusqu’au bilan : la révélation les raconte.
      phrase = essai ? CONSIGNES_POMME.revelation : conter("revelation");
      passerA("revelation", D.revelation(n), dresserLeBilan);
    };

    const encaisser = (): void => {
      for (const main of verdict?.mains ?? []) {
        const joueur = j(main.joueurId);
        joueur.pieces += main.gain;
        joueur.plusGrosCoup = Math.max(joueur.plusGrosCoup, main.gain);
        if (main.choix === "rafle") joueur.rafles++;
      }
    };

    const dresserLeBilan = (): void => {
      encaisser();
      phrase = verdict?.detail ?? "";
      passerA("bilan", essai ? D.bilanEssai : D.bilan, manche.derniere ? finir : commencerManche);
    };

    const finir = (): void => {
      if (etape === "fini") return;
      etape = "fini";
      minuteur?.annuler();
      ctx.signaler.jeuTermine();
    };

    // ─── Messages ─────────────────────────────────────────────────────────────────────────────────────────────────
    const choisir = (id: IdJoueur, valeur: ChoixPomme): string | undefined => {
      if (mode === "annonce") return "Attends, le coffre arrive.";
      if (mode !== "choix") return TROP_TARD;
      const avant = choix.get(id);
      if (avant === valeur) return undefined;
      if (ferme && avant !== undefined) return "Trop tard, tout le monde a choisi.";
      choix.set(id, valeur);
      // Changer d’avis ne se voit que sur son propre téléphone.
      if (avant !== undefined) afficherTelephone(id);
      else afficherTout();
      verifierChoix();
      return undefined;
    };

    return {
      demarrerIntro() {
        const vue = { etape: "intro" as const, regle: ctx.dejaJoue ? RAPPEL : REGLE };
        ctx.tele.afficher(vue satisfies VueTelePomme);
        for (const id of ids) ctx.telephone(id).afficher(vue satisfies VueTelephonePomme);
      },

      demarrerJeu() {
        etape = "jeu";
        commencerManche();
      },

      recevoir(id, message) {
        if (etape !== "jeu") return TROP_TARD;
        if (!joueurs.has(id)) return undefined;
        const recu = message as Partial<Record<"manche" | "choix", unknown>> | null;
        if (typeof recu !== "object" || recu === null || typeof recu.manche !== "number") return "Message invalide.";
        if (recu.choix !== "partage" && recu.choix !== "rafle") return "Message invalide.";
        return recu.manche === manche.numero ? choisir(id, recu.choix) : TROP_TARD;
      },

      joueurDeconnecte() {
        if (etape !== "jeu") return;
        if (ctx.presents().size === 0) return finir();
        if (mode === "choix") afficherTout();
        verifierChoix();
      },

      joueurReconnecte(id) {
        if (etape !== "jeu" || !joueurs.has(id)) return;
        if (mode === "choix") afficherTout();
        else {
          afficherTelephone(id);
          afficherTele();
        }
      },

      terminer(): ResultatMiniJeu {
        // Coupé pendant la révélation (outil de secours) : les gains que la table vient de voir comptent.
        if (etape === "jeu" && mode === "revelation") encaisser();
        etape = "fini";
        minuteur?.annuler();
        const tous = ids.map(j);
        const scores = new Map(tous.map((x) => [x.joueurId, x.pieces]));
        classement = ctx.classer(scores, (a, b) => j(b).plusGrosCoup - j(a).plusGrosCoup || j(b).rafles - j(a).rafles);
        issue = issueDuClassement(scores, n, { regle: DEPARTAGE, personne: PERSONNE });
        const gourmand = [...tous].sort((a, b) => b.rafles - a.rafles)[0];
        return {
          classement,
          stats: Object.fromEntries(tous.map((x) => [x.joueurId, { pieces: x.pieces, rafles: x.rafles, plusGrosCoup: x.plusGrosCoup }])),
          faitsMarquants: gourmand && gourmand.rafles > 1 ? [`${pseudos.get(gourmand.joueurId)} a mis la main au coffre ${gourmand.rafles} fois.`] : [],
        };
      },

      demarrerResultats() {
        const lignes = classement.map(j).map((x) => ({ ...x }));
        ctx.tele.afficher({ etape: "resultats", classement: lignes, issue } satisfies VueTelePomme);
        lignes.forEach(({ joueurId, ...reste }, i) => {
          ctx.telephone(joueurId).afficher({ etape: "resultats", rang: i + 1, ...reste, issue } satisfies VueTelephonePomme);
        });
      },

      detruire() {
        etape = "fini";
        minuteur?.annuler();
      },
    };
  },

  messages: S.objet({ manche: S.entier(1, 99), choix: S.enum("partage", "rafle") }),

  bot: botPomme satisfies BotMiniJeu<VueTelephonePomme, MessagePomme>,
};

// Mini-jeu « Passager clandestin » (docs/superpowers/specs/2026-12-19-passager-clandestin-design.md, §6 à §9).
// Tout l’équipage a le même mot, sauf le passager : indices, vote, révélation, trois manches au plus.
// Contrat : ./contrat.ts. Un mini-jeu JOUE ; le moteur décide de ce que ça rapporte.
import {
  ID_PASSAGER_CLANDESTIN,
  type Elimine,
  type IdJoueur,
  type RolePassager,
  type VueTelePassagerClandestin,
  type VueTelephonePassagerClandestin,
} from "@blink/shared";
import contenu from "../../../../contenu/mot-de-travers.json";
import { Alea } from "../moteur/alea.js";
import type { ContexteMiniJeu, InstanceMiniJeu, ModuleMiniJeu, ResultatMiniJeu } from "./contrat.js";
import { classer, depouiller, normaliser, validerIndice, validerProposition } from "./passager-clandestin-regles.js";

const MOTS = contenu.elements.flatMap((e) => [e.motA, e.motB]);
const MANCHES = 3;
// `revote` : second vote, entre les ex æquo seulement, après une égalité.
const DUREES_S = { indices: 20, vote: 20, revote: 60, revelation: 3, derniereChance: 15 } as const;
const REGLE = "Tout l’équipage a le même mot, sauf le passager clandestin\u00a0: donnez un indice, votez, démasquez-le en trois manches.";
const RAPPEL = "Même règle\u00a0: démasquez le passager clandestin en trois manches.";
const ELIMINE = "Tu es éliminé\u00a0: regarde la suite.";
const INDICES_BOT = ["grand", "rond", "joli", "petit", "doux", "chaud", "froid", "utile", "vieux", "rapide"];

type Etape = keyof typeof DUREES_S | "attente" | "fin";

export const passagerClandestin: ModuleMiniJeu = {
  declaration: {
    id: ID_PASSAGER_CLANDESTIN,
    nom: { fr: "Passager clandestin" },
    regleEnUnePhrase: { fr: REGLE },
    rappelEnUnePhrase: { fr: RAPPEL },
    joueursMin: 3,
    joueursMax: 8,
    // Sans égalité : 3 × (20 + 20 + 3) + 15 = 144 s. Chaque égalité ajoute un second vote de 60 s au plus
    // (il finit dès que tout le monde a voté). 210 s est le plafond du moteur (240 s − intro − résultats) :
    // au-delà, le moteur coupe et le passager encore en jeu gagne.
    dureeJeuSecondes: 210,
    dureeMaxSecondes: 240,
    retourAutorise: true,
    regleDepartage: {
      fr: "Si le passager gagne, l’équipage est rangé du dernier éliminé au premier, puis par voix reçues. Si l’équipage gagne, par votes justes.",
    },
    besoins: [],
    contenuRenouvelable: true,
    sourceContenu: "contenu/mot-de-travers.json",
    etiquettes: ["bluff", "mots"],
  },

  creer(ctx: ContexteMiniJeu): InstanceMiniJeu {
    // Hasard dérivé de la graine du moteur, jamais Math.random().
    const alea = new Alea(ctx.graine);
    const ids = ctx.joueurs.map((j) => j.id);
    const mot = alea.choisir(MOTS);
    const passager = alea.choisir(ids);
    const roleDe = (id: IdJoueur): RolePassager => (id === passager ? "passager" : "equipage");
    const motDe = (id: IdJoueur) => (id === passager ? null : mot);

    let etape: Etape = "attente";
    let manche = 0;
    // `horloge.apres` ne s’annule pas : chaque minuteur vérifie qu’il appartient toujours à l’étape en cours.
    let numeroEtape = 0;
    let finA = 0;
    const enJeu = new Set(ids);
    const connectes = new Set(ctx.joueurs.filter((j) => j.connecte).map((j) => j.id));
    const indicesParManche: Map<IdJoueur, string>[] = [];
    let votes = new Map<IdJoueur, IdJoueur>();
    /** Ex æquo du premier vote de la manche, pendant le second vote ; null sinon. */
    let egalite: IdJoueur[] | null = null;
    let voix = new Map<IdJoueur, number>();
    let elimineCetteManche: Elimine | null = null;
    const elimines: Elimine[] = [];
    const elimineManche = new Map<IdJoueur, number>();
    const votesJustes = new Map<IdJoueur, number>();
    const votesRecus = new Map<IdJoueur, number>();
    let proposition: string | null = null;
    let gagnant: RolePassager | null = null;
    let resultat: ResultatMiniJeu | null = null;

    const ajouter = (m: Map<IdJoueur, number>, id: IdJoueur, n: number) => m.set(id, (m.get(id) ?? 0) + n);
    const indicesManche = () => indicesParManche[manche - 1]!;
    const trouve = () => proposition !== null && normaliser(proposition) === normaliser(mot);
    const attendus = () => [...enJeu].filter((id) => connectes.has(id));

    /** Indices de chaque joueur, des manches `nbManches` premières, jusqu’à son élimination comprise. */
    const historique = (nbManches: number) =>
      ids.map((joueurId) => ({
        joueurId,
        indices: indicesParManche.slice(0, Math.min(nbManches, elimineManche.get(joueurId) ?? MANCHES)).map((m) => m.get(joueurId) ?? null),
      }));

    const vueTele = (): VueTelePassagerClandestin | null => {
      const base = { manche, finA, enJeu: ids.filter((id) => enJeu.has(id)), elimines };
      switch (etape) {
        case "indices":
          return { etape, ...base, ontEnvoye: ids.filter((id) => indicesManche().has(id)), historique: historique(manche - 1) };
        case "vote":
        case "revote":
          return { etape: "vote", ...base, egalite, aVote: ids.filter((id) => votes.has(id)), historique: historique(manche) };
        case "revelation":
          return { etape, manche, finA, voix: [...voix].map(([joueurId, n]) => ({ joueurId, voix: n })), elimine: elimineCetteManche };
        case "derniereChance":
          return { etape, finA, passager };
        default:
          return null;
      }
    };

    const vueTelephone = (id: IdJoueur): VueTelephonePassagerClandestin | null => {
      const base = { role: roleDe(id), mot: motDe(id) };
      switch (etape) {
        case "indices":
          return { etape, manche, finA, ...base, enJeu: enJeu.has(id), monIndice: indicesManche().get(id) ?? null };
        case "vote":
        case "revote":
          return {
            etape: "vote",
            manche,
            finA,
            ...base,
            enJeu: enJeu.has(id),
            egalite: egalite !== null,
            candidats: (egalite ?? ids).filter((c) => c !== id && enJeu.has(c)),
            monVote: votes.get(id) ?? null,
          };
        case "revelation":
          return { etape, manche, ...base, elimine: elimineCetteManche };
        case "derniereChance":
          return { etape, finA, ...base, moi: id === passager, maProposition: id === passager ? proposition : null };
        default:
          return null;
      }
    };

    // Les vues téléphone des autres ne changent pas sur l’action d’un joueur : les bots ne sont pas relancés pour rien.
    const afficher = (): void => {
      const t = vueTele();
      if (t) ctx.tele.afficher(t);
      for (const id of ids) {
        const v = vueTelephone(id);
        if (v) ctx.telephone(id).afficher(v);
      }
    };

    const finir = (g: RolePassager): void => {
      gagnant = g;
      etape = "fin";
      numeroEtape++;
      ctx.signaler.jeuTermine();
    };

    /** Vrai quand tous les joueurs connectés qui doivent agir l’ont fait. */
    const toutFait = (): boolean => {
      if (etape === "indices") return attendus().every((id) => indicesManche().has(id));
      if (etape === "vote" || etape === "revote") return attendus().every((id) => votes.has(id));
      if (etape === "derniereChance") return proposition !== null || !connectes.has(passager);
      return false;
    };

    const ouvrir = (e: keyof typeof DUREES_S): void => {
      etape = e;
      const n = ++numeroEtape;
      finA = ctx.horloge.maintenant() + DUREES_S[e] * 1000;
      ctx.horloge.apres(DUREES_S[e] * 1000, () => {
        if (n === numeroEtape) suivante();
      });
      afficher();
      if (toutFait()) suivante();
    };

    const nouvelleManche = (): void => {
      manche++;
      indicesParManche.push(new Map());
      votes = new Map();
      egalite = null;
      ouvrir("indices");
    };

    /** Ex æquo en tête du vote, s’il y a eu au moins une voix ; null s’il y a un seul joueur en tête ou aucun vote. */
    const exAequo = (): IdJoueur[] | null => {
      const d = depouiller(votes);
      if (d.elimine !== null || d.voix.size === 0) return null;
      const max = Math.max(...d.voix.values());
      return ids.filter((id) => d.voix.get(id) === max);
    };

    const depouillerManche = (): void => {
      const d = depouiller(votes);
      voix = d.voix;
      for (const [id, n] of voix) ajouter(votesRecus, id, n);
      for (const [votant, cible] of votes) if (cible === passager) ajouter(votesJustes, votant, 1);
      elimineCetteManche = d.elimine === null ? null : { joueurId: d.elimine, role: roleDe(d.elimine), manche };
      if (elimineCetteManche) {
        enJeu.delete(elimineCetteManche.joueurId);
        elimineManche.set(elimineCetteManche.joueurId, manche);
        elimines.push(elimineCetteManche);
      }
    };

    const suivante = (): void => {
      switch (etape) {
        case "indices":
          return ouvrir("vote");
        case "vote": {
          // Égalité : second vote entre les ex æquo. Les voix du premier vote comptent dans les statistiques.
          const aDepartager = exAequo();
          if (aDepartager) {
            depouillerManche();
            egalite = aDepartager;
            votes = new Map();
            return ouvrir("revote");
          }
          depouillerManche();
          return ouvrir("revelation");
        }
        case "revote":
          // Nouvelle égalité : personne ne descend.
          depouillerManche();
          return ouvrir("revelation");
        case "revelation":
          if (!enJeu.has(passager)) return ouvrir("derniereChance");
          if (enJeu.size <= 2 || manche >= MANCHES) return finir("passager");
          return nouvelleManche();
        case "derniereChance":
          return finir(trouve() ? "passager" : "equipage");
      }
    };

    const recevoir = (joueur: IdJoueur, message: unknown): string | undefined => {
      if (!ids.includes(joueur)) return undefined;
      const m = (typeof message === "object" && message !== null ? message : {}) as Record<string, unknown>;
      if (etape === "indices" || etape === "vote" || etape === "revote") {
        if (!enJeu.has(joueur)) return ELIMINE;
        if (etape === "indices") {
          if (m.type !== "indice") return "Donne ton indice.";
          if (indicesManche().has(joueur)) return "Tu as déjà donné ton indice.";
          const v = validerIndice(m.mot, motDe(joueur));
          if ("erreur" in v) return v.erreur;
          indicesManche().set(joueur, v.mot);
        } else {
          if (m.type !== "vote") return "Vote pour un joueur.";
          if (typeof m.cible !== "string" || m.cible === joueur || !enJeu.has(m.cible)) return "Vote pour un autre joueur encore en jeu.";
          if (egalite && !egalite.includes(m.cible)) return "Vote pour l’un des joueurs à égalité.";
          votes.set(joueur, m.cible);
        }
      } else if (etape === "derniereChance") {
        if (joueur !== passager || m.type !== "deviner") return "Seul le passager clandestin peut deviner le mot.";
        if (proposition !== null) return "Tu as déjà fait ta proposition.";
        const v = validerProposition(m.mot);
        if ("erreur" in v) return v.erreur;
        proposition = v.mot;
      } else {
        return "Attends l’étape suivante.";
      }
      afficher();
      if (toutFait()) suivante();
      return undefined;
    };

    const terminer = (): ResultatMiniJeu => {
      if (resultat) return resultat;
      // Coupé avant la fin : le passager encore en jeu survit ; éliminé sans avoir trouvé, l’équipage gagne.
      const coupe = gagnant === null;
      gagnant ??= enJeu.has(passager) || trouve() ? "passager" : "equipage";
      etape = "fin";
      numeroEtape++;
      const classement = classer({ ids, passager, gagnant, elimineManche, votesJustes, votesRecus });
      const pseudo = ctx.joueurs.find((j) => j.id === passager)?.pseudo ?? passager;
      const issue =
        gagnant === "equipage"
          ? "L’équipage l’a démasqué."
          : trouve()
            ? "Démasqué, il a retrouvé le mot."
            : coupe
              ? "Le temps s’est écoulé avant qu’il soit démasqué."
              : "Il a survécu jusqu’au bout.";
      resultat = {
        classement,
        stats: Object.fromEntries(
          ids.map((id) => [id, { role: roleDe(id), votesJustes: votesJustes.get(id) ?? 0, votesRecus: votesRecus.get(id) ?? 0, elimineManche: elimineManche.get(id) ?? 0 }]),
        ),
        // Tout ou rien : la cagnotte va au passager s’il gagne, sinon à tout l’équipage à parts égales.
        partage: gagnant === "passager" ? [passager] : ids.filter((id) => id !== passager),
        faitsMarquants: [`Le mot était «\u00a0${mot}\u00a0».`, `${pseudo} était le passager clandestin.`, issue],
      };
      return resultat;
    };

    return {
      demarrerIntro() {
        const regle = ctx.dejaJoue ? RAPPEL : REGLE;
        const vue: VueTelePassagerClandestin = { etape: "intro", regle, rappel: ctx.dejaJoue };
        ctx.tele.afficher(vue);
        for (const id of ids) {
          const v: VueTelephonePassagerClandestin = { etape: "intro", regle, role: roleDe(id), mot: motDe(id) };
          ctx.telephone(id).afficher(v);
        }
      },

      demarrerJeu() {
        nouvelleManche();
      },

      recevoir,

      joueurDeconnecte(joueur) {
        connectes.delete(joueur);
        if (toutFait()) suivante();
      },

      joueurReconnecte(joueur) {
        connectes.add(joueur);
        const v = vueTelephone(joueur);
        if (v) ctx.telephone(joueur).afficher(v);
      },

      terminer,

      demarrerResultats() {
        const r = terminer();
        const vue: VueTelePassagerClandestin = {
          etape: "resultats",
          mot,
          passager,
          gagnant: gagnant!,
          proposition,
          classement: r.classement,
          faitsMarquants: r.faitsMarquants ?? [],
        };
        ctx.tele.afficher(vue);
        r.classement.forEach((id, i) => {
          const v: VueTelephonePassagerClandestin = { etape: "resultats", rang: i + 1, gagnant: gagnant!, role: roleDe(id), mot };
          ctx.telephone(id).afficher(v);
        });
      },

      detruire() {
        etape = "fin";
        numeroEtape++;
      },
    };
  },

  // Un bot ne fait que ce qu’un vrai joueur peut faire dans sa vue ; le serveur le valide comme un humain.
  messageBot: (alea, _joueur, vue) => {
    const v = vue as VueTelephonePassagerClandestin | undefined;
    const choisir = <T>(liste: readonly T[]) => liste[Math.floor(alea() * liste.length)]!;
    if (v?.etape === "indices" && v.enJeu && v.monIndice === null) return { type: "indice", mot: choisir(INDICES_BOT) };
    if (v?.etape === "vote" && v.enJeu && v.monVote === null && v.candidats.length > 0) return { type: "vote", cible: choisir(v.candidats) };
    if (v?.etape === "derniereChance" && v.moi && v.maProposition === null) return { type: "deviner", mot: choisir(MOTS) };
    return undefined;
  },
};

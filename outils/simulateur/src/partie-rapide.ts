// Une partie entière en quelques secondes : le vrai moteur dans ce processus, une horloge simulée, et les mêmes faux
// téléphones que par le réseau. Sert aux essais (apps/server/tests/parties-completes.test.ts) et à l’équilibre (equilibre.ts).
import type { ChoixPlateau, DureeMinutes, IdJoueur, MessagesClient } from "@blink/shared";
import { parserAction } from "../../../apps/server/src/moteur/actions.js";
import { Alea } from "../../../apps/server/src/moteur/alea.js";
import { ErreurJeu } from "../../../apps/server/src/moteur/erreurs.js";
import { HorlogeSimulee } from "../../../apps/server/src/moteur/horloge.js";
import { vueMiniJeuCourante } from "../../../apps/server/src/moteur/mini-jeu-moteur.js";
import { Partie } from "../../../apps/server/src/moteur/partie.js";
import type { Reglages } from "../../../apps/server/src/moteur/reglages.js";
import { Controle, type Resume } from "./controle.js";
import { FausseTele, type ModeTele } from "./tele.js";
import { CARACTERE, FauxTelephone, type Caractere, type Liaison } from "./telephone.js";

export interface OptionsPartieRapide {
  graine: number;
  /** Joueurs à table, bots compris. */
  joueurs: number;
  /** Parmi eux, les bots du serveur. */
  bots?: number;
  /** Durée choisie dans le lobby (`DUREES_MINUTES`). */
  dureeMinutes?: DureeMinutes;
  /** Plateau choisi par le Capitaine. Absent : les 78 cases, celui de `new Partie` sans option. */
  plateau?: ChoixPlateau;
  tele?: ModeTele;
  caractere?: Partial<Caractere>;
  /** Téléphones coupés puis revenus, dans la partie. */
  coupures?: number;
  /** Joueurs qui s’endorment 40 s sur une décision. */
  endormis?: number;
  reglages?: Reglages;
  /** Plafond du nombre de tours (parties courtes). */
  tours?: number;
}

const PSEUDOS = ["Léa", "Max", "Inès", "Tom", "Zoé", "Hugo", "Lina", "Noé", "Sam", "Eva"];
const PAS_MS = 5000;
/** Garde-fou : aucune partie ne dure huit heures. */
const FIN_FORCEE_MS = 8 * 3600_000;
const SOMMEIL_MS = 40_000;

export function jouerPartieRapide(o: OptionsPartieRapide): Resume {
  const horloge = new HorlogeSimulee();
  const h = new Alea(o.graine ^ 0x5bd1e995);
  const controle = new Controle({ teleRapide: o.tele === "rapide" });
  const telephones = new Map<IdJoueur, FauxTelephone>();
  let tele: FausseTele | null = null;

  const partie = new Partie({
    code: "ABCD",
    horloge,
    graine: o.graine,
    ...(o.reglages ? { reglages: o.reglages } : {}),
    ecouteur: {
      etat: (e) => {
        controle.recevoirEtat(e, horloge.maintenant());
        tele?.recevoirEtat(e);
        for (const [id, t] of telephones) if (partie.trouver(id)?.connecte) t.recevoirEtat(e);
      },
      prive: (id, e) => {
        if (!partie.trouver(id)?.connecte) return;
        controle.recevoirPrive(e, horloge.maintenant());
        telephones.get(id)?.recevoirPrive(e);
      },
      evenements: (l) => {
        controle.recevoirEvenements(l, horloge.maintenant());
        tele?.recevoirEvenements(l);
      },
      vueMiniJeu: (cible, miniJeuId, vue) => {
        controle.activiteMiniJeu(horloge.maintenant());
        if ("joueurId" in cible && partie.trouver(cible.joueurId)?.connecte) telephones.get(cible.joueurId)?.recevoirVue({ miniJeuId, vue });
      },
      erreur: (id, e) => controle.recevoirErreur(id, e, telephones.get(id)?.dernierEnvoi ?? null, horloge.maintenant()),
    },
  });

  /** Ce que la salle réseau fait de chaque message (salle/PartieRoom.ts). */
  const recevoir = (id: IdJoueur | null, type: keyof MessagesClient, message: unknown): void => {
    const m = message as Record<string, never>;
    try {
      if (type === "tele:fini") partie.teleFini(m["ids"] as never as string[]);
      else if (type === "tele:presentation") partie.telePresentation(m["id"] as never as string, m["etat"] as never as "finie");
      else if (type === "tele:plateau") partie.telePlateau(m["present"] as never as boolean);
      else if (id === null) throw new Error(`message « ${type} » envoyé par la télé`);
      else if (type === "action") partie.agir(id, parserAction(message));
      else if (type === "miniJeu") partie.envoyerMiniJeu(id, m["message"]);
      else if (type === "passer") partie.passer(id, m["cle"] as never as string);
      else if (type === "capitaine:passer") partie.passerAttente(id);
      else if (type === "profil") partie.definirProfil(id, message as { pseudo: unknown; astre: unknown; couleur: unknown });
      else throw new Error(`message « ${type} » non simulé`);
    } catch (e) {
      if (e instanceof ErreurJeu) controle.recevoirErreur(id ?? "télé", { code: e.code, message: e.message }, { type, message }, horloge.maintenant());
      else controle.anomalie("exception", `${type} : ${e instanceof Error ? (e.stack ?? e.message).split("\n").slice(0, 4).join(" | ") : String(e)}`);
    }
  };
  const liaison = (id: () => IdJoueur | null): Liaison => ({
    envoyer: (type, message) => recevoir(id(), type, message),
    maintenant: () => horloge.maintenant(),
    apres: (ms, rappel) => horloge.apres(ms, rappel),
    reponseMiniJeu: () => partie.miniJeuEnCours?.instance.bonneReponse?.(),
  });

  // Le serveur rattrape ses propres erreurs et les écrit dans la console : ici, chacune est une anomalie.
  const consoleErreur = console.error;
  console.error = (...args: unknown[]) => controle.anomalie("erreur_serveur", args.map((a) => (a instanceof Error ? (a.stack ?? a.message).split("\n").slice(0, 4).join(" | ") : String(a))).join(" "));
  try {
    const nbBots = Math.min(o.bots ?? 0, o.joueurs - 1);
    let capitaine: IdJoueur | null = null;
    for (let i = 0; i < o.joueurs - nbBots; i++) {
      const id = partie.rejoindre(`appareil-${i + 1}`).joueurId;
      if (!id) throw new Error("entrée refusée");
      capitaine ??= id;
      const j = partie.joueur(id);
      partie.definirProfil(id, { pseudo: PSEUDOS[i], astre: j.astre, couleur: j.couleur });
      const tel = new FauxTelephone(liaison(() => id), new Alea(h.entier(0, 2 ** 31 - 1)), { ...CARACTERE, ...o.caractere }, controle);
      telephones.set(id, tel);
      const prive = partie.etatPrive(id);
      tel.recevoirEtat(partie.etatPublic());
      if (prive) tel.recevoirPrive(prive);
    }
    if (!capitaine) throw new Error("il faut au moins un téléphone");
    for (let i = 0; i < nbBots; i++) partie.ajouterBot(capitaine);
    const mode = o.tele ?? "sans-plateau";
    if (mode !== "absente") {
      partie.teleArrivee();
      tele = new FausseTele(liaison(() => null), mode);
      tele.arriver();
    }
    if (o.dureeMinutes !== undefined) partie.definirDuree(capitaine, o.dureeMinutes);
    if (o.plateau !== undefined) partie.definirPlateau(capitaine, o.plateau);
    partie.lancer(capitaine);
    if (o.tours !== undefined) partie.s.toursTotal = Math.min(partie.s.toursTotal, o.tours);
    controle.recevoirEtat(partie.etatPublic(), horloge.maintenant());

    const debut = horloge.maintenant();
    const instants = (n: number): number[] => Array.from({ length: n }, () => debut + h.entier(60_000, (o.dureeMinutes ?? 60) * 60_000)).sort((a, b) => a - b);
    const ids = [...telephones.keys()];
    for (const quand of instants(o.endormis ?? 0)) horloge.apres(quand - debut, () => telephones.get(h.choisir(ids))?.sEndormir(SOMMEIL_MS));
    for (const quand of instants(o.coupures ?? 0)) {
      horloge.apres(quand - debut, () => {
        const id = h.choisir(ids);
        const tel = telephones.get(id);
        // Un humain au moins reste en ligne : sans personne, la partie attend, ce n’est pas ce qu’on essaie ici.
        if (!tel || !partie.joueur(id).connecte || ids.filter((x) => partie.joueur(x).connecte).length < 2 || partie.s.phase === "podium") return;
        tel.couper();
        partie.deconnecter(id);
        horloge.apres(h.entier(3000, 60_000), () => {
          tel.rebrancher();
          partie.rejoindre(`appareil-${ids.indexOf(id) + 1}`);
          const prive = partie.etatPrive(id);
          tel.recevoirEtat(partie.etatPublic());
          if (prive) {
            controle.recevoirPrive(prive, horloge.maintenant());
            tel.recevoirPrive(prive);
          }
          const vue = vueMiniJeuCourante(partie, { joueurId: id });
          if (vue) tel.recevoirVue(vue as { miniJeuId: string; vue: unknown });
        });
      });
    }

    while (partie.s.phase !== "podium") {
      const { prochaine } = horloge;
      if (prochaine === null) {
        controle.anomalie("fige", "plus aucun minuteur : la partie ne repartira pas");
        break;
      }
      if (horloge.maintenant() - debut > FIN_FORCEE_MS) {
        controle.anomalie("fige", "la partie dure plus de huit heures");
        break;
      }
      horloge.avancer(Math.min(PAS_MS, Math.max(0, prochaine - horloge.maintenant())));
      controle.battement(horloge.maintenant());
    }
    return controle.resume();
  } finally {
    partie.arreter();
    console.error = consoleErreur;
  }
}

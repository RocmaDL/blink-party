// Liaison avec le serveur du jeu : le port de secours, sur ce PC seulement. Le jeton change à chaque démarrage du serveur :
// il est relu à chaque demande, et n’est jamais recopié dans une réponse ou un journal.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const DELAI_MS = 8000;
/** Pour savoir quel serveur porte la partie : une réponse immédiate, ou on s’en passe. */
const DELAI_RECHERCHE_MS = 2500;
export const PORT_PAR_DEFAUT = 2568;

/** Refus ou panne, expliqué en une phrase faite pour être lue telle quelle. */
export class ErreurSecours extends Error {}

export interface OptionsJeu {
  /** Dossier où le serveur du jeu écrit son jeton. Un second serveur écrit le sien dans un sous-dossier nommé par son port
   * (« .secours/2668/jeton »). */
  dossier: string;
  port: number;
}

interface Acces {
  port: number;
  jeton: string;
}

export interface Joueur {
  id: string;
  pseudo: string;
  rang: number | null;
  pieces: number;
  blinks: number;
  prixProchainBlink: number;
  objets: string[];
  case: string | null;
  role: "humain" | "bot" | "confie";
  telephone: boolean | null;
  aLaMain: boolean;
  capitaine: boolean;
  retire: boolean;
}

export type Fiche = Pick<Joueur, "pieces" | "blinks" | "objets" | "case">;

export interface FichePlateau {
  citerne: number;
  pousses: string[];
}

export interface Diagnostic {
  situation: "en_cours" | "en_pause" | "bloquee" | "attend_un_retour" | "lobby" | "finie";
  attend: string;
  resteMs: number | null;
  alertes: string[];
}

export interface Sauvegarde {
  numero: number;
  heure: number;
  texte: string;
}

export interface Vue {
  code: string;
  moment: string;
  diagnostic: Diagnostic;
  pause: { depuis: number; message: string | null } | null;
  joueurs: Joueur[];
  blink: string;
  /** Citerne et Pousses ; absent d’un serveur d’avant la Clairière, null si la partie se joue sans. */
  plateau?: FichePlateau | null;
  miniJeu: { id: string; etape: string } | null;
  evenement: string | null;
  teles: number;
  interventions: { numero: number; heure: number; texte: string; annulee: boolean; annulable: boolean }[];
  derniereSauvegarde: Sauvegarde | null;
}

export interface Dossier {
  heure: number;
  code: string;
  moment: string;
  diagnostic: Diagnostic;
  journal: { a: number; texte: string }[];
  erreurs: { a: number; texte: string }[];
  sauvegarde: unknown;
  etat: unknown;
}

export interface Resultat {
  code: string;
  fait: boolean;
  effet: string;
  avant?: Fiche | FichePlateau | { case: string };
  apres?: Fiche | FichePlateau | { case: string };
  joueur?: string;
  sauvegarde?: Sauvegarde;
  ecarts?: { pseudo: string; avant: Fiche; apres: Fiche }[];
  correctionsPerdues?: string[];
  nouveauxTirages?: boolean;
  moment: string;
  diagnostic: Diagnostic;
  /** État juste avant la modification, pour la note de bug. */
  dossier?: Dossier;
}

export interface Reponses {
  parties: { code: string; moment: string; situation: Diagnostic["situation"]; joueurs: string[] }[];
  voir: Vue;
  journal: { code: string; moment: string; lignes: { a: number; texte: string }[]; erreurs: { a: number; texte: string }[] };
  sauvegardes: { code: string; moment: string; sauvegardes: Sauvegarde[] };
  dossier: Dossier;
}

export class Jeu {
  private readonly options: OptionsJeu;

  constructor(options: OptionsJeu) {
    this.options = options;
  }

  private acces(): Acces[] {
    const { dossier, port } = this.options;
    const lire = (chemin: string, p: number): Acces[] => {
      try {
        const jeton = readFileSync(join(chemin, "jeton"), "utf8").trim();
        return jeton ? [{ port: p, jeton }] : [];
      } catch {
        return [];
      }
    };
    let autres: string[] = [];
    try {
      autres = readdirSync(dossier).filter((nom) => /^\d{4,5}$/.test(nom)).sort();
    } catch {
      // dossier absent : le serveur n’a jamais été lancé avec l’outil
    }
    return [...lire(dossier, port), ...autres.flatMap((nom) => lire(join(dossier, nom), Number(nom)))];
  }

  lire<K extends keyof Reponses>(commande: K, demande: Record<string, unknown> = {}): Promise<Reponses[K]> {
    return this.envoyer({ commande, ...demande }) as Promise<Reponses[K]>;
  }

  modifier(commande: string, demande: Record<string, unknown>): Promise<Resultat> {
    return this.envoyer({ commande, ...demande }) as Promise<Resultat>;
  }

  private async envoyer(demande: Record<string, unknown>): Promise<unknown> {
    const acces = this.acces();
    const [premier] = acces;
    if (!premier) throw new ErreurSecours("Le serveur du jeu n’est pas lancé, ou il a été lancé sans l’outil de secours. Vérifie avec « docker ps », puis relance le jeu (npm run dev, ou npm run soiree) si besoin. Une partie enregistrée repart où elle en était.");
    if (acces.length === 1) return this.demander(premier, demande);

    // Plusieurs serveurs (le développement et la soirée, par exemple) : la demande va à celui qui porte la partie.
    const reponses = await Promise.all(acces.map(async (a) => ({ a, parties: (await this.demander(a, { commande: "parties" }, DELAI_RECHERCHE_MS).catch(() => null)) as Reponses["parties"] | null })));
    const vivants = reponses.flatMap(({ a, parties }) => (parties ? [{ a, parties }] : []));
    if (demande["commande"] === "parties") return vivants.flatMap((v) => v.parties);
    const code = typeof demande["partie"] === "string" ? demande["partie"].trim().toUpperCase() : "";
    const porteurs = vivants.filter((v) => (code ? v.parties.some((p) => p.code === code) : v.parties.length > 0));
    // Comme le serveur : ni lobby, ni partie finie, ni partie reprise que personne n’a rouverte.
    const enJeu = porteurs.filter((v) => v.parties.some((p) => ["en_cours", "en_pause", "bloquee"].includes(p.situation)));
    const choisi = porteurs.length > 1 && enJeu.length === 1 ? enJeu[0] : porteurs[0];
    if (!code && porteurs.length > 1 && enJeu.length !== 1) {
      throw new ErreurSecours(`Plusieurs parties sont ouvertes : ${porteurs.flatMap((v) => v.parties).map((p) => `${p.code} (${p.moment})`).join(" ; ")}. Précise le code de la partie.`);
    }
    return this.demander(choisi?.a ?? vivants[0]?.a ?? premier, demande);
  }

  private async demander({ port, jeton }: Acces, demande: Record<string, unknown>, delaiMs = DELAI_MS): Promise<unknown> {
    let reponse: Response;
    let corps: { resultat?: unknown; erreur?: string };
    try {
      reponse = await fetch(`http://127.0.0.1:${port}/secours`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${jeton}` },
        body: JSON.stringify(demande),
        signal: AbortSignal.timeout(delaiMs),
      });
      corps = (await reponse.json()) as typeof corps;
    } catch (e) {
      const lent = e instanceof Error && e.name === "TimeoutError";
      throw new ErreurSecours(
        lent
          ? "Le serveur du jeu ne répond pas depuis 8 secondes : il est sans doute figé. La demande a pu passer quand même : regarde l’état avant de la refaire. S’il reste muet, redémarre-le ; la partie repart du début du tour."
          : "Le serveur du jeu ne répond pas : il redémarre peut-être. Attends dix secondes et réessaie. Sinon, vérifie avec « docker ps » et relance le jeu ; une partie enregistrée repart où elle en était.",
      );
    }
    if (reponse.status === 401) throw new ErreurSecours("Le serveur du jeu a refusé l’accès : il vient sans doute de redémarrer. Réessaie dans dix secondes.");
    if (corps.erreur !== undefined || !reponse.ok) throw new ErreurSecours(corps.erreur ?? `Réponse inattendue du serveur du jeu (${reponse.status}).`);
    return corps.resultat;
  }
}

// Les outils donnés à Claude. Chacun traduit une demande simple en commande du port de secours, rend une réponse courte, et
// note le bug quand il a changé la partie.
import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { CarnetBugs, type Incident } from "./bugs.ts";
import { CONSIGNES } from "./consignes.ts";
import { ErreurSecours, type Dossier, type Jeu, type Resultat } from "./jeu.ts";
import { heure, resultatEnMots, situationEnMots, vueEnMots } from "./texte.ts";

export interface Dependances {
  jeu: Jeu;
  bugs: CarnetBugs;
  maintenant?: () => number;
}

const partie = z.string().max(20).optional().describe("Code de la partie, affiché à la télé. Inutile s’il n’y en a qu’une en cours.");
const montrer = z.boolean().optional().describe("Vrai : montre l’avant et l’après sans rien changer.");
const raison = z.string().min(3).max(300).describe("Ce qui s’est passé, en une phrase : c’est le texte du bug noté. Exemple : « Lou a perdu 10 pièces sur une case bleue ».");
const joueur = z.string().min(1).max(60).describe("Pseudo du joueur, ou son identifiant (j1, j2…).");

interface Reponse {
  [cle: string]: unknown;
  content: { type: "text"; text: string }[];
  isError?: boolean;
}

export function creerServeurMcp({ jeu, bugs, maintenant = Date.now }: Dependances): McpServer {
  const serveur = new McpServer({ name: "blink-secours", version: "0.1.0" }, { instructions: CONSIGNES });

  const repondre = async (fn: () => Promise<string>): Promise<Reponse> => {
    try {
      return { content: [{ type: "text", text: await fn() }] };
    } catch (e) {
      const texte = e instanceof ErreurSecours ? e.message : `Panne de l’outil de secours : ${e instanceof Error ? e.message : String(e)}`;
      return { content: [{ type: "text", text: `REFUSÉ. ${texte}` }], isError: true };
    }
  };

  const etatActuel = async (code: string): Promise<Dossier | null> => {
    try {
      return await jeu.lire("dossier", { partie: code });
    } catch {
      return null;
    }
  };

  /**
   * Fait la demande et rend le résultat en mots. `note` : toujours, ou seulement si un incident est déjà ouvert (une pause
   * ou un téléphone à plat ne sont pas des bugs).
   */
  const modifier = (commande: string, demande: Record<string, unknown>, options: { essai?: boolean | undefined; raison?: string | undefined; note: "toujours" | "si-ouvert"; objets?: boolean }): Promise<Reponse> =>
    repondre(async () => {
      const r = await jeu.modifier(commande, { ...demande, essai: options.essai === true });
      const texte = resultatEnMots(r, options.objets === true);
      if (!r.fait) return texte;
      return `${texte}${await noterGeste(r, options.raison ?? null, options.note)}`;
    });

  const noterGeste = async (r: Resultat, pourquoi: string | null, note: "toujours" | "si-ouvert"): Promise<string> => {
    try {
      const a = maintenant();
      if (note === "si-ouvert" && !bugs.incidentOuvert(r.code, a)) return "";
      // La liste des bugs garde les objets en clair : elle sert à corriger, après la partie.
      const geste = resultatEnMots(r, true).split("\n").filter((l) => !l.startsWith("Partie ")).join("\n").replace(/^FAIT\. /, "");
      const i = bugs.ajouterGeste(r.code, { a, texte: geste, raison: pourquoi }, r.dossier ?? null, await etatActuel(r.code));
      return `\nNoté : bug n° ${i.numero}, ${bugs.chemin(i)}`;
    } catch (e) {
      // La partie est réparée : l’échec de la note se dit, il ne fait pas passer le geste pour un échec.
      return `\nATTENTION, le bug n’a pas pu être noté (${e instanceof Error ? e.message : String(e)}). Note-le autrement.`;
    }
  };

  // ---------- Regarder ----------

  serveur.registerTool(
    "voir_partie",
    {
      title: "Voir la partie",
      description: "À appeler en premier. Montre où en est la partie, ce qu’elle attend (et si elle est bloquée), les joueurs avec leurs pièces, Blinks, case et téléphone, la place du Blink et les dernières interventions.",
      inputSchema: z.object({ partie, montrer_objets: z.boolean().optional().describe("Vrai : donne le nom des objets, qui sont secrets. À n’utiliser que si le dépannage l’exige.") }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ partie, montrer_objets }) =>
      repondre(async () => {
        try {
          return vueEnMots(await jeu.lire("voir", { partie }), montrer_objets === true);
        } catch (e) {
          if (!(e instanceof ErreurSecours) || partie !== undefined) throw e;
          const parties = await jeu.lire("parties").catch(() => []);
          if (parties.length < 2) throw e;
          return ["Plusieurs parties sont ouvertes. Laquelle ?", ...parties.map((p) => `  ${p.code} : ${p.moment}, avec ${p.joueurs.join(", ") || "personne"}`)].join("\n");
        }
      }),
  );

  serveur.registerTool(
    "voir_journal",
    {
      title: "Voir le journal",
      description: "Les derniers événements de la partie, avec l’heure : dés, pièces gagnées et perdues avec leur raison, actions et refus des téléphones, connexions, dépannages. Pour comprendre ce qui s’est vraiment passé avant de corriger.",
      inputSchema: z.object({
        partie,
        nombre: z.number().int().min(1).max(150).optional().describe("Nombre de lignes, 30 par défaut."),
        mot: z.string().max(60).optional().describe("Ne garder que les lignes qui contiennent ce mot : un pseudo, « pièces », « refusé »."),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ partie, nombre, mot }) =>
      repondre(async () => {
        const j = await jeu.lire("journal", { partie, nombre, mot });
        const lignes = j.lignes.map((l) => `${heure(l.a, true)}  ${l.texte}`);
        const erreurs = j.erreurs.map((e) => `${heure(e.a, true)}  ${e.texte.split("\n").slice(0, 3).join(" | ")}`);
        return [`Partie ${j.code}. ${j.moment}. Il est ${heure(maintenant(), true)}.`, ...(lignes.length > 0 ? lignes : ["Aucune ligne."]), ...(erreurs.length > 0 ? ["", "Dernières erreurs du serveur :", ...erreurs] : [])].join("\n");
      }),
  );

  serveur.registerTool(
    "lister_sauvegardes",
    {
      title: "Lister les sauvegardes",
      description: "Les moments auxquels on peut revenir, du plus ancien au plus récent : le début de chaque tour de joueur et de chaque phase. À appeler avant « revenir_a_une_sauvegarde ».",
      inputSchema: z.object({ partie, nombre: z.number().int().min(1).max(40).optional().describe("Nombre de sauvegardes, 15 par défaut.") }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ partie, nombre }) =>
      repondre(async () => {
        const s = await jeu.lire("sauvegardes", { partie });
        const lignes = s.sauvegardes.slice(-(nombre ?? 15)).map((x) => `n° ${x.numero}, ${heure(x.heure, true)} : ${x.texte}`);
        return [`Partie ${s.code}. En ce moment : ${s.moment}.`, ...(lignes.length > 0 ? lignes : ["Aucune sauvegarde : la partie n’a pas commencé."])].join("\n");
      }),
  );

  // ---------- Pause ----------

  serveur.registerTool(
    "mettre_en_pause",
    {
      title: "Mettre en pause",
      description: "Premier geste dès qu’un bug gêne la partie : arrête tout de suite la partie et ses chronos, au milieu d’un tour ou d’un mini-jeu. La télé et les téléphones affichent « Partie en pause ». Rappelé pendant une pause, change la phrase affichée.",
      inputSchema: z.object({ partie, message: z.string().max(120).optional().describe("Phrase affichée à tous, à la place de la phrase habituelle. Sans nom d’objet.") }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    ({ partie, message }) => modifier("pause", { partie, message }, { note: "si-ouvert" }),
  );

  serveur.registerTool(
    "reprendre",
    {
      title: "Reprendre la partie",
      description: "Fait repartir une partie en pause : les chronos reprennent avec le temps qui leur restait. À appeler dès que c’est réparé, la partie ne repart jamais seule.",
      inputSchema: z.object({ partie }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    ({ partie }) => modifier("reprendre", { partie }, { note: "si-ouvert" }),
  );

  // ---------- Corriger ----------

  serveur.registerTool(
    "corriger_joueur",
    {
      title: "Corriger un joueur",
      description: "Rend ou reprend des pièces, des Blinks ou des objets à un joueur, ou change sa case. Les nombres sont des ÉCARTS : pieces 10 rend dix pièces, pieces -10 en retire dix. Refusé si le résultat casse une règle (jamais de négatif, 4 Blinks au plus, inventaire plein). Annoncé à la télé, annulable.",
      inputSchema: z.object({
        joueur,
        pieces: z.number().int().min(-200).max(200).optional().describe("Écart de pièces."),
        blinks: z.number().int().min(-4).max(4).optional().describe("Écart de Blinks."),
        objets_ajoutes: z.array(z.string().max(60)).max(10).optional().describe("Noms des objets à donner : « Bouclier », « Ancre »…"),
        objets_retires: z.array(z.string().max(60)).max(10).optional().describe("Noms des objets à reprendre."),
        case: z.string().max(20).optional().describe("Case où poser son pion, comme « P12 ». Impossible pendant que le pion avance."),
        raison,
        partie,
        montrer_sans_faire: montrer,
      }),
      annotations: { destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    (a) =>
      modifier(
        "corriger",
        { partie: a.partie, joueur: a.joueur, pieces: a.pieces, blinks: a.blinks, objetsAjoutes: a.objets_ajoutes, objetsRetires: a.objets_retires, case: a.case },
        { essai: a.montrer_sans_faire, raison: a.raison, note: "toujours", objets: !!(a.objets_ajoutes?.length || a.objets_retires?.length) },
      ),
  );

  serveur.registerTool(
    "deplacer_blink",
    {
      title: "Déplacer le Blink",
      description: "Pose le Blink à vendre sur une autre case, s’il est mal placé ou introuvable. Refusé hors des cases prévues, sur un joueur, ou pendant qu’un pion avance ; le refus propose des cases.",
      inputSchema: z.object({ case: z.string().min(1).max(20).describe("Case où poser le Blink, comme « P19 »."), raison, partie, montrer_sans_faire: montrer }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (a) => modifier("blink", { partie: a.partie, case: a.case }, { essai: a.montrer_sans_faire, raison: a.raison, note: "toujours" }),
  );

  serveur.registerTool(
    "corriger_plateau",
    {
      title: "Corriger la Citerne ou une Pousse",
      description: "Change le total de la Citerne, ou remet ou retire une Pousse (Graine plantée) sur une case. Pour remettre une Pousse : sa case et son joueur. Refusé si le résultat casse une règle. Annoncé à la télé, annulable. Une Graine pas encore plantée est un objet : « corriger_joueur ».",
      inputSchema: z.object({
        citerne: z.number().int().min(0).max(200).optional().describe("Nouveau TOTAL de la Citerne (pas un écart)."),
        pousse: z.string().min(1).max(20).optional().describe("Case de la Pousse, comme « P05 »."),
        joueur: z.string().max(60).optional().describe("Propriétaire de la Pousse à remettre."),
        retirer: z.boolean().optional().describe("Vrai : retire la Pousse de cette case."),
        raison,
        partie,
        montrer_sans_faire: montrer,
      }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (a) => modifier("plateau", { partie: a.partie, citerne: a.citerne, pousse: a.pousse, joueur: a.joueur, retirer: a.retirer }, { essai: a.montrer_sans_faire, raison: a.raison, note: "toujours" }),
  );

  serveur.registerTool(
    "annuler_correction",
    {
      title: "Annuler une correction",
      description: "Défait une correction de joueur, de Blink ou de plateau faite par erreur, sans toucher à ce qui s’est passé depuis. Sans numéro : la dernière.",
      inputSchema: z.object({ numero: z.number().int().min(1).optional().describe("Numéro de l’intervention, donné par « voir_partie »."), raison, partie, montrer_sans_faire: montrer }),
      annotations: { destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    (a) => modifier("annuler", { partie: a.partie, numero: a.numero }, { essai: a.montrer_sans_faire, raison: a.raison, note: "toujours" }),
  );

  // ---------- Débloquer, rejouer ----------

  serveur.registerTool(
    "passer_etape",
    {
      title: "Débloquer ou passer une étape",
      description:
        "Fait avancer une partie figée, ou une étape qui traîne. « suite » (par défaut) : comme si le temps de l’étape était écoulé, le mini-jeu se termine avec les réponses reçues. « rejouer » : recommence le tour ou la phase depuis son début. « sauter » : abandonne le tour du joueur ou le mini-jeu (tout le monde reçoit alors les mêmes pièces). Met fin à la pause.",
      inputSchema: z.object({ facon: z.enum(["suite", "rejouer", "sauter"]).optional().describe("« suite » par défaut."), raison, partie, montrer_sans_faire: montrer }),
      annotations: { destructiveHint: true, idempotentHint: false, openWorldHint: false },
    },
    (a) => modifier("passer", { partie: a.partie, facon: a.facon ?? "suite" }, { essai: a.montrer_sans_faire, raison: a.raison, note: "toujours" }),
  );

  serveur.registerTool(
    "revenir_a_une_sauvegarde",
    {
      title: "Revenir en arrière",
      description: "Remet toute la partie comme au début d’un tour ou d’une phase, pour rejouer une action mal résolue. Tout ce qui a suivi est effacé pour tous les joueurs : montre d’abord (montrer_sans_faire) et demande l’accord. La partie reste en pause : corrige si besoin, puis « reprendre ». Une erreur se défait en revenant à une sauvegarde plus récente.",
      inputSchema: z.object({
        numero: z.number().int().min(1).describe("Numéro donné par « lister_sauvegardes »."),
        nouveaux_tirages: z.boolean().optional().describe("Vrai : les dés et les tirages changent. Par défaut, ils sont les mêmes que la première fois, pour que personne n’y gagne."),
        raison,
        partie,
        montrer_sans_faire: montrer,
      }),
      annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    (a) => modifier("revenir", { partie: a.partie, numero: a.numero, nouveauxTirages: a.nouveaux_tirages }, { essai: a.montrer_sans_faire, raison: a.raison, note: "toujours" }),
  );

  // ---------- Téléphone en panne ----------

  serveur.registerTool(
    "confier_a_un_bot",
    {
      title: "Confier un joueur à un bot",
      description: "Un bot joue à la place d’un joueur dont le téléphone est en panne ou qui s’absente. Il garde ses pièces, ses Blinks, ses objets et sa place. Se défait avec « rendre_au_joueur ».",
      inputSchema: z.object({ joueur, raison: raison.optional(), partie, montrer_sans_faire: montrer }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (a) => modifier("confier", { partie: a.partie, joueur: a.joueur }, { essai: a.montrer_sans_faire, raison: a.raison, note: "si-ouvert" }),
  );

  serveur.registerTool(
    "rendre_au_joueur",
    {
      title: "Rendre la main au joueur",
      description: "Rend son tour à un joueur confié à un bot, dès que son téléphone remarche.",
      inputSchema: z.object({ joueur, raison: raison.optional(), partie, montrer_sans_faire: montrer }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (a) => modifier("rendre", { partie: a.partie, joueur: a.joueur }, { essai: a.montrer_sans_faire, raison: a.raison, note: "si-ouvert" }),
  );

  // ---------- Dire, noter ----------

  serveur.registerTool(
    "message_tele",
    {
      title: "Message à la télé",
      description: "Affiche une phrase à la télé pendant quelques secondes, pour prévenir la table. Refusé si elle nomme un objet qu’un joueur garde secret. Les corrections s’annoncent déjà toutes seules.",
      inputSchema: z.object({ texte: z.string().min(1).max(120).describe("Une phrase courte, que toute la table peut lire."), partie, montrer_sans_faire: montrer }),
      annotations: { destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    (a) => modifier("message", { partie: a.partie, texte: a.texte }, { essai: a.montrer_sans_faire, note: "si-ouvert" }),
  );

  serveur.registerTool(
    "noter_bug",
    {
      title: "Noter un bug",
      description: "Range un bug dans la liste à corriger plus tard, avec l’heure, le journal et l’état de la partie. Marche même si le serveur du jeu ne répond pas. Avec « numero » : complète un bug déjà noté, ou le marque corrigé.",
      inputSchema: z.object({
        titre: z.string().min(3).max(120).optional().describe("Le bug en quelques mots. Obligatoire pour un nouveau bug."),
        description: z.string().min(3).max(2000).describe("Ce que la personne a vu, ce qui était attendu, et ce que tu en sais."),
        numero: z.number().int().min(1).optional().describe("Numéro d’un bug déjà noté, à compléter."),
        corrige: z.boolean().optional().describe("Avec « numero » : vrai quand le bug est corrigé dans le code."),
        partie,
      }),
      annotations: { destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    (a) =>
      repondre(async () => {
        const quand = maintenant();
        if (a.numero !== undefined) {
          const i = bugs.completer(a.numero, a.description, a.corrige, quand);
          return `Bug n° ${i.numero} complété${a.corrige === undefined ? "" : i.corrige ? ", marqué corrigé" : ", de nouveau à corriger"} : ${bugs.chemin(i)}`;
        }
        if (!a.titre) throw new ErreurSecours("Donne un titre au bug, ou le numéro d’un bug déjà noté.");
        let etat: Dossier | null = null;
        let manque = "";
        try {
          etat = await jeu.lire("dossier", { partie: a.partie });
        } catch (e) {
          manque = `\nÉtat de la partie non joint : ${e instanceof Error ? e.message : String(e)}`;
        }
        const i = bugs.noter(a.titre, a.description, etat?.code ?? a.partie?.toUpperCase() ?? null, quand, etat);
        return `Bug n° ${i.numero} noté : ${bugs.chemin(i)}${manque}${etat ? `\n${situationEnMots(etat.diagnostic)}` : ""}`;
      }),
  );

  serveur.registerTool(
    "lister_bugs",
    {
      title: "Lister les bugs notés",
      description: "La liste des bugs notés pendant les parties, avec leur fichier. Pour les corriger dans le code après la partie, jamais pendant.",
      inputSchema: z.object({ tous: z.boolean().optional().describe("Vrai : montre aussi les bugs déjà corrigés.") }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ tous }) =>
      repondre(async () => {
        const liste = bugs.lister().filter((i) => tous === true || !i.corrige);
        if (liste.length === 0) return tous ? "Aucun bug noté." : "Aucun bug à corriger.";
        const ligne = (i: Incident): string => `n° ${i.numero}${i.corrige ? " (corrigé)" : ""}, ${new Date(i.a).toLocaleDateString("fr-FR")} à ${heure(i.a)} : ${i.titre} (${bugs.chemin(i)})`;
        return liste.map(ligne).join("\n");
      }),
  );

  return serveur;
}

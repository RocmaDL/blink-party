// « La roulette à tartes » au téléphone : ce qui se décide sans écran (choix en cours, message à envoyer, réaction au
// verdict). Fonctions pures, testées dans ../roulette-a-tartes.test.ts. Aucune règle du jeu ici : le serveur tranche.

import type { GadgetRoulette, IdJoueur, MessageRoulette, ProjectileRoulette, VueTelephoneRoulette } from "@blink/shared";

export type VueJeu = Extract<VueTelephoneRoulette, { etape: "jeu" }>;
type NomDe = (id: IdJoueur) => string;

const NB = "\u00a0";

// ---------- Les gadgets ----------

export interface TexteGadget {
  nom: string;
  /** Sous le nom, sur le bouton : 14 lettres au plus, pour une ligne à 360 px avec trois gadgets. */
  effet: string;
  /** Une fois touché : ce qui va se passer, sur une ligne. */
  detail: string;
  bouton: string;
}

export const GADGETS: Record<GadgetRoulette, TexteGadget> = {
  loupe: { nom: "Loupe", effet: "voir le tir", detail: "Personne d’autre ne verra le projectile.", bouton: "Regarder" },
  serviette: { nom: "Serviette", effet: "+1 vie", detail: "Un coup de serviette, une vie de plus.", bouton: "M’essuyer" },
  gouteur: { nom: "Goûteur", effet: "avale le tir", detail: "Il avale le prochain projectile.", bouton: "Bon appétit" },
  double_creme: { nom: "Double crème", effet: "tarte ×2", detail: "Si c’est une tarte, elle coûte deux vies.", bouton: "Tartiner" },
  ficelle: { nom: "Ficelle", effet: "saute un tour", detail: `Qui passera son prochain tour${NB}?`, bouton: "Ficeler" },
};

// ---------- À moi : le choix en cours ----------

/** `gadget` : sa place dans ma main (deux loupes sont deux boutons). Avec la ficelle, `cible` est la personne à ficeler. */
export interface Selection {
  gadget: number | null;
  cible: IdJoueur | null;
}
export const RIEN: Selection = { gadget: null, cible: null };

const gadgetDe = (s: Selection, v: VueJeu): GadgetRoulette | null => (s.gadget === null ? null : (v.moi.gadgets[s.gadget] ?? null));

/** Une nouvelle vue peut retirer un gadget ou un joueur : ce qui n’existe plus n’est plus choisi. */
export function selectionValide(s: Selection, v: VueJeu): Selection {
  const type = gadgetDe(s, v);
  const cible = s.cible !== null && v.cibles.includes(s.cible) && !(type === "ficelle" && s.cible === v.moi.joueurId) ? s.cible : null;
  return { gadget: type === null ? null : s.gadget, cible };
}

/** Toucher un gadget le prépare, le toucher encore l’annule. */
export function toucherGadget(s: Selection, i: number): Selection {
  return s.gadget === i ? RIEN : { gadget: i, cible: null };
}

/** Toucher un joueur le vise. Avec la ficelle en main, c’est lui qu’on ficelle ; un autre gadget est reposé. */
export function toucherCible(s: Selection, v: VueJeu, cible: IdJoueur): Selection {
  return { gadget: gadgetDe(s, v) === "ficelle" && cible !== v.moi.joueurId ? s.gadget : null, cible };
}

export interface ActionPrete {
  /** `null` : il manque quelque chose. */
  message: MessageRoulette | null;
  /** Ce que dit le bouton du bas. */
  bouton: string;
  /** La ligne au-dessus des joueurs : la question, ou l’effet du gadget touché. */
  consigne: string;
}

export function actionPrete(s: Selection, v: VueJeu, nomDe: NomDe): ActionPrete {
  const { coup } = v;
  const type = gadgetDe(s, v);
  if (type === "ficelle") {
    const { detail } = GADGETS.ficelle;
    return s.cible === null ? { message: null, bouton: `Ficeler qui${NB}?`, consigne: detail } : { message: { coup, gadget: type, victime: s.cible }, bouton: `Ficeler ${nomDe(s.cible)}`, consigne: detail };
  }
  if (type) return { message: { coup, gadget: type }, bouton: GADGETS[type].bouton, consigne: GADGETS[type].detail };
  const consigne = v.doubleCreme ? `Double crème${NB}! Qui vises-tu${NB}?` : `Qui vises-tu${NB}?`;
  if (s.cible === null) return { message: null, bouton: "Choisis une cible", consigne };
  const soi = s.cible === v.moi.joueurId;
  return { message: { coup, cible: s.cible }, bouton: soi ? "Je me vise" : `Viser ${nomDe(s.cible)}`, consigne };
}

// ---------- Aux autres : le pari ----------

/** Un pari touché, et ce que le serveur gardait à cet instant. */
export interface PariTouche {
  valeur: ProjectileRoulette;
  avant: ProjectileRoulette | null;
}

/** Le pari à montrer : le dernier touché, tant que le serveur n’a pas répondu ; ensuite, le sien. */
export function pariMontre(confirme: ProjectileRoulette | null, touche: PariTouche | null): ProjectileRoulette | null {
  return touche && confirme === touche.avant ? touche.valeur : confirme;
}

/** Ce qu’il manque pour revenir, une fois hors jeu. */
export function phraseRetour(serie: number | null, but: number): string {
  if (serie === null) return "Tu ne peux plus revenir, mais un pari juste rapporte toujours.";
  const reste = Math.max(1, but - serie);
  return reste === 1 ? `Encore un pari juste et tu reviens${NB}!` : `Encore ${reste} paris justes de suite et tu reviens.`;
}

// ---------- Le verdict ----------

export interface Reaction {
  /** `creme` : la tarte est pour moi. */
  image: "creme" | "tarte" | "confettis" | "retour";
  titre: string;
  texte: string;
  ton: "neutre" | "perte";
  /** Mon pari, s’il n’est pas déjà le sujet du titre. */
  pari: string | null;
}

/** Toujours la même phrase pour un même coup : elle ne change pas si la vue arrive deux fois. */
const au = (choix: readonly string[], coup: number): string => choix[Math.abs(coup) % choix.length] ?? "";

const TITRES = {
  entarte: ["Splatch\u00a0!", "En plein nez\u00a0!", "Bon appétit\u00a0!"],
  ouf: ["Ouf\u00a0!", "Même pas mal\u00a0!", "Que du papier\u00a0!"],
  culot: ["Quel culot\u00a0!", "Même pas peur\u00a0!", "Quel panache\u00a0!"],
  mouche: ["En plein nez\u00a0!", "À table\u00a0!", "Joli tir\u00a0!"],
  pschitt: ["Pschitt…", "Pétard mouillé…", "Tout ça pour ça…"],
  juste: ["Bien vu\u00a0!", "Quel flair\u00a0!", "Tu l’avais dit\u00a0!"],
  rate: ["Raté\u00a0!", "Eh non\u00a0!", "Perdu\u00a0!"],
} as const;

export function reaction(v: VueJeu, nomDe: NomDe): Reaction | null {
  const r = v.verdict;
  if (!r) return null;
  const moi = v.moi.joueurId;
  const tarte = r.projectile === "tarte";
  const cible = nomDe(r.cibleId);
  const juste = r.paris.find((p) => p.joueurId === moi)?.juste;
  const sonPari = juste === undefined ? null : juste ? "Ton pari était juste." : "Ton pari était faux.";
  const image = tarte ? "tarte" : "confettis";

  if (r.revenantId === moi) return { image: "retour", titre: `Te revoilà${NB}!`, texte: "Tes paris justes te rendent une vie.", ton: "neutre", pari: null };

  if (r.cibleId === moi) {
    if (tarte) {
      const perte = r.elimine ? "C’était ta dernière vie." : r.degats > 1 ? "Deux vies en moins." : "Une vie en moins.";
      return { image: "creme", titre: au(TITRES.entarte, v.coup), texte: `${r.tireurId === moi ? "Tu l’as bien cherché." : `Signé ${nomDe(r.tireurId)}.`} ${perte}`, ton: "perte", pari: sonPari };
    }
    // Sans `rejoue`, je n’ai pas choisi : le temps était écoulé, le jeu m’a visé d’office.
    if (r.tireurId === moi) return r.rejoue ? { image, titre: au(TITRES.culot, v.coup), texte: "Des confettis. Tu rejoues.", ton: "neutre", pari: null } : { image, titre: au(TITRES.ouf, v.coup), texte: "Des confettis, rien de plus.", ton: "neutre", pari: null };
    return { image, titre: au(TITRES.ouf, v.coup), texte: `${nomDe(r.tireurId)} te visait. Des confettis, rien de plus.`, ton: "neutre", pari: sonPari };
  }

  const pourLui = !tarte ? `Des confettis pour ${cible}.` : r.elimine ? `C’était la dernière vie de ${cible}.` : r.degats > 1 ? `${cible} perd deux vies.` : `${cible} perd une vie.`;
  if (r.tireurId === moi) return { image, titre: au(tarte ? TITRES.mouche : TITRES.pschitt, v.coup), texte: pourLui, ton: "neutre", pari: null };
  if (juste !== undefined) return { image, titre: au(juste ? TITRES.juste : TITRES.rate, v.coup), texte: pourLui, ton: "neutre", pari: null };
  return { image, titre: tarte ? `Splatch${NB}!` : `Confettis${NB}!`, texte: pourLui, ton: "neutre", pari: null };
}

// ---------- Parier ----------

/** Dans le bandeau, à côté du nom de qui tire : ce que je fais, moi, pendant ce temps. */
export function consignePari(v: VueJeu): string {
  if (v.cibleChoisie) return v.pari === null ? `Vite, ton pari${NB}!` : "La cible est choisie.";
  return v.pari === null ? "Toi, tu paries." : "Ton pari est pris.";
}

/** Sous les deux cartes, sur toute la largeur : le gadget qui sert, nom compris (à côté d’un long pseudo, il était coupé). */
export function notePari(v: VueJeu, nomDe: NomDe): string {
  if (v.mode === "gadget") return `${attente(v, nomDe).titre}.`;
  return v.pari === null ? "Un pari juste rapporte des points." : "Tu peux changer d’avis jusqu’au tir.";
}

// ---------- Vibrations ----------

/** Ce que le téléphone fait sentir à l’arrivée d’une vue ; `null` : rien. */
export function vibrationPour(v: VueJeu, avant: VueJeu | null): number[] | null {
  const moi = v.moi.joueurId;
  if (v.mode === "choix" && v.aMoi) {
    // Revenir de son propre gadget n’est pas un nouveau tour.
    const suite = avant !== null && avant.actifId === moi && (avant.mode === "choix" || avant.mode === "gadget");
    return suite ? null : [70, 50, 70];
  }
  if (avant?.mode === v.mode) return null;
  if (v.mode === "tir" && v.cibleId === moi && v.actifId !== moi) return [40, 60, 40, 60, 40];
  if (v.mode === "verdict" && v.verdict?.cibleId === moi && v.verdict.projectile === "tarte") return [280];
  return null;
}

// ---------- Entre deux choix : on charge, un gadget sert, le canon tourne ----------

export interface Attente {
  titre: string;
  texte: string;
}

const NOM: Record<ProjectileRoulette, string> = { tarte: "Une tarte", confettis: "Des confettis" };

export function attente(v: VueJeu, nomDe: NomDe): Attente {
  const moi = v.moi.joueurId;
  const aMoi = v.actifId === moi;
  const actif = nomDe(v.actifId);
  if (v.mode === "charge") return { titre: "On charge le canon", texte: "Compte bien les tartes." };
  if (v.mode === "tir") {
    const texte = v.doubleCreme ? `Double crème${NB}: une tarte coûterait deux vies.` : `Tarte ou confettis${NB}?`;
    if (v.cibleId === moi) return { titre: aMoi ? "Ferme les yeux…" : `C’est toi qu’on vise${NB}!`, texte };
    return { titre: v.cibleId === null ? "Le canon tourne…" : `Le canon vise ${nomDe(v.cibleId)}`, texte };
  }
  const g = v.gadget;
  if (v.mode === "gadget" && g) {
    const victime = g.victimeId === null ? null : g.victimeId === moi ? "toi" : nomDe(g.victimeId);
    switch (g.type) {
      case "loupe":
        if (aMoi && v.vu) return { titre: `${NOM[v.vu]}${NB}!`, texte: "Personne d’autre ne le sait. Garde ton sérieux." };
        return { titre: aMoi ? "Tu sors la loupe" : `${actif} sort la loupe`, texte: aMoi ? "Regarde bien." : "Observe bien sa tête." };
      case "serviette":
        return { titre: aMoi ? "Tout propre" : `${actif} s’essuie`, texte: "Une vie de plus." };
      case "gouteur":
        return { titre: g.montre ? `${NOM[g.montre]}, miam${NB}!` : "Le goûteur se sert", texte: "Avalé tout rond. Un projectile de moins dans le canon." };
      case "double_creme":
        return { titre: "Double crème", texte: "Si le prochain tir est une tarte, il coûte deux vies." };
      case "ficelle":
        return victime === "toi" ? { titre: "La ficelle est pour toi", texte: `Merci ${actif}. Tu passeras ton prochain tour.` } : { titre: `La ficelle est pour ${victime ?? "quelqu’un"}`, texte: "Son prochain tour sautera." };
    }
  }
  // Mode « choix » : j’ai visé, les autres ont encore quelques secondes pour parier.
  if (aMoi) return { titre: `C’est parti${NB}!`, texte: "Les derniers paris tombent." };
  return { titre: v.cibleChoisie ? "Cible choisie" : "Cible en vue", texte: "" };
}

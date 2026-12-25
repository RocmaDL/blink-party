"use client";

import { useEffect, useRef, useState } from "react";
import type { EtatPublic, Evenement } from "@blink/shared";
import { lireNiveau } from "../lib/appareil-plateau";
import { creerPontPlateau } from "../lib/pont-plateau";

// Aperçu du plateau Godot : la page joue le rôle de la page télé et envoie à l’iframe un tour
// de 3 joueurs sur le plateau `potager-saturne` (78 cases et la place de départ), un lot après l’autre, en attendant
// le `fini` de Godot, comme le fera le serveur. Mêmes règles d’argent que le vrai jeu : tout le monde
// commence à 0 pièce et 0 Blink. Le tour 1 passe par un embranchement (P02) et la Serre (B1a), sans rien
// pouvoir acheter ; trois mini-jeux (gains du barème) remplissent les bourses ; au tour 4, achat du Blink
// (P11) à son vrai prix, puis la Pie (B3c), qui prend un Blink.
// Développement uniquement. Variante : ?qualite=haute, moyenne ou basse.

interface JoueurScenario {
  id: string;
  pseudo: string;
  astre: string;
  couleur: string;
  position: string;
  pieces: number;
  blinks: number;
}

const JOUEURS: JoueurScenario[] = [
  { id: "j1", pseudo: "Léa", astre: "anneau", couleur: "tomate", position: "D0", pieces: 0, blinks: 0 },
  { id: "j2", pseudo: "Samir", astre: "croissant", couleur: "ciel", position: "D0", pieces: 0, blinks: 0 },
  { id: "j3", pseudo: "Jo", astre: "comete", couleur: "pomme", position: "D0", pieces: 0, blinks: 0 },
];

/** Prix de base du Blink pour 8 tours et gains de mini-jeu à trois joueurs (`apps/server/src/moteur/reglages.json`). */
const PRIX_BLINK = 20;
const GAINS_MINI_JEU = [15, 9, 4];

/** Prix du prochain Blink d’un joueur : il monte avec les Blinks possédés (20, 40, 60…). */
const prixBlink = (j: JoueurScenario): number => PRIX_BLINK * (j.blinks + 1);

/** Étape du tour de jeu, telle que le serveur la publie dans `etat.etape`. */
type Etape = "annonce" | "choix" | "de" | "deplacement" | "route" | "blink" | "attraction" | "case" | "fin";

interface ContexteEtat {
  tour: number;
  phase: string;
  actif: string | null;
  etape: Etape | null;
  pasRestants: number | null;
  caseBlink: string;
}

function etatPublic(c: ContexteEtat, joueurs: JoueurScenario[]): EtatPublic {
  // Seuls les champs utiles au plateau sont renseignés ; le reste n’est pas lu par Godot.
  return {
    version: 1,
    code: "TEST",
    phase: c.phase,
    tour: c.tour,
    reglages: { toursTotal: 8 },
    ordre: joueurs.map((j) => j.id),
    joueurActifId: c.actif,
    etape: c.etape,
    pasRestants: c.pasRestants,
    joueurs: joueurs.map((j) => ({ ...j, prixBlink: prixBlink(j), estBot: false, connecte: true })),
    plateau: { id: "potager-saturne", navetteOuverte: 1, navettesOuvertes: [1, 2], caseBlink: c.caseBlink, prixBlink: PRIX_BLINK, tournesol: { cote: "est", prix: 5 }, citerne: 10, pousses: [], peage: 5, crepuscule: false },
  } as unknown as EtatPublic;
}

declare global {
  interface Window {
    __plateau?: { ouvertA: number; pretA: number | null; finis: { ids: string[]; a: number }[]; erreurs: string[]; termine: boolean };
  }
}

export function ApercuPlateauGodot() {
  const refIframe = useRef<HTMLIFrameElement>(null);
  const [pret, setPret] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    const iframe = refIframe.current;
    if (!iframe) return;
    const journal = { ouvertA: performance.now(), pretA: null as number | null, finis: [] as { ids: string[]; a: number }[], erreurs: [] as string[], termine: false };
    window.__plateau = journal;
    const pont = creerPontPlateau(iframe);
    const attentes = new Map<string, () => void>();
    let annule = false;

    const arretFini = pont.surFini((ids) => {
      journal.finis.push({ ids, a: performance.now() });
      const derniere = ids[ids.length - 1];
      if (derniere) attentes.get(derniere)?.();
    });
    const arretPret = pont.surPret(() => {
      journal.pretA = performance.now();
      setPret(true);
    });
    const arretErreur = pont.surErreur((m) => {
      journal.erreurs.push(m);
      setErreur(m);
    });

    pont.envoyerConfig({ niveau: lireNiveau(new URLSearchParams(location.search).get("qualite")) });
    const joueurs = JOUEURS.map((j) => ({ ...j }));
    const ctx: ContexteEtat = { tour: 1, phase: "ordre_passage", actif: null, etape: null, pasRestants: null, caseBlink: "P11" };
    const publier = (m: Partial<ContexteEtat> = {}) => {
      Object.assign(ctx, m);
      pont.envoyerEtat(etatPublic(ctx, joueurs));
    };
    publier();

    let n = 0;
    const lot = (parties: Record<string, unknown>[]): Evenement[] =>
      parties.map((p) => ({ id: `e${++n}`, tour: ctx.tour, ...p }) as unknown as Evenement);
    const jouer = (evts: Evenement[]) =>
      new Promise<void>((resolve) => {
        const dernier = evts[evts.length - 1];
        if (dernier) attentes.set(dernier.id, resolve);
        pont.envoyerEvenements(evts);
      });
    const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
    const joueur = (id: string) => joueurs.find((x) => x.id === id)!;

    /** Cases parcourues d’un coup (un événement `pas` par case). */
    const pas = (id: string, chemin: string[], restantsDebut: number): Record<string, unknown>[] => {
      const j = joueur(id);
      let c = j.position;
      return chemin.map((vers, i) => {
        const e = { type: "pas", joueurId: id, de: c, vers, restants: restantsDebut - i - 1 };
        c = vers;
        return e;
      });
    };

    /** Annonce du joueur, dé, puis `de` retombe : la suite est jouée par l’appelant. */
    const ouvrirTour = async (id: string, valeur: number) => {
      publier({ actif: id, etape: "annonce", pasRestants: null });
      await jouer(lot([{ type: "tour_joueur", joueurId: id }]));
      publier({ etape: "choix" });
      await pause(800);
      publier({ etape: "de", pasRestants: valeur });
      await jouer(lot([{ type: "de", joueurId: id, valeurs: [valeur], total: valeur }]));
    };
    const avancer = async (id: string, chemin: string[], restantsDebut: number) => {
      const evts = pas(id, chemin, restantsDebut);
      publier({ etape: "deplacement", pasRestants: restantsDebut });
      await jouer(lot(evts));
      joueur(id).position = chemin[chemin.length - 1]!;
      publier({ pasRestants: restantsDebut - chemin.length });
    };
    const finTour = async () => {
      publier({ etape: "fin", pasRestants: null });
      await pause(1200);
    };
    const gainPieces = async (id: string, delta: number, raison: string) => {
      publier({ etape: "case" });
      const j = joueur(id);
      j.pieces = Math.max(j.pieces + delta, 0);
      await jouer(lot([{ type: "pieces", joueurId: id, delta, raison }]));
    };

    (async () => {
      // Début de partie : dé d’ordre, annonce du tour, survol du plateau.
      await jouer(lot([{ type: "ordre_passage", valeurs: { j1: 6, j2: 4, j3: 2 }, ordre: ["j1", "j2", "j3"] }]));
      publier({ phase: "annonce_tour" });
      await jouer(lot([{ type: "message", texte: "Tour 1 sur 8 : la navette 1 est ouverte, la navette 2 aussi." }]));
      publier({ phase: "tour_joueur" });
      if (annule) return;

      // Tour 1, bourses vides. 1. Léa (dé 4) : route principale, case rouge P03, rien à perdre.
      await ouvrirTour("j1", 4);
      await avancer("j1", ["P00", "P01", "P02"], 4);
      publier({ etape: "route" });
      await pause(2400);
      await avancer("j1", ["P03"], 1);
      publier({ etape: "case" });
      await finTour();
      if (annule) return;

      // 2. Samir (dé 4) : à l’embranchement P02, il prend le détour vers la Serre (B1a). Sans argent, il n’y fait pas halte.
      await ouvrirTour("j2", 4);
      await avancer("j2", ["P00", "P01", "P02"], 4);
      publier({ etape: "route" });
      await pause(2400);
      await avancer("j2", ["B1a"], 1);
      publier({ etape: "case" });
      await finTour();
      if (annule) return;

      // Trois mini-jeux, toujours le même classement : Léa 45 pièces, Samir 27, Jo 12.
      for (let manche = 1; manche <= 3; manche++) {
        publier({ tour: manche, actif: null, etape: null });
        const gains = joueurs.map((j, rang) => {
          const delta = GAINS_MINI_JEU[rang] ?? 0;
          j.pieces += delta;
          return { type: "pieces", joueurId: j.id, delta, raison: `mini-jeu, rang ${rang + 1}` };
        });
        await jouer(lot(gains));
        if (annule) return;
      }
      joueur("j1").position = "P10";
      joueur("j3").position = "B3a";
      publier({ phase: "annonce_tour", tour: 4 });
      await jouer(lot([{ type: "message", texte: "Tour 4 sur 8 : la navette 1 est ouverte, la navette 2 aussi." }]));
      publier({ phase: "tour_joueur" });

      // 3. Léa (dé 2, partie de P10) : s’arrête au Blink en P11, le paie, puis finit en P12.
      const lea = joueur("j1");
      await ouvrirTour("j1", 2);
      await avancer("j1", ["P11"], 2);
      publier({ etape: "blink" });
      await pause(2400);
      const prix = prixBlink(lea);
      if (lea.pieces >= prix) {
        lea.pieces -= prix;
        lea.blinks += 1;
        publier({ etape: "case", caseBlink: "P31" });
        await jouer(
          lot([
            { type: "blink_achete", joueurId: "j1", prix },
            { type: "pieces", joueurId: "j1", delta: -prix, raison: "Blink" },
            { type: "blink_deplace", de: "P11", vers: "P31" },
          ]),
        );
      }
      await avancer("j1", ["P12"], 1);
      await gainPieces("j1", 4, "case bleue");
      await finTour();
      if (annule) return;

      // 4. Jo (dé 2, parti de B3a) : s’arrête à la Pie, qui prend le Blink de Léa.
      await ouvrirTour("j3", 2);
      await avancer("j3", ["B3b", "B3c"], 2);
      publier({ etape: "attraction" });
      await jouer(lot([{ type: "attraction", joueurId: "j3", attraction: "pie", caseId: "B3c" }]));
      await pause(2400);
      lea.blinks -= 1;
      joueur("j3").blinks += 1;
      publier({ etape: "case" });
      await jouer(
        lot([
          { type: "blink_vole", voleurId: "j3", victimeId: "j1" },
          { type: "scene", nom: "vol_blink", dureeMs: 12000, donnees: { voleurId: "j3", victimeId: "j1" } },
        ]),
      );
      await finTour();
      publier({ actif: null, etape: null });
      journal.termine = true;
    })();

    return () => {
      annule = true;
      arretFini();
      arretPret();
      arretErreur();
      pont.detruire();
    };
  }, []);

  return (
    <div style={{ position: "fixed", inset: 0, background: "#14206E" }}>
      <iframe
        ref={refIframe}
        src="/plateau/index.html"
        title="Plateau de Blink Party"
        style={{ width: "100%", height: "100%", border: 0, display: "block" }}
      />
      {!pret && !erreur && (
        <p style={{ position: "absolute", left: 96, top: 54, margin: 0, color: "#FFF3D6", font: "700 36px var(--police-texte, sans-serif)", pointerEvents: "none" }}>
          Chargement du plateau…
        </p>
      )}
      {erreur && (
        <p style={{ position: "absolute", left: 96, top: 54, margin: 0, color: "#FF6B4A", font: "700 36px var(--police-texte, sans-serif)" }}>
          Erreur du plateau : {erreur}
        </p>
      )}
    </div>
  );
}

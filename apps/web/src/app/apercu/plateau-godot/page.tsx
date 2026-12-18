"use client";

import { useEffect, useRef, useState } from "react";
import type { EtatPublic, Evenement } from "@blink/shared";
import { creerPontPlateau } from "../../../lib/pont-plateau";

// Aperçu du plateau Godot : la page joue le rôle de la page télé et envoie à l’iframe un tour
// de 3 joueurs sur le plateau `potager-saturne` (64 cases), un lot après l’autre, en attendant
// le `fini` de Godot, comme le fera le serveur. Le tour passe par un embranchement (P02), le
// Blink (achat puis déplacement), la Station (B1a) et la case Vol de Blink (P13).
// Développement uniquement. Variante : ?qualite=basse coupe ombres et contours.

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
  { id: "j1", pseudo: "Léa", astre: "anneau", couleur: "tomate", position: "P00", pieces: 24, blinks: 1 },
  { id: "j2", pseudo: "Samir", astre: "croissant", couleur: "ciel", position: "P00", pieces: 19, blinks: 0 },
  { id: "j3", pseudo: "Jo", astre: "comete", couleur: "pomme", position: "P10", pieces: 21, blinks: 0 },
];

/** Étape du tour de jeu, telle que le serveur la publie dans `etat.etape`. */
type Etape = "annonce" | "choix" | "de" | "deplacement" | "route" | "blink" | "station" | "case" | "fin";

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
    joueurs: joueurs.map((j) => ({ ...j, estBot: false, connecte: true })),
    plateau: { id: "potager-saturne", navetteOuverte: 1, caseBlink: c.caseBlink, prixBlink: 15 },
  } as unknown as EtatPublic;
}

declare global {
  interface Window {
    __plateau?: { ouvertA: number; pretA: number | null; finis: { ids: string[]; a: number }[]; erreurs: string[]; termine: boolean };
  }
}

export default function ApercuPlateauGodot() {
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

    const qualite = new URLSearchParams(location.search).get("qualite") === "basse" ? "basse" : "haute";
    pont.envoyerConfig({ qualite });
    const joueurs = JOUEURS.map((j) => ({ ...j }));
    const ctx: ContexteEtat = { tour: 1, phase: "ordre_passage", actif: null, etape: null, pasRestants: null, caseBlink: "P02" };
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
      await jouer(lot([{ type: "message", texte: "Tour 1 sur 8 : la navette 1 est ouverte." }]));
      publier({ phase: "tour_joueur" });
      if (annule) return;

      // 1. Léa (dé 3) : passe sur le Blink en P02, l’achète, puis choisit la route du Potager (P03).
      await ouvrirTour("j1", 3);
      await avancer("j1", ["P01", "P02"], 3);
      publier({ etape: "blink" });
      await pause(1600);
      publier({ etape: "case", caseBlink: "P21" });
      const lea = joueur("j1");
      lea.pieces -= 15;
      lea.blinks += 1;
      await jouer(
        lot([
          { type: "blink_achete", joueurId: "j1", prix: 15 },
          { type: "pieces", joueurId: "j1", delta: -15, raison: "Blink" },
          { type: "blink_deplace", de: "P02", vers: "P21" },
        ]),
      );
      publier({ etape: "route" });
      await pause(2400);
      await avancer("j1", ["P03"], 1);
      await gainPieces("j1", -3, "case rouge");
      await finTour();
      if (annule) return;

      // 2. Samir (dé 3) : à l’embranchement P02, il prend le détour B1a, qui est la Station.
      await ouvrirTour("j2", 3);
      await avancer("j2", ["P01", "P02"], 3);
      publier({ etape: "route" });
      await pause(2400);
      await avancer("j2", ["B1a"], 1);
      publier({ etape: "station" });
      await pause(3600);
      publier({ etape: "case" });
      joueur("j2").pieces -= 6;
      await jouer(
        lot([
          { type: "pieces", joueurId: "j2", delta: -6, raison: "Station" },
          { type: "objet_gagne", joueurId: "j2", source: "station" },
        ]),
      );
      await finTour();
      if (annule) return;

      // 3. Jo (dé 3, parti de P10) : tombe sur P13, Vol de Blink : prend un Blink à Léa.
      await ouvrirTour("j3", 3);
      await avancer("j3", ["P11", "P12", "P13"], 3);
      publier({ etape: "case" });
      lea.blinks -= 1;
      joueur("j3").blinks += 1;
      await jouer(
        lot([
          { type: "blink_vole", voleurId: "j3", victimeId: "j1" },
          { type: "scene", nom: "vol_blink", dureeMs: 8000, donnees: { voleurId: "j3", victimeId: "j1" } },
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

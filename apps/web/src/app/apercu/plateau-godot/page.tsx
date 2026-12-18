"use client";

import { useEffect, useRef, useState } from "react";
import type { EtatPublic, Evenement } from "@blink/shared";
import { creerPontPlateau } from "../../../lib/pont-plateau";

// Aperçu du plateau Godot (maquette) : la page joue le rôle de la page télé et envoie
// à l’iframe une suite scénarisée (3 joueurs, 1 tour), un lot après l’autre, en attendant
// le `fini` de Godot, comme le fera le serveur. Développement uniquement.
// Variante : ?qualite=basse coupe ombres et contours.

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
  { id: "j1", pseudo: "Léa", astre: "anneau", couleur: "tomate", position: "P0", pieces: 14, blinks: 1 },
  { id: "j2", pseudo: "Samir", astre: "croissant", couleur: "ciel", position: "P0", pieces: 9, blinks: 0 },
  { id: "j3", pseudo: "Jo", astre: "comete", couleur: "pomme", position: "P1", pieces: 21, blinks: 2 },
];

/** Cases du chemin de la maquette (P0 à P15, boucle) ; embranchement P5 vers P6 ou Q1. */
const BOUCLE = Array.from({ length: 16 }, (_, i) => `P${i}`);

function suivant(c: string, choix: string): string {
  if (c === "P5") return choix;
  if (c.startsWith("Q")) return c === "Q4" ? "P9" : `Q${Number(c.slice(1)) + 1}`;
  return BOUCLE[(BOUCLE.indexOf(c) + 1) % BOUCLE.length] ?? "P0";
}

function etatPublic(tour: number, actif: string | null, joueurs: JoueurScenario[]): EtatPublic {
  // Seuls les champs utiles au plateau sont renseignés ; le reste n’est pas lu par Godot.
  return {
    version: 1,
    code: "TEST",
    phase: "tour_joueur",
    tour,
    reglages: { toursTotal: 8 },
    ordre: joueurs.map((j) => j.id),
    joueurActifId: actif,
    etape: actif ? "annonce" : null,
    pasRestants: null,
    joueurs: joueurs.map((j) => ({ ...j, estBot: false, connecte: true })),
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
    pont.envoyerEtat(etatPublic(1, null, joueurs));

    let n = 0;
    const lot = (tour: number, parties: Record<string, unknown>[]): Evenement[] =>
      parties.map((p) => ({ id: `e${++n}`, tour, ...p }) as unknown as Evenement);
    const jouer = (evts: Evenement[]) =>
      new Promise<void>((resolve) => {
        const dernier = evts[evts.length - 1];
        if (dernier) attentes.set(dernier.id, resolve);
        pont.envoyerEvenements(evts);
      });

    // Valeurs de dé fixées et routes choisies : 4 puis 6 (embranchement vers Q1) puis 3.
    const tours: { joueurId: string; de: number; route: string }[] = [
      { joueurId: "j1", de: 4, route: "P6" },
      { joueurId: "j2", de: 6, route: "Q1" },
      { joueurId: "j3", de: 3, route: "P6" },
    ];

    (async () => {
      for (const t of tours) {
        if (annule) return;
        const j = joueurs.find((x) => x.id === t.joueurId)!;
        pont.envoyerEtat(etatPublic(1, j.id, joueurs));
        await jouer(lot(1, [{ type: "tour_joueur", joueurId: j.id }]));
        await jouer(lot(1, [{ type: "de", joueurId: j.id, valeurs: [t.de], total: t.de }]));
        const pas: Record<string, unknown>[] = [];
        let c = j.position;
        for (let i = 0; i < t.de; i++) {
          const vers = suivant(c, t.route);
          pas.push({ type: "pas", joueurId: j.id, de: c, vers, restants: t.de - i - 1 });
          c = vers;
        }
        await jouer(lot(1, pas));
        j.position = c;
        const delta = ["P1", "P2", "P3", "P5", "P6", "P7", "Q1", "Q3"].includes(c) ? 3 : -3;
        await jouer(lot(1, [{ type: "pieces", joueurId: j.id, delta, raison: "case" }]));
        j.pieces += delta;
        pont.envoyerEtat(etatPublic(1, j.id, joueurs));
      }
      pont.envoyerEtat(etatPublic(1, null, joueurs));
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

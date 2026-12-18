"use client";

// Traduit les événements du serveur en éléments d’interface : pastilles du récap express, bandeau,
// scènes des gros événements (15 s au plus) et journal du tour (pour la révélation et les récompenses).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Evenement, IdJoueur } from "@blink/shared";
import { jouer } from "../lib/son";
import { nomObjet } from "../lib/libelles";
import { signe } from "../lib/format";

export interface Pastille {
  id: string;
  texte: string;
  perte: boolean;
}

export interface Bandeau {
  id: string;
  texte: string;
  coupDePouce: boolean;
}

export type Scene =
  | { cle: string; type: "blink_achete"; joueurId: IdJoueur; prix: number; dureeMs: number }
  | { cle: string; type: "blink_vole"; voleurId: IdJoueur; victimeId: IdJoueur; dureeMs: number }
  | { cle: string; type: "chaos"; joueurId: IdJoueur; libelle: string; description: string; dureeMs: number }
  | { cle: string; type: "generique"; nom: string; texte?: string; donnees?: Record<string, unknown>; dureeMs: number };

export const DUREE_MAX_SCENE_MS = 15000;

type NomJoueur = (id: IdJoueur) => string;

function pastilleDe(e: Evenement, nom: NomJoueur): { joueurId: IdJoueur; texte: string; perte: boolean } | null {
  if (e.type === "pieces" && e.delta !== 0) return { joueurId: e.joueurId, texte: signe(e.delta), perte: e.delta < 0 };
  if (e.type === "objet_utilise") return { joueurId: e.joueurId, texte: nomObjet(e.objet), perte: false };
  if (e.type === "objet_gagne") return { joueurId: e.joueurId, texte: "objet gagné", perte: false };
  void nom;
  return null;
}

function bandeauDe(e: Evenement, nom: NomJoueur): string | null {
  switch (e.type) {
    case "rattrapage":
      return `Coup de pouce : ${e.description}`;
    case "message":
      return e.texte;
    case "objet_utilise":
      return e.cible ? `${nom(e.joueurId)} utilise ${nomObjet(e.objet)} sur ${nom(e.cible)}` : `${nom(e.joueurId)} utilise ${nomObjet(e.objet)}`;
    case "blink_deplace":
      return "Le Blink change de place";
    case "pieces":
      return e.raison ? `${nom(e.joueurId)} : ${signe(e.delta)} pièces, ${e.raison}` : null;
    default:
      return null;
  }
}

function sceneDe(e: Evenement): Scene | null {
  switch (e.type) {
    case "blink_achete":
      return { cle: e.id, type: "blink_achete", joueurId: e.joueurId, prix: e.prix, dureeMs: 2400 };
    case "blink_vole":
      return { cle: e.id, type: "blink_vole", voleurId: e.voleurId, victimeId: e.victimeId, dureeMs: 5000 };
    case "chaos":
      return { cle: e.id, type: "chaos", joueurId: e.joueurId, libelle: e.libelle, description: e.description, dureeMs: 6000 };
    case "scene": {
      const texte = typeof e.donnees?.texte === "string" ? e.donnees.texte : undefined;
      return { cle: e.id, type: "generique", nom: e.nom, texte, donnees: e.donnees, dureeMs: Math.min(DUREE_MAX_SCENE_MS, Math.max(1500, e.dureeMs)) };
    }
    default:
      return null;
  }
}

export function useMiseEnScene(
  abonner: (cb: (lot: Evenement[]) => void) => () => void,
  nomDe: NomJoueur,
  tour: number,
) {
  const [pastilles, setPastilles] = useState<Record<IdJoueur, Pastille[]>>({});
  const [bandeau, setBandeau] = useState<Bandeau | null>(null);
  const [file, setFile] = useState<Scene[]>([]);
  const [scene, setScene] = useState<Scene | null>(null);
  const [journal, setJournal] = useState<Evenement[]>([]);
  const nomRef = useRef(nomDe);
  useEffect(() => {
    nomRef.current = nomDe;
  }, [nomDe]);

  const retirerPastille = useCallback((joueurId: IdJoueur, id: string) => {
    setPastilles((p) => ({ ...p, [joueurId]: (p[joueurId] ?? []).filter((x) => x.id !== id) }));
  }, []);

  useEffect(() => {
    return abonner((lot) => {
      setJournal((j) => [...j, ...lot].slice(-200));
      const nom = nomRef.current;
      for (const e of lot) {
        const p = pastilleDe(e, nom);
        if (p) {
          const pastille: Pastille = { id: e.id, texte: p.texte, perte: p.perte };
          setPastilles((prec) => ({ ...prec, [p.joueurId]: [...(prec[p.joueurId] ?? []), pastille].slice(-3) }));
          setTimeout(() => retirerPastille(p.joueurId, e.id), 1100);
        }
        const b = bandeauDe(e, nom);
        if (b) {
          setBandeau({ id: e.id, texte: b, coupDePouce: e.type === "rattrapage" });
          setTimeout(() => setBandeau((cur) => (cur?.id === e.id ? null : cur)), e.type === "rattrapage" ? 3200 : 3000);
        }
        const s = sceneDe(e);
        if (s) setFile((f) => [...f, s]);
        if (e.type === "pieces") jouer(e.delta >= 0 ? "piece_gain" : "piece_perte");
        else if (e.type === "de") jouer("de");
        else if (e.type === "blink_achete") jouer("blink_achete");
        else if (e.type === "chaos") jouer("chaos");
        else if (e.type === "blink_deplace") jouer("clin");
      }
    });
  }, [abonner, retirerPastille]);

  // Une scène à la fois, dans l’ordre.
  useEffect(() => {
    if (scene || file.length === 0) return;
    const id = setTimeout(() => {
      const [premiere, ...reste] = file;
      if (!premiere) return;
      setFile(reste);
      setScene(premiere);
    }, 0);
    return () => clearTimeout(id);
  }, [scene, file]);

  useEffect(() => {
    if (!scene) return;
    const id = setTimeout(() => setScene(null), Math.min(DUREE_MAX_SCENE_MS, scene.dureeMs));
    return () => clearTimeout(id);
  }, [scene]);

  // Le journal ne garde que le tour en cours.
  const journalTour = useMemo(() => journal.filter((e) => e.tour === tour), [journal, tour]);

  return { pastilles, bandeau, scene, journal: journalTour };
}

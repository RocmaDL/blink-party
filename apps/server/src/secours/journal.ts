// Journal lisible d’une partie (outil de secours) : chaque événement du jeu devient une phrase courte en français.
import type { Evenement } from "@blink/shared";
import { REGISTRE_ATTRACTIONS } from "../attractions/index.js";
import type { EntreeJournal, Partie } from "../moteur/partie.js";
import { nomJoueur } from "../moteur/secours.js";
import { REGISTRE_OBJETS } from "../objets/index.js";

function signe(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

export function decrireEvenement(p: Partie, e: Evenement): string {
  const qui = (id: string): string => {
    const j = p.trouver(id);
    return j ? nomJoueur(j) : id;
  };
  switch (e.type) {
    case "tour_joueur":
      return `Au tour de ${qui(e.joueurId)}.`;
    case "de":
      return `${qui(e.joueurId)} fait ${e.total}${e.valeurs.length > 1 ? ` (${e.valeurs.join(" + ")})` : ""}.`;
    case "pas":
      return `${qui(e.joueurId)} avance de ${e.de} à ${e.vers} (reste ${e.restants}).`;
    case "deplacement":
      return `${qui(e.joueurId)} va en ${e.chemin.at(-1) ?? "?"}.`;
    case "pieces":
      return `${qui(e.joueurId)} : ${signe(e.delta)} pièces (${e.raison}).`;
    case "blink_achete":
      return `${qui(e.joueurId)} achète un Blink à ${e.prix} pièces.`;
    case "blink_vole":
      return `${qui(e.voleurId)} vole un Blink à ${qui(e.victimeId)}.`;
    case "blink_deplace":
      return `Le Blink passe de ${e.de} à ${e.vers}.`;
    case "objet_utilise":
      return `${qui(e.joueurId)} utilise « ${REGISTRE_OBJETS.get(e.objet)?.nom ?? e.objet} »${e.cible ? ` sur ${qui(e.cible)}` : ""}. ${e.effet}`;
    case "objet_gagne":
      return `${qui(e.joueurId)} reçoit un objet (${e.source}).`;
    case "ordre_passage":
      return e.ordre.length > 0 ? `Ordre de passage : ${e.ordre.map(qui).join(", ")}.` : "Dé d’ordre : égalité, on relance.";
    case "chaos":
      return `${qui(e.joueurId)}, case Chaos : ${e.libelle}. ${e.description}`;
    case "rattrapage":
      return e.description;
    case "tournesol": {
      const { liens, nomsRoutes } = p.graphe.plateau;
      const regarde = liens.find((l) => l.aiguillage === e.vers);
      const cote = (regarde && nomsRoutes?.[`${regarde.de}>${regarde.vers}`]?.replace(/^Vers /, "")) ?? "l’autre côté";
      return e.joueurId ? `${qui(e.joueurId)} tourne le Grand Tournesol vers ${cote}.` : `Le Grand Tournesol regarde ${cote}.`;
    }
    case "citerne":
      return `Citerne : ${signe(e.delta)}${e.joueurId ? `, perdues par ${qui(e.joueurId)}` : ""}. Total : ${e.total}.`;
    case "paris":
      return `Paris : ${e.resultats.map((r) => `${qui(r.joueurId)} ${signe(r.delta)}${r.bonus > 0 ? ` (${r.serie} d’affilée)` : ""}`).join(", ")}.`;
    case "pari_avance":
      return `Pari d’avance de ${qui(e.joueurId)} : ${e.rendu ? "mise rendue" : signe(e.delta)}.`;
    case "citerne_videe":
      return `${qui(e.joueurId)} vide la Citerne : ${e.montant} pièces. Reste : ${e.total}.`;
    case "attraction":
      return `${qui(e.joueurId)} fait halte : ${REGISTRE_ATTRACTIONS.get(e.attraction)?.nom ?? e.attraction} (${e.caseId}).`;
    case "cueillette":
      if (e.temps === "fin") return e.bonne ? `${qui(e.joueurId)} garde son panier : ${e.panier} pièces.` : `${qui(e.joueurId)} perd son panier.`;
      return e.bonne ? `${qui(e.joueurId)} cueille une bonne pomme (panier : ${e.panier}).` : `${qui(e.joueurId)} cueille la pomme véreuse.`;
    case "pie":
      return `La Pie prend ${e.montant} pièces à ${qui(e.victimeId)} pour ${qui(e.voleurId)}.`;
    case "pousse":
      return e.temps === "plantee" ? `${qui(e.joueurId)} plante une Pousse en ${e.caseId}.` : `La Pousse de ${qui(e.joueurId)} fane en ${e.caseId}.`;
    case "peage":
      return `${qui(e.joueurId)} passe sur la Pousse de ${qui(e.proprietaireId)} (${e.caseId}) : ${e.montant} pièces.`;
    case "duel":
      return `Duel de dés en ${e.caseId} : ${qui(e.attaquantId)} contre ${qui(e.defenseurId)}, mise ${e.mise}.`;
    case "duel_resultat": {
      const des = `${qui(e.attaquantId)} fait ${e.valeurs[e.attaquantId] ?? "?"}, ${qui(e.defenseurId)} fait ${e.valeurs[e.defenseurId] ?? "?"}`;
      return e.gagnantId ? `Duel : ${des}. ${qui(e.gagnantId)} gagne ${e.montant} pièces.` : `Duel : ${des}. Égalité.`;
    }
    case "nouveaute":
      return `Nouveauté sur le plateau : ${e.titre}.`;
    case "crepuscule":
      return `Le Crépuscule tombe : ${e.toursRestants} tours comptent double.`;
    case "scene":
      return `Scène à la télé : ${e.nom}.`;
    case "message":
      return e.texte;
    case "notion":
      return `Notion expliquée : ${e.notion}.`;
  }
}

export interface LigneJournal {
  a: number;
  texte: string;
}

/** Dernières lignes, la plus ancienne d’abord. `mot` ne garde que celles qui le contiennent (un pseudo, « pièces »…). */
export function lireJournal(p: Partie, nombre: number, mot?: string): LigneJournal[] {
  const cherche = mot?.trim().toLowerCase();
  const lignes = p.journal.map((l: EntreeJournal) => ({ a: l.a, texte: "evenement" in l ? decrireEvenement(p, l.evenement) : l.genre === "secours" ? `[secours] ${l.texte}` : l.texte }));
  return (cherche ? lignes.filter((l) => l.texte.toLowerCase().includes(cherche)) : lignes).slice(-nombre);
}

"use client";

// Vue de secours de la télé : la table et ses coffres sans Godot. En temps normal, le moteur du plateau joue la scène en 3D et
// cette vue ne sert qu’à l’intro et au classement final. Godot absent ou en panne, elle suffit pour suivre et jouer.
// Aucun choix n’y paraît avant que sa cloche ne soit levée.

import type { ReactNode } from "react";
import type { ChoixPomme, IdJoueur, VueTelePomme } from "@blink/shared";
import { BlocTitre, Classement, Colonnes, ListeJoueurs, Minuteur, type JoueurAffiche } from "../../composants";
import { insecables, nombre, pluriel, signe } from "../../lib/format";
import { useFractionRestante } from "../../lib/horloge";
import type { PropsMiniJeuTele } from "../types";
import { lireVue } from "../vue";
import { DessinChoix, DessinCloche, DessinCoffre } from "./dessins";
import { clochesLevees, coupDe, enumerer, ISSUES, ordreDesCloches, promesseDe, titreVerdict, type VueJeuTele } from "./logique";
import "./tele-pomme.css";

type JoueurDe = (id: IdJoueur) => JoueurAffiche & { id: string };
type LigneTele = { statut?: string; valeur?: ReactNode; accent?: "aucun" | "partiel" | "fait" };

export function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTelePomme>(vue, ["intro", "jeu", "resultats"]);
  const joueurDe: JoueurDe = (id) => etat.joueurs.find((j) => j.id === id) ?? { id, pseudo: "Quelqu’un", astre: "caillou", couleur: "lune" };
  if (!v || v.etape === "intro") {
    return (
      <ul className="pom-tele-intro">
        {ISSUES.map(({ mains, quand, alors }) => (
          <li key={quand}>
            <span className="pom-tele-intro__mains">{mains.map((quoi, i) => <DessinChoix key={i} quoi={quoi} />)}</span>
            <span><b>{quand}</b><br />{alors}</span>
          </li>
        ))}
      </ul>
    );
  }
  if (v.etape === "resultats") {
    return (
      <Classement
        variante="ecran"
        unite="pièces"
        issue={v.issue}
        lignes={v.classement.map((c) => ({ joueur: joueurDe(c.joueurId), detail: `${pluriel(c.rafles, "rafle", "rafles")}, ${pluriel(c.mensonges, "mensonge", "mensonges")}`, valeur: c.pieces }))}
      />
    );
  }
  if (v.mode === "revelation") return <TeleCloches key={v.manche.numero} v={v} joueurDe={joueurDe} maintenant={maintenant} />;
  return <TeleTable v={v} joueurDe={joueurDe} maintenant={maintenant} />;
}

/** Les joueurs, coffre par coffre : à deux, chaque paire a son cadre et son nombre de pièces. */
function TeleCoffres({ v, joueurDe, etiquette, ligneDe }: { v: VueJeuTele; joueurDe: JoueurDe; etiquette: string; ligneDe: (id: IdJoueur) => LigneTele }) {
  const lignes = (ids: readonly IdJoueur[]) => ids.map((id) => ({ joueur: joueurDe(id), ...ligneDe(id) }));
  if (v.manche.format === "table") return <ListeJoueurs etiquette={etiquette} lignes={lignes(v.joueurs.map((j) => j.joueurId))} />;
  return (
    <div className="pom-tele-coffres">
      {v.groupes.map((g) => (
        <div key={g.membres.join()} className="pom-tele-coffre">
          <ListeJoueurs variante="compacte" etiquette={`${etiquette}, coffre de ${enumerer(g.membres.map((id) => joueurDe(id).pseudo))}`} lignes={lignes(g.membres)} />
          <p className="pom-tele-coffre__pieces"><DessinCoffre /><b>{g.coffre}</b></p>
        </div>
      ))}
    </div>
  );
}

/** Annonce, parole, choix et bilan. */
function TeleTable({ v, joueurDe, maintenant }: { v: VueJeuTele; joueurDe: JoueurDe; maintenant: () => number }) {
  const { manche, mode } = v;
  const coup = coupDe(manche);
  const minutee = mode === "parole" || mode === "choix";
  const nomDe = (id: IdJoueur) => joueurDe(id).pseudo;
  const ligneDe = (id: IdJoueur): LigneTele => {
    if (mode === "annonce") return { valeur: nombre(v.joueurs.find((j) => j.joueurId === id)?.pieces ?? 0) };
    if (mode === "bilan") {
      const d = ordreDesCloches(v.verdicts).find((x) => x.joueurId === id);
      return d ? { statut: d.tenue === false ? "a menti" : d.choix === "rafle" ? "a raflé" : "a partagé", valeur: d.gain > 0 ? signe(d.gain) : 0, accent: d.gain > 0 ? "partiel" : "aucun" } : {};
    }
    const promesse = v.promesses.find((p) => p.joueurId === id)?.promesse;
    return { statut: promesse && promesseDe(promesse).annonce, accent: mode === "choix" && v.ontChoisi.includes(id) ? "fait" : "aucun" };
  };
  return (
    <Colonnes
      gauche={
        <div className="pom-tele-table">
          <BlocTitre surtitre={[manche.titre, coup?.nom.toLowerCase()].filter(Boolean).join(", ")} titre={titreDe(v, nomDe)} media={<span className={`pom-tele-image ${minutee ? "pom-tele-image--minutee" : ""}`}>{mode === "choix" ? <DessinCloche /> : <DessinCoffre />}</span>} sousTitre={insecables(mode === "annonce" && coup ? coup.texte : v.phrase)} />
          {minutee && <Minuteur finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}
        </div>
      }
      droite={<TeleCoffres v={v} joueurDe={joueurDe} ligneDe={ligneDe} etiquette={mode === "annonce" ? "Pièces" : mode === "bilan" ? "Gains" : "Promesses"} />}
    />
  );
}

function titreDe(v: VueJeuTele, nomDe: (id: IdJoueur) => string): string {
  if (v.mode === "choix") return v.fuite === null ? "Partager ou rafler\u00a0?" : `${pluriel(v.fuite, "main vise", "mains visent")} le coffre`;
  if (v.mode === "parole") return "Promettez ce que vous voulez";
  if (v.mode === "annonce") return v.manche.format === "duo" ? "Face à face" : `${pluriel(v.groupes[0]?.coffre ?? 0, "pièce", "pièces")} dans le coffre`;
  const [premier] = v.verdicts;
  if (v.verdicts.length === 1 && premier) return titreVerdict(premier, nomDe);
  const partages = v.verdicts.filter((x) => x.issue === "partage").length;
  return partages === 0 ? "Aucun coffre partagé" : `${pluriel(partages, "coffre partagé", "coffres partagés")} sur ${v.verdicts.length}`;
}

const CHOIX_LEVE: Record<ChoixPomme, string> = { partage: "partage", rafle: "rafle" };

/** Révélation : une cloche après l’autre, à l’heure du serveur. */
function TeleCloches({ v, joueurDe, maintenant }: { v: VueJeuTele; joueurDe: JoueurDe; maintenant: () => number }) {
  const cloches = ordreDesCloches(v.verdicts);
  const levees = clochesLevees(cloches.length, useFractionRestante(v.finA, v.dureeMs, maintenant), v.dureeMs);
  const vues = cloches.slice(0, levees);
  const derniere = vues.at(-1);
  const ligneDe = (id: IdJoueur): LigneTele => {
    const d = vues.find((x) => x.joueurId === id);
    return d ? { statut: CHOIX_LEVE[d.choix], valeur: <span className="pom-tele-signe"><DessinChoix quoi={d.choix} /></span>, accent: d === derniere ? "fait" : "partiel" } : { valeur: <span className="pom-tele-signe"><DessinCloche /></span> };
  };
  return (
    <Colonnes
      gauche={
        <div className="pom-tele-table">
          <BlocTitre
            surtitre={v.manche.titre}
            titre={derniere ? `${joueurDe(derniere.joueurId).pseudo} ${CHOIX_LEVE[derniere.choix]}` : "Les cloches se lèvent"}
            media={<span className="pom-tele-image" key={levees}>{derniere ? <DessinChoix quoi={derniere.choix} /> : <DessinCloche />}</span>}
            sousTitre={derniere?.tenue === false ? "Promesse rompue." : derniere?.tenue ? "Promesse tenue." : undefined}
          />
        </div>
      }
      droite={<TeleCoffres v={v} joueurDe={joueurDe} ligneDe={ligneDe} etiquette="Choix dévoilés" />}
    />
  );
}

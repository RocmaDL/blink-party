"use client";

// Vue de secours de la télé : la table de la roulette sans Godot. En temps normal, le moteur du plateau joue la scène en 3D et
// cette vue ne sert qu’à l’intro et au classement final. Godot absent ou en panne, elle suffit pour suivre et jouer.

import type { ReactNode } from "react";
import type { GadgetRoulette, JoueurRoulette, VueTeleRoulette } from "@blink/shared";
import { BlocTitre, Classement, Colonnes, Ligne, Minuteur, PionJoueur, type JoueurAffiche } from "../../composants";
import { insecables, pluriel, signe } from "../../lib/format";
import type { PropsMiniJeuTele } from "../types";
import { lireVue } from "../vue";
import { DessinCanon, DessinGadget, DessinProjectile, ViesTarte } from "./dessins";
import { GADGETS } from "./logique";
import "./tele-tartes.css";

type VueJeuTele = Extract<VueTeleRoulette, { etape: "jeu" }>;
type JoueurDe = (id: string) => JoueurAffiche & { id: string };

export function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTeleRoulette>(vue, ["intro", "jeu", "manche", "resultats"]);
  const joueurDe: JoueurDe = (id) => etat.joueurs.find((j) => j.id === id) ?? { id, pseudo: "Quelqu’un", astre: "caillou", couleur: "lune" };

  if (!v || v.etape === "intro") {
    return (
      <div className="rlt-tele-intro" aria-hidden="true">
        <DessinProjectile quoi="tarte" />
        <DessinCanon />
        <DessinProjectile quoi="confettis" />
      </div>
    );
  }
  if (v.etape === "resultats") {
    return (
      <Classement
        variante="ecran"
        unite="pts"
        issue={v.issue}
        lignes={v.classement.map((c) => ({ joueur: joueurDe(c.joueurId), detail: `${pluriel(c.tartesDonnees, "donnée", "données")}, ${pluriel(c.tartesRecues, "reçue", "reçues")}`, valeur: c.points }))}
        note="Tartes données et reçues"
      />
    );
  }
  if (v.etape === "manche") {
    const gains = new Map(v.gains.map((g) => [g.joueurId, g.gain]));
    return (
      <Colonnes
        variante="large"
        gauche={<BlocTitre variante="reponse" surtitre={v.manche.titre} media={<span className="rlt-tele-image"><DessinProjectile quoi="tarte" /></span>} titre={`${entier(joueurDe(v.gagnantId).pseudo)} reste à table`} sousTitre={v.derniere ? "Place aux résultats." : "On nettoie, et on recommence."} />}
        droite={<Table etiquette="Points de la manche" lignes={v.joueurs.map((j) => ({ joueur: joueurDe(j.joueurId), detail: `${signe(gains.get(j.joueurId) ?? 0)} cette manche`, fin: <b className="rlt-tele-points">{j.points}</b>, enVue: j.joueurId === v.gagnantId }))} />}
      />
    );
  }
  return <TeleTable v={v} joueurDe={joueurDe} maintenant={maintenant} />;
}

interface LigneTable {
  joueur: JoueurAffiche;
  /** Ce qu’il fait à cet instant, sous son pseudo. */
  detail?: string;
  fin: ReactNode;
  /** C’est lui qu’on regarde : bordure claire et coche. */
  enVue: boolean;
}

/** Les joueurs, à droite. L’état passe sous le pseudo : sur une seule ligne, un pseudo de 12 caractères, un état et trois vies ne tiennent pas. */
function Table({ etiquette, lignes }: { etiquette: string; lignes: LigneTable[] }) {
  return (
    <ul className={`rlt-tele-liste ${lignes.length <= 4 ? "rlt-tele-liste--grande" : ""}`} aria-label={etiquette}>
      {lignes.map(({ joueur, detail, fin, enVue }, i) => (
        <li key={joueur.id ?? joueur.pseudo}>
          <Ligne
            accent={enVue ? "fait" : "aucun"}
            debut={<span aria-hidden="true"><PionJoueur joueur={joueur} taille={lignes.length <= 4 ? 112 : 64} coche={enVue} delai={(i * 0.3) % 1} /></span>}
            titre={joueur.pseudo}
            detail={detail && <span className="rlt-tele-etat">{detail}</span>}
            fin={fin}
          />
        </li>
      ))}
    </ul>
  );
}

/** Une ligne par joueur : ses vies, et ce qu’il fait à cet instant. */
function statutDe(j: JoueurRoulette, v: VueJeuTele): Pick<LigneTable, "detail" | "enVue"> {
  if ((v.mode === "tir" || v.mode === "verdict") && j.joueurId === v.cibleId) return { detail: "la cible", enVue: true };
  if (j.joueurId === v.actifId) return { detail: "joue", enVue: true };
  if (v.mode === "choix" && v.parieurs.includes(j.joueurId)) return { detail: "a parié", enVue: false };
  if (j.vies <= 0) return { detail: j.serie === null ? "hors jeu" : pluriel(j.serie, "pari juste", "paris justes"), enVue: false };
  return { detail: j.ficele ? "ficelle" : undefined, enVue: false };
}

function TeleTable({ v, joueurDe, maintenant }: { v: VueJeuTele; joueurDe: JoueurDe; maintenant: () => number }) {
  return (
    <Colonnes
      variante="large"
      gauche={
        <div className="rlt-tele-table" key={`${v.mode}-${v.coup}`}>
          <BlocTitre surtitre={v.manche.titre} titre={titreDe(v, joueurDe)} media={<span className="rlt-tele-image">{imageDe(v)}</span>} sousTitre={insecables(v.phrase)} />
          {v.mode === "choix" ? <Minuteur finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} /> : null}
          <p className="rlt-tele-reste">{v.restants > 0 ? `${pluriel(v.restants, "projectile", "projectiles")} dans le canon` : "Le canon est vide"}{v.doubleCreme ? ". Double crème\u00a0: deux vies." : ""}</p>
        </div>
      }
      droite={
        <Table
          etiquette="Vies"
          lignes={v.joueurs.map((j) => ({ joueur: joueurDe(j.joueurId), ...statutDe(j, v), fin: <ViesTarte vies={j.vies} viesMax={j.viesMax} className="rlt-vies--tele" /> }))}
        />
      }
    />
  );
}

const nomGadget = (g: GadgetRoulette) => GADGETS[g].nom;

/** Un pseudo composé ne se coupe pas au trait d’union dans un titre, sauf s’il dépasse à lui seul la largeur. */
const entier = (pseudo: string) => pseudo.replace(/-/g, "-\u2060");

function titreDe(v: VueJeuTele, joueurDe: JoueurDe): ReactNode {
  const actif = entier(joueurDe(v.actifId).pseudo);
  const cible = v.cibleId ? entier(joueurDe(v.cibleId).pseudo) : null;
  if (v.mode === "charge" && v.charge) return <>{pluriel(v.charge.tartes, "tarte", "tartes")}, <span className="rlt-tele-uni">{`${v.charge.confettis} confettis`}</span></>;
  if (v.mode === "gadget" && v.gadget) return `${actif}\u00a0: ${nomGadget(v.gadget.type).toLowerCase()}`;
  if (v.mode === "tir") return cible === null ? "Le canon tourne" : v.cibleId === v.actifId ? `${actif} se vise` : `${actif} vise ${cible}`;
  if (v.mode === "verdict" && v.verdict) return v.verdict.projectile === "tarte" ? `Splatch\u00a0! ${cible ?? ""}`.trim() : "Des confettis";
  return `${actif} choisit`;
}

function imageDe(v: VueJeuTele): ReactNode {
  if (v.mode === "charge" && v.charge) {
    return (
      <span className="rlt-tele-charge">
        {Array.from({ length: v.charge.tartes }, (_, i) => <DessinProjectile key={`t${i}`} quoi="tarte" />)}
        {Array.from({ length: v.charge.confettis }, (_, i) => <DessinProjectile key={`c${i}`} quoi="confettis" />)}
      </span>
    );
  }
  if (v.mode === "gadget" && v.gadget) return v.gadget.montre ? <DessinProjectile quoi={v.gadget.montre} /> : <DessinGadget quoi={v.gadget.type} />;
  if (v.mode === "verdict" && v.verdict) return <DessinProjectile quoi={v.verdict.projectile} />;
  return <DessinCanon />;
}

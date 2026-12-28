"use client";

// Vue de secours de la télé : la table de la roulette sans Godot. En temps normal, le moteur du plateau joue la scène en 3D et
// cette vue ne sert qu’à l’intro et au classement final. Godot absent ou en panne, elle suffit pour suivre et jouer.
// La voix off est dans voix.ts : c’est la page qui la dit.

import type { ReactNode } from "react";
import type { GadgetRoulette, JoueurRoulette, VueTeleRoulette } from "@blink/shared";
import { BandeauTour, BlocTitre, Classement, Colonnes, ListeJoueurs, Minuteur, type JoueurAffiche } from "../../composants";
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
      <Table
        joueurDe={joueurDe} joueurs={v.joueurs} etiquette="Points de la manche"
        bandeau={<BandeauTour variante="attente" consigne="Fin de la manche" />}
        image={<DessinProjectile quoi="tarte" />} surtitre={v.manche.titre} titre={`${entier(joueurDe(v.gagnantId).pseudo)} gagne la manche`}
        sousTitre={v.derniere ? "Place aux résultats." : "Tout le monde revient, et tout compte double."}
        ligneDe={(j) => ({ statut: signe(gains.get(j.joueurId) ?? 0), valeur: pluriel(j.points, "pt", "pts"), accent: j.joueurId === v.gagnantId ? "fait" : "aucun" })}
      />
    );
  }
  return (
    <Table
      joueurDe={joueurDe} joueurs={v.joueurs} etiquette="Vies" bandeau={bandeauDe(v, joueurDe)}
      cle={`${v.mode}-${v.coup}`} image={imageDe(v)} surtitre={v.manche.titre} titre={titreDe(v, joueurDe)} sousTitre={v.phrase}
      ligneDe={(j) => ({ ...statutDe(j, v), valeur: <ViesTarte vies={j.vies} viesMax={j.viesMax} className={v.joueurs.length > 6 ? "rlt-vies--tele rlt-vies--serrees" : "rlt-vies--tele"} /> })}
    >
      {v.mode === "choix" ? <Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} /> : null}
      {v.mode !== "charge" && v.mode !== "choix" ? <p className="rlt-tele-reste">{resteDe(v)}</p> : null}
      {v.doubleCreme ? <p className="rlt-tele-reste">Double crème{"\u00a0"}: deux vies d’un coup.</p> : null}
    </Table>
  );
}

type LigneTele = { statut?: string; valeur?: ReactNode; accent?: "aucun" | "partiel" | "fait" };

/** Le bandeau du tour, puis le sujet à gauche et les joueurs à droite. À sept ou huit, leurs lignes se serrent. */
function Table({ joueurDe, joueurs, etiquette, bandeau, cle, image, surtitre, titre, sousTitre, ligneDe, children }: {
  joueurDe: JoueurDe;
  joueurs: JoueurRoulette[];
  etiquette: string;
  bandeau: ReactNode;
  cle?: string;
  image: ReactNode;
  surtitre: string;
  titre: ReactNode;
  sousTitre: string;
  ligneDe: (j: JoueurRoulette) => LigneTele;
  children?: ReactNode;
}) {
  return (
    <div className="rlt-tele">
      {bandeau}
      <Colonnes
        variante="large"
        gauche={
          <div className="rlt-tele-table" key={cle}>
            <BlocTitre surtitre={surtitre} titre={titre} media={<span className="rlt-tele-image">{image}</span>} sousTitre={insecables(sousTitre)} />
            {children}
          </div>
        }
        droite={<ListeJoueurs chargee variante={joueurs.length > 6 ? "compacte" : "cartes"} etiquette={etiquette} lignes={joueurs.map((j) => ({ joueur: joueurDe(j.joueurId), ...ligneDe(j) }))} />}
      />
    </div>
  );
}

/** À qui de jouer, et sur qui il tire. Une fois sa cible choisie, en secret, on n’attend plus que les paris. */
function bandeauDe(v: VueJeuTele, joueurDe: JoueurDe): ReactNode {
  if (v.mode === "charge") return <BandeauTour variante="attente" consigne="On charge le canon" />;
  if (v.mode === "choix" && v.cibleChoisie) return <BandeauTour variante="tous" repondu={v.parieurs.length} attendus={v.attendus} consigne="Derniers paris" />;
  return <BandeauTour joueur={joueurDe(v.actifId)} consigne={consigneDe(v, joueurDe)} />;
}

function consigneDe(v: VueJeuTele, joueurDe: JoueurDe): string {
  if (v.mode === "gadget" && v.gadget) return nomGadget(v.gadget.type);
  if (v.mode === "choix" || v.cibleId === null) return "Choisit sa cible";
  return v.cibleId === v.actifId ? "Se vise" : `Vise ${joueurDe(v.cibleId).pseudo}`;
}

/** Une ligne par joueur : ses vies, et ce qu’il fait à cet instant. */
function statutDe(j: JoueurRoulette, v: VueJeuTele): LigneTele {
  if ((v.mode === "tir" || v.mode === "verdict") && j.joueurId === v.cibleId) return { statut: "la cible", accent: "fait" };
  if (j.joueurId === v.actifId) return { statut: "tire", accent: "fait" };
  if (v.mode === "choix" && v.parieurs.includes(j.joueurId)) return { statut: "a parié" };
  if (j.vies <= 0) return { statut: j.serie === null ? "hors jeu" : pluriel(j.serie, "pari juste", "paris justes") };
  return { statut: j.ficele ? "ficelle" : undefined };
}

const nomGadget = (g: GadgetRoulette) => GADGETS[g].nom;

/** Un pseudo composé ne se coupe pas au trait d’union dans un titre, sauf s’il dépasse à lui seul la largeur. */
const entier = (pseudo: string) => pseudo.replace(/-/g, "-\u2060");

/** Ce qui reste, sans dire quoi : à chacun de compter les tartes. */
const resteDe = (v: VueJeuTele): string => (v.restants > 0 ? `${pluriel(v.restants, "projectile", "projectiles")} dans le canon` : "Le canon est vide");

function titreDe(v: VueJeuTele, joueurDe: JoueurDe): ReactNode {
  const cible = v.cibleId ? entier(joueurDe(v.cibleId).pseudo) : null;
  if (v.mode === "charge" && v.charge) return <>{pluriel(v.charge.tartes, "tarte", "tartes")}, <span className="rlt-tele-uni">{`${v.charge.confettis} confettis`}</span></>;
  if (v.mode === "gadget" && v.gadget) return v.gadget.victimeId ? `${nomGadget(v.gadget.type)} pour ${entier(joueurDe(v.gadget.victimeId).pseudo)}` : nomGadget(v.gadget.type);
  if (v.mode === "tir" && cible !== null) return `${entier(joueurDe(v.actifId).pseudo)} ${v.cibleId === v.actifId ? "se vise" : `vise ${cible}`}`;
  if (v.mode === "verdict" && v.verdict) return v.verdict.projectile === "tarte" ? `Splatch\u00a0! ${cible ?? ""}`.trim() : "Des confettis";
  return resteDe(v);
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

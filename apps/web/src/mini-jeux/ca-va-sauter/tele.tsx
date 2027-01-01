"use client";

// « Ça va sauter » à la télé. Celui qui a la bombe la porte sur la tête, immense, au milieu ; les autres font la queue tout autour, et la
// file avance d’un cran à chaque passage : la bombe, ses lettres et le mot tapé restent toujours au même endroit.
// La peur monte par le sol, palier après palier (`data-palier`, `--tension`, puis `--folie` après le point de non-retour). Tout
// s’affole, sauf ce qu’il faut lire : le bandeau et le mot, posés hors de la caméra. L’image se déchire par un filtre, le temps d’une
// panne : exception écrite dans DESIGN.md. Aucune voix pendant ce jeu.

import { useEffect, useState, type CSSProperties } from "react";
import type { JoueurSauter, VueTeleCaVaSauter } from "@blink/shared";
import { BandeauTour, Classement, lettresMoyennes, PionJoueur, type JoueurAffiche } from "../../composants";
import { pluriel } from "../../lib/format";
import { styleJoueur } from "../../telephone/commun";
import type { PropsMiniJeuTele } from "../types";
import { lireVue } from "../vue";
import { Bombe } from "./bombe";
import { Mot } from "./dessins";
import { BORD, cassures, DUEL, dureeDuVol, FIGE_MS, folieDe, gonfle, IMPACT_MS, IMPACTS, impacts, LARGE, MUE_MS, mueDepart, mueSuivante, palierDe, PIEDS, placeCouche, placeDuDuel, placesDeLaFile, PORTEUR, POSEE, puissance, raisonCourte, tailleDesLettres, tailleDuMot, type Place } from "./logique";
import { FiltresPanne, Neige, usePouls } from "./pouls";
import { TeleBrasier, TeleDebris, TeleEnfer } from "./explosion";
import { TeleImpacts } from "./impact";
import { useSonBombe } from "./son-bombe";
import { TeleBandes, TeleDecor, TeleEssaim, TeleGueule, TeleInstruments, TeleParticules, TelePaupieres, TeleVerre } from "./tele-decor";
import "./tele-sauter.css";

type VueJeu = Extract<VueTeleCaVaSauter, { etape: "jeu" }>;

export function Tele({ vue, etat }: PropsMiniJeuTele) {
  const v = lireVue<VueTeleCaVaSauter>(vue, ["intro", "jeu", "resultats"]);
  const joueur = (id: string) => etat.joueurs.find((j) => j.id === id);

  if (!v || v.etape === "intro") {
    const { lettres, mot } = v?.exemple ?? { lettres: "TAB", mot: "TABLEAU" };
    return (
      <div className="cvs-tele-intro">
        <div className="cvs-tele-bombe"><Bombe angle={180} /><p className="cvs-tele-lettres" style={{ ["--taille" as string]: `${tailleDesLettres(lettres)}px` }}>{lettres}</p></div>
        <p className="cvs-tele-intro__mot"><Mot mot={mot} lettres={lettres} /></p>
      </div>
    );
  }

  if (v.etape === "resultats") {
    const froid = v.classement.filter((c) => c.sangFroid > 0).sort((a, b) => b.sangFroid - a.sangFroid)[0];
    // Pas de score : c’est de tenir debout qui classe. Les mots trouvés s’écrivent en petit, sinon on croit qu’ils décident.
    return (
      <Classement
        variante="ecran"
        surtitre={froid && `Sang-froid\u00a0: ${joueur(froid.joueurId)?.pseudo ?? "quelqu’un"}, ${pluriel(froid.sangFroid, "mot trouvé", "mots trouvés")} en pleine panique`}
        issue={v.issue}
        lignes={v.classement.flatMap((c) => {
          const j = joueur(c.joueurId);
          return j ? [{ joueur: j, detail: <>{pluriel(c.mots, "mot", "mots")}{c.plusLong && <span className="sr-only">, le plus long{"\u00a0"}: {c.plusLong}</span>}</> }] : [];
        })}
      />
    );
  }

  // L’essai et le vrai jeu numérotent leurs explosions depuis 1 : sans repère, la première vraie explosion sauterait son image figée.
  return <TeleScene key={v.entrainement ? "essai" : "jeu"} v={v} joueur={joueur} />;
}

/** L’image figée, puis le souffle. `null` hors de l’explosion. */
function useExplosion(n: number | null): "fige" | "souffle" | null {
  const [soufflee, setSoufflee] = useState<number | null>(null);
  useEffect(() => {
    if (n === null) return;
    const id = window.setTimeout(() => setSoufflee(n), FIGE_MS);
    return () => window.clearTimeout(id);
  }, [n]);
  return n === null ? null : soufflee === n ? "souffle" : "fige";
}

/** Le souffle d’un éliminé, une seule fois : ni celui déjà là quand l’écran s’ouvre (pause, télé rechargée), ni celui d’avant une explosion. */
function useVentNeuf(n: number | null, explose: boolean): number | null {
  const [vu, setVu] = useState(n);
  if (explose && vu !== n) setVu(n);
  return explose || n === vu ? null : n;
}

/** Où retombe celui qui vient de sauter : devant la colonne de feu, sous le cri. */
const VICTIME: Place = { x: PORTEUR.x, y: 872, taille: 250 };

function TeleScene({ v, joueur }: { v: VueJeu; joueur: (id: string) => JoueurAffiche | undefined }) {
  const { fait } = v;
  const boum = v.mode === "boum" && fait?.type === "boum" ? fait : null;
  const phase = useExplosion(boum?.n ?? null);
  const souffle = phase === "souffle";
  // Le dernier mot déjà là quand l’écran s’ouvre (pause, télé rechargée) ne vole pas une deuxième fois.
  const [dejaVole] = useState(fait?.n ?? null);
  const vent = useVentNeuf(v.souffle?.n ?? null, phase !== null);
  const { camera, paupieres, neige, battre } = usePouls(phase === "fige");
  useSonBombe(v, battre);

  const enJeu = v.mode !== "depart";
  const palier = enJeu ? palierDe(v.tension) : "calme";
  const grave = (palier === "alerte" || palier === "panique") && !souffle;
  const panique = palier === "panique" && !souffle;

  // Celui qui saute compte encore comme debout le temps de l’explosion : le duel qu’elle crée s’installe après elle.
  const debout = v.joueurs.filter((j) => j.place === null || j.joueurId === boum?.joueurId);
  const duel = debout.length === 2 && !v.entrainement;
  const rang = debout.findIndex((j) => j.joueurId === v.actifId);
  const porteur = enJeu && !duel ? debout[rang] : undefined;
  // Le tour repart de celui qui a la bombe : le suivant est en tête de file.
  const file = [...debout.slice(Math.max(0, rang)), ...debout.slice(0, Math.max(0, rang))].filter((j) => j !== porteur);
  const places = placesDeLaFile(file.length);
  const placer = (j: JoueurSauter): { role: Role; place: Place } => {
    if (souffle && j.joueurId === boum?.joueurId) return { role: "victime", place: VICTIME };
    if (!debout.includes(j)) return { role: "couche", place: placeCouche(v.joueurs.length - (j.place ?? 0), v.joueurs.length) };
    if (duel) return { role: "duel", place: placeDuDuel(j === debout[0]) };
    return j === porteur ? { role: "porteur", place: PORTEUR } : { role: "file", place: places[file.indexOf(j)] ?? PORTEUR };
  };

  // En duel, la bombe reste par terre et se jette vers celui qui l’a : −1 à gauche, 1 à droite.
  const cote = duel && enJeu && rang >= 0 ? (rang ? 1 : -1) : 0;
  const echelle = gonfle(enJeu ? v.tension : 0) * (porteur ? 1 : POSEE);
  const bombe = { x: PORTEUR.x + cote * DUEL.bond, y: porteur ? PIEDS.portee : PIEDS.posee };
  const visage = { x: bombe.x, y: bombe.y - 220 * echelle };

  const actif = v.actifId ? joueur(v.actifId) : undefined;
  // Elle se change sous nos yeux, une fois par bombe (état dérivé, sans effet).
  const [avantMue, setAvantMue] = useState(() => mueDepart(palier));
  const mue = mueSuivante(avantMue, palier);
  if (mue !== avantMue) setAvantMue(mue);

  const sautes = v.joueurs.filter((j) => j.place !== null).length;
  const chocs = v.entrainement ? 0 : impacts(sautes);
  const force = boum ? puissance(v.tension, sautes, v.joueurs.length, v.entrainement) : 0;
  const style = {
    ...(actif && styleJoueur(actif.couleur)),
    ["--tension" as string]: enJeu ? v.tension : 0,
    ["--puissance" as string]: force,
    ["--folie" as string]: enJeu && !souffle ? folieDe(v.tension) : 0,
    ["--vol" as string]: `${dureeDuVol(v.combo)}ms`,
    ["--mue" as string]: `${MUE_MS}ms`,
    ["--choc" as string]: `${IMPACTS.length * IMPACT_MS}ms`,
  } as CSSProperties;

  return (
    <div className={`cvs-tele-scene${phase ? ` cvs-tele-scene--${phase}` : ""}${v.entrainement ? " cvs-tele-scene--essai" : ""}`} data-palier={souffle ? "calme" : palier} style={style}>
      <FiltresPanne />
      <div ref={camera} className="cvs-tele-camera"><div className="cvs-tele-roulis">
      <TeleDecor palier={souffle ? "calme" : palier} />
      {/* Posé dès l’image figée, invisible : la télé prépare ses grands dessins pendant que rien ne bouge. */}
      {phase && <TeleEnfer />}
      {souffle ? <TeleParticules genre="cendres" /> : grave && <TeleParticules genre="braises" />}
      {!souffle && chocs > 0 && <TeleVerre nombre={chocs} use />}

      <div className="cvs-tele-rafale">
        <ul className="cvs-tele-table" aria-label="Joueurs">
          {v.joueurs.map((j, i) => {
            const affiche = joueur(j.joueurId);
            if (!affiche) return null;
            const tient = enJeu && !souffle && j.joueurId === v.actifId;
            return <TeleJoueur key={j.joueurId} affiche={affiche} {...placer(j)} visage={visage} tient={tient} sue={grave && (tient || j === file[0])} souffle={vent !== null && v.souffle?.joueurId === j.joueurId ? vent : null} delai={(i * 0.37) % 1} />;
          })}
        </ul>
      </div>
      {grave && porteur && <TeleEssaim tension={v.tension} />}

      <TelePaupieres boite={paupieres} />
      {panique && <TeleGueule />}

      {!souffle && (
        <div className="cvs-tele-centre" style={{ transform: `translate(${bombe.x}px, ${bombe.y}px)` }}>
          {/* Deux noms pour la même animation : elle se rejoue à chaque passage sans recréer la bombe. */}
          <div className={v.mode !== "tour" ? "cvs-tele-saut" : v.tour % 2 ? "cvs-tele-saut cvs-tele-saut--a" : "cvs-tele-saut cvs-tele-saut--b"}>
            <div className={mue.mue ? "cvs-tele-mise cvs-tele-mise--avant" : "cvs-tele-mise"}><div className="cvs-tele-bombe" style={{ transform: `scale(${echelle})` }}>
              {panique && <><div className="cvs-tele-spectre cvs-tele-spectre--a"><Bombe angle={0} spectre="var(--c-lampe)" /></div><div className="cvs-tele-spectre cvs-tele-spectre--b"><Bombe angle={0} spectre="var(--c-citerne)" /></div></>}
              <div className="cvs-tele-frisson">
                {grave && <TeleInstruments tension={v.tension} />}
                <Bombe angle={enJeu ? cote * 90 || 180 : null} palier={palier} fentes={enJeu ? cassures(v.tension) : 0} mue={mue.mue} />
              </div>
              <p className="cvs-tele-lettres" style={{ ["--taille" as string]: enJeu ? `${tailleDesLettres(v.lettres)}px` : "92px" }}>{enJeu ? v.lettres : v.duel ? "Duel" : "Prêts\u00a0?"}</p>
            </div></div>
          </div>
        </div>
      )}

      <TeleVent />
      {phase && <TeleBrasier />}
      {souffle && <TeleDebris force={force} />}
      <Neige toile={neige} />
      </div></div>
      {/* Les fentes sont dans la vitre : l’image tremble derrière, pas elles. */}
      {souffle && <TeleVerre nombre={Math.max(2, chocs)} />}

      {phase && <TeleImpacts />}
      {grave && !v.entrainement && <TeleBandes />}
      <TeleMot v={v} souffle={souffle} />
      {v.combo > 1 && v.mode === "tour" && <p key={`combo-${v.combo}`} className="cvs-tele-combo" data-fort={v.combo >= 5 || undefined}>{`×${v.combo}\u00a0!`}</p>}
      {fait?.type === "valide" && fait.n !== dejaVole && v.mode === "tour" && (
        <p key={`vol-${fait.n}`} className="cvs-tele-vol" aria-hidden="true" style={{ ["--taille" as string]: `${tailleDuMot(fait.mot.length)}px` }}><Mot mot={fait.mot} lettres="" /></p>
      )}
      {souffle && <p className="cvs-tele-cri">Boum{"\u00a0"}!</p>}

      <div className={souffle ? "cvs-tele-bandeau cvs-tele-bandeau--saute" : "cvs-tele-bandeau"}>
        {souffle ? <BandeauTour variante="attente" consigne={`${actif?.pseudo ?? "Quelqu’un"} a sauté\u00a0!`} /> : <BandeauTour joueur={actif} />}
        {v.entrainement && <p className="sr-only">{souffle ? "Pour de faux, tout le monde va bien." : "Essai, pour de faux."}</p>}
      </div>
    </div>
  );
}

// ---------- Le mot, toujours à la même place ----------

function TeleMot({ v, souffle }: { v: VueJeu; souffle: boolean }) {
  const { fait } = v;
  if (v.mode === "depart") return <p className="sr-only">{v.entrainement ? "Un mot chacun, et personne n’est éliminé." : v.duel ? "Plus que deux. Respirez." : "Une seule vie. Le dernier debout gagne."}</p>;
  if (souffle) {
    return fait?.type === "boum" && fait.exemple ? (
      <div className="cvs-tele-mot cvs-tele-mot--exemple" style={{ ["--taille" as string]: `${Math.min(56, tailleDuMot(fait.exemple.length))}px` }}>
        <p>On pouvait dire</p>
        <p className="cvs-tele-frappe"><Mot mot={fait.exemple} lettres={v.lettres} /></p>
      </div>
    ) : null;
  }
  const refus = v.mode === "tour" && fait?.type === "refus" && fait.joueurId === v.actifId && (v.frappe === fait.mot || v.frappe === "") ? fait : null;
  const mot = v.frappe || refus?.mot || "";
  const passe = v.mode === "tour" && fait?.type === "passe" && !mot ? fait : null;
  const ouf = v.mode === "tour" && fait?.type === "valide" && fait.inExtremis && !mot ? fait : null;
  return (
    <div className="cvs-tele-mot" style={{ ["--taille" as string]: `${tailleDuMot(mot.length)}px` }}>
      {mot ? (
        <p key={refus?.n ?? "frappe"} className={refus ? "cvs-tele-frappe cvs-tele-frappe--refus" : "cvs-tele-frappe"}><Mot mot={mot} lettres={v.lettres} /></p>
      ) : (
        <p className={v.entrainement ? "cvs-tele-mot__consigne" : "sr-only"}>Un mot avec {v.lettres}</p>
      )}
      {!refus && (mot || !v.entrainement) && <i className="cvs-tele-curseur" aria-hidden="true" />}
      {refus && <p key={`r${refus.n}`} className="cvs-tele-onglet cvs-tele-onglet--refus">{raisonCourte(refus.raison, refus.lettres)}</p>}
      {passe && <p key={`p${passe.n}`} className="cvs-tele-onglet">{passe.pourquoi === "temps" ? `On pouvait dire ${passe.exemple}` : "Joueur parti, la bombe passe"}</p>}
      {ouf && <p key={`o${ouf.n}`} className="cvs-tele-onglet">In extremis{"\u00a0"}!</p>}
    </div>
  );
}

/** Le souffle d’un éliminé : trois traits de vent, invisibles tant que rien ne souffle (pouls.tsx). */
function TeleVent() {
  return (
    <svg className="cvs-tele-vent" viewBox="0 0 1728 520" fill="none" stroke="var(--papier)" strokeWidth="14" strokeLinecap="round" aria-hidden="true">
      <path d="M40 120H820c90 0 100-104 20-104-60 0-70 74-14 78" />
      <path d="M220 262H1240c100 0 112 116 24 116-66 0-76-80-14-86" />
      <path d="M90 420H700c70 0 80 76 18 76-44 0-52-50-14-56" />
    </svg>
  );
}

// ---------- Les joueurs ----------

/** Dans la file, la bombe sur la tête, face à face, couché dans sa suie, ou noirci devant la colonne de feu. */
type Role = "file" | "porteur" | "duel" | "couche" | "victime";

/** Côté du pion avant agrandissement, en pixels : le même que `--pion` dans la feuille de style. */
const PION = 200;

interface PropsTeleJoueur {
  affiche: JoueurAffiche;
  role: Role;
  place: Place;
  /** Le visage de la bombe : on la suit des yeux, on s’en écarte. */
  visage: { x: number; y: number };
  /** Il a la bombe. */
  tient: boolean;
  /** Il a peur : la bombe est chez lui, ou il est le prochain. */
  sue: boolean;
  /** Le numéro de son souffle, si c’est lui qui vient de souffler : il gonfle les joues. */
  souffle: number | null;
  delai: number;
}

function TeleJoueur({ affiche, role, place, visage, tient, sue, souffle, delai }: PropsTeleJoueur) {
  const suie = role === "couche" || role === "victime";
  const penche = role === "couche" ? (place.x < LARGE / 2 ? -84 : 84) : 0;
  const a = (penche * Math.PI) / 180;
  const [dx, dy] = [visage.x - place.x, visage.y - place.y + place.taille / 2];
  const loin = Math.hypot(dx, dy) || 1;
  const style = {
    transform: `translate(clamp(${Math.min(BORD, place.x)}px, ${place.x}px - var(--vx) * var(--recul) * 34px, ${Math.max(LARGE - BORD, place.x)}px), ${place.y}px)`,
    ["--ech" as string]: (place.taille / PION) * (role === "duel" && tient && sue ? 1.1 : 1),
    ["--penche" as string]: `${penche}deg`,
    // Sens de la bombe, vu d’ici : les pupilles y vont, le corps s’en écarte. Couché, on la cherche encore des yeux.
    ["--vx" as string]: ((dx * Math.cos(a) + dy * Math.sin(a)) / loin).toFixed(2),
    ["--vy" as string]: ((dy * Math.cos(a) - dx * Math.sin(a)) / loin).toFixed(2),
  } as CSSProperties;
  return (
    <li className={`cvs-tele-joueur cvs-tele-joueur--${role}${tient ? " cvs-tele-joueur--actif" : ""}`} style={style}>
      <span className="cvs-tele-joueur__pion">
        <span key={souffle ?? 0} className={souffle === null ? "cvs-tele-joueur__corps" : "cvs-tele-joueur__corps cvs-tele-joueur__corps--souffle"}>
          <span className={suie ? "cvs-tele-joueur__frisson cvs-tele-joueur__frisson--suie" : "cvs-tele-joueur__frisson"}>
            <PionJoueur joueur={affiche} delai={delai} statut={role === "couche" ? "hors jeu" : undefined} />
          </span>
        </span>
        {sue && (
          <svg className="cvs-tele-sueur" viewBox="0 0 100 100" fill="var(--j-ciel)" stroke="var(--c-nuit)" strokeWidth="2.5" aria-hidden="true">
            <path d="M8 18c-5 9-7 13-7 17a7 7 0 0 0 14 0c0-4-2-8-7-17ZM92 10c-5 9-7 13-7 17a7 7 0 0 0 14 0c0-4-2-8-7-17Z" />
          </svg>
        )}
        {role === "victime" && <span className="cvs-tele-fumee" aria-hidden="true"><i /><i /><i /></span>}
      </span>
      {(role === "file" || role === "duel") && <span className="cvs-tele-joueur__nom" aria-hidden="true" style={{ ["--m" as string]: lettresMoyennes(affiche.pseudo) }}>{affiche.pseudo}</span>}
    </li>
  );
}

"use client";

// « Ça va sauter » à la télé : la bombe au centre, les joueurs en cercle, le mot tapé en direct dans un cartouche qui ne bouge pas.
// Tout s’affole avec la tension (`data-palier`, `--tension`, puis `--folie` après le point de non-retour), sauf ce qu’il faut lire :
// le bandeau, les lettres, le mot, posés hors de la caméra. Texte de 36 px au moins. L’image se déchire par un filtre, le temps
// d’une panne : exception écrite dans DESIGN.md. Aucune voix pendant ce jeu.

import { useEffect, useState, type CSSProperties } from "react";
import type { JoueurSauter, VueTeleCaVaSauter } from "@blink/shared";
import { BandeauTour, Classement, PionJoueur, type JoueurAffiche } from "../../composants";
import { pluriel, rangOrdinal } from "../../lib/format";
import type { PropsMiniJeuTele } from "../types";
import { lireVue } from "../vue";
import { Bombe } from "./bombe";
import { Mot } from "./dessins";
import { angleSuivant, BOMBE, bondVers, cassures, DUEL, dureeDuVol, FIGE_MS, folieDe, gonfle, grosPlan, impacts, palierDe, placesDuCercle, placesDuDuel, puissance, raisonCourte, rayonAiguille, tailleDesLettres, tailleDuMot, type Palier, type Place } from "./logique";
import { FiltresPanne, Neige, usePouls } from "./pouls";
import { TeleBrasier, TeleDebris, TeleEnfer } from "./explosion";
import { useSonBombe } from "./son-bombe";
import { TeleAlerte, TeleDecor, TeleEssaim, TeleGueule, TeleInstruments, TeleParticules, TeleVerre } from "./tele-decor";
import "./tele-sauter.css";

type VueJeu = Extract<VueTeleCaVaSauter, { etape: "jeu" }>;

export function Tele({ vue, etat }: PropsMiniJeuTele) {
  const v = lireVue<VueTeleCaVaSauter>(vue, ["intro", "jeu", "resultats"]);
  const joueur = (id: string) => etat.joueurs.find((j) => j.id === id);

  if (!v || v.etape === "intro") {
    const { lettres, mot } = v?.exemple ?? { lettres: "TAB", mot: "TABLEAU" };
    return (
      <div className="cvs-tele-intro">
        <div className="cvs-tele-bombe"><Bombe angle={90} /><p className="cvs-tele-lettres" style={{ ["--taille" as string]: `${tailleDesLettres(lettres)}px` }}>{lettres}</p></div>
        <p className="cvs-tele-intro__mot"><Mot mot={mot} lettres={lettres} /></p>
      </div>
    );
  }

  if (v.etape === "resultats") {
    const rien = { joueurId: "", mots: 0, plusLong: "", sangFroid: 0 };
    const froid = v.classement.reduce((a, b) => (b.sangFroid > a.sangFroid ? b : a), rien);
    const long = v.classement.reduce((a, b) => (b.plusLong.length > a.plusLong.length ? b : a), rien);
    const par = (id: string) => joueur(id)?.pseudo ?? "quelqu’un";
    return (
      <Classement
        variante="ecran"
        surtitre={froid.sangFroid > 0 ? `Sang-froid\u00a0: ${par(froid.joueurId)}, ${pluriel(froid.sangFroid, "mot trouvé", "mots trouvés")} en pleine panique` : long.plusLong && `Mot le plus long\u00a0: ${long.plusLong}, par ${par(long.joueurId)}`}
        issue={v.issue}
        lignes={v.classement.flatMap((c) => {
          const j = joueur(c.joueurId);
          return j ? [{ joueur: j, detail: c.plusLong, valeur: pluriel(c.mots, "mot", "mots") }] : [];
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

/** La victime vient au milieu, devant la colonne de feu ; celui qui était assis là se pousse. */
const VICTIME: Place = { x: 864, y: 824, angle: 180 };
const POUSSE = 340;
const PION_VICTIME = 200;

function TeleScene({ v, joueur }: { v: VueJeu; joueur: (id: string) => JoueurAffiche | undefined }) {
  const { fait } = v;
  const boum = v.mode === "boum" && fait?.type === "boum" ? fait : null;
  const phase = useExplosion(boum?.n ?? null);
  const souffle = phase === "souffle";
  // Le dernier mot déjà là quand l’écran s’ouvre (pause, télé rechargée) ne vole pas une deuxième fois.
  const [dejaVole] = useState(fait?.n ?? null);
  const vent = useVentNeuf(v.souffle?.n ?? null, phase !== null);
  const palier = palierDe(v.tension);
  const { camera, tunnel, noir, neige, battre } = usePouls();
  useSonBombe(v, battre);

  const cercle = placesDuCercle(v.joueurs.length);
  const debout = v.joueurs.flatMap((j, i) => (j.place === null || j.joueurId === boum?.joueurId ? [i] : []));
  // Le duel s’installe après l’explosion qui l’a créé, pas pendant.
  const duel = debout.length === 2 && !v.entrainement;
  const places = duel ? placesDuDuel(cercle, debout as [number, number]) : cercle;
  const chez = places[v.joueurs.findIndex((j) => j.joueurId === v.actifId)];
  const enJeu = v.mode !== "depart";
  // L’aiguille tourne toujours dans le sens du jeu : son angle s’accumule d’un passage à l’autre (état dérivé, sans effet).
  const [aiguille, setAiguille] = useState(chez?.angle ?? 0);
  const voulu = chez ? angleSuivant(aiguille, chez.angle) : aiguille;
  if (voulu !== aiguille) setAiguille(voulu);

  const bond = !enJeu || !chez ? { x: 0, y: 0 } : duel ? { x: Math.sign(chez.x - BOMBE.x) * DUEL.bond, y: 0 } : bondVers(chez);
  const bombe = { x: BOMBE.x + bond.x, y: BOMBE.y + bond.y };
  const actif = v.actifId ? joueur(v.actifId) : undefined;
  const parite = v.tour % 2 ? "a" : "b";
  const pion = v.joueurs.length <= 4 ? 132 : v.joueurs.length <= 6 ? 124 : 112;
  const affole = enJeu ? palier : "calme";
  const grave = (affole === "alerte" || affole === "panique") && !souffle;
  const rafale = vent === null ? "cvs-tele-rafale" : vent % 2 ? "cvs-tele-rafale cvs-tele-rafale--a" : "cvs-tele-rafale cvs-tele-rafale--b";
  // Le regard se resserre entre la bombe et celui qui la tient.
  const foyer = chez && enJeu ? { x: (bombe.x * 2 + chez.x) / 3, y: (bombe.y * 2 + chez.y) / 3 } : BOMBE;
  const sautes = v.joueurs.filter((j) => j.place !== null).length;
  const chocs = v.entrainement ? 0 : impacts(sautes);
  const force = boum ? puissance(v.tension, sautes, v.joueurs.length, v.entrainement) : 0;
  const style = { ["--pion" as string]: `${pion}px`, ["--tension" as string]: v.tension, ["--puissance" as string]: force, ["--folie" as string]: enJeu && !souffle ? folieDe(v.tension) : 0, ["--vol" as string]: `${dureeDuVol(v.combo)}ms` } as CSSProperties;

  return (
    <div className={`cvs-tele-scene${phase ? ` cvs-tele-scene--${phase}` : ""}`} data-palier={souffle ? "calme" : affole} style={style}>
      <FiltresPanne />
      <div ref={camera} className="cvs-tele-camera"><div className="cvs-tele-roulis">
      <TeleDecor palier={souffle ? "calme" : affole} tension={v.tension} vers={chez && enJeu ? (chez.x - BOMBE.x) / BOMBE.x : 0} />
      {/* Posé dès l’image figée, invisible : la télé prépare ses grands dessins pendant que rien ne bouge. */}
      {phase && <TeleEnfer />}
      {souffle ? <TeleParticules genre="cendres" /> : grave && <TeleParticules genre="braises" />}

      {/* Un souffle secoue une fois ; la tension tremble sans arrêt. Deux boîtes : les deux se cumulent. */}
      <div className={rafale}>
        <div className="cvs-tele-tremble">
          {grave && <TeleInstruments tension={v.tension} />}
          <ul className="cvs-tele-cercle" aria-label="Joueurs">
            {v.joueurs.map((j, i) => {
              const affiche = joueur(j.joueurId);
              const assis = places[i];
              if (!affiche || !assis) return null;
              const victime = souffle && boum?.joueurId === j.joueurId;
              const gene = souffle && !duel && Math.abs(assis.x - VICTIME.x) < 100;
              const place = victime ? VICTIME : gene ? { ...assis, x: assis.x - POUSSE } : assis;
              const role: Role = victime ? "victime" : duel ? (debout.includes(i) ? "duel" : "spectateur") : "cercle";
              return <TeleJoueur key={j.joueurId} j={j} affiche={affiche} place={place} role={role} pion={pion} palier={affole} bombe={bombe} tient={v.mode !== "depart" && !souffle && j.joueurId === v.actifId} souffle={vent !== null && v.souffle?.joueurId === j.joueurId ? vent : null} delai={(i * 0.3) % 1} />;
            })}
          </ul>
        </div>
      </div>

      {!souffle && chocs > 0 && <TeleVerre nombre={chocs} use />}
      {grave && chez && <TeleEssaim tension={v.tension} x={chez.x} y={chez.y} />}

      {/* Le noir se referme autour de la bombe ; au point de non-retour, il prend tout, sauf elle. */}
      {!souffle && <div className="cvs-tele-tunnel" style={{ transform: `translate(${foyer.x}px, ${foyer.y}px)` }} aria-hidden="true"><i ref={tunnel} /></div>}
      <i ref={noir} className="cvs-tele-noir" aria-hidden="true" />
      {affole === "panique" && !souffle && <TeleGueule />}

      {!souffle && (
        <div className="cvs-tele-centre" style={{ transform: `translate(${bombe.x}px, ${bombe.y}px)` }}>
          {enJeu && (
            <svg className="cvs-tele-aiguille" viewBox="-44 -48 88 56" style={{ transform: `rotate(${voulu}deg) translateY(-${rayonAiguille(voulu)}px)` }} aria-hidden="true">
              <path d="M0-40 36 0Q0-14-36 0Z" fill="var(--c-lampe)" stroke="var(--c-nuit)" strokeWidth="8" strokeLinejoin="round" />
            </svg>
          )}
          {/* Deux noms pour la même animation : elle se rejoue à chaque passage sans recréer la bombe. */}
          <div className={v.mode === "tour" ? `cvs-tele-saut cvs-tele-saut--${parite}` : "cvs-tele-saut"}>
            <div className="cvs-tele-bombe" style={{ transform: `scale(${enJeu ? gonfle(v.tension) : 0.9})` }}>
              {affole === "panique" && <><div className="cvs-tele-spectre cvs-tele-spectre--a"><Bombe angle={0} spectre="var(--c-store)" /></div><div className="cvs-tele-spectre cvs-tele-spectre--b"><Bombe angle={0} spectre="var(--c-citerne)" /></div></>}
              <div className="cvs-tele-frisson"><Bombe angle={enJeu ? voulu : null} palier={affole} fentes={enJeu ? cassures(v.tension) : 0} /></div>
              <p className="cvs-tele-lettres" style={{ ["--taille" as string]: enJeu ? `${tailleDesLettres(v.lettres)}px` : "66px" }}>{enJeu ? v.lettres : v.entrainement ? "Essai" : v.duel ? "Duel" : "Prêts\u00a0?"}</p>
            </div>
          </div>
        </div>
      )}

      {vent !== null && <TeleVent key={`vent-${vent}`} />}
      {phase && <TeleBrasier />}
      {souffle && <TeleDebris force={force} />}
      {souffle && <TeleVerre nombre={Math.max(2, chocs)} />}
      <Neige toile={neige} />
      </div></div>

      {affole === "panique" && !souffle && <TeleAlerte />}
      {!souffle && <TeleMot v={v} />}
      {v.combo > 1 && v.mode === "tour" && <p key={`combo-${v.combo}`} className="cvs-tele-combo" data-cote={bombe.x > BOMBE.x ? "gauche" : "droite"} data-fort={v.combo >= 5 || undefined}>{`×${v.combo}\u00a0!`}</p>}
      {fait?.type === "valide" && fait.n !== dejaVole && v.mode === "tour" && (
        <p key={`vol-${fait.n}`} className="cvs-tele-vol" aria-hidden="true" style={{ ["--taille" as string]: `${tailleDuMot(fait.mot.length)}px` }}><Mot mot={fait.mot} lettres="" /></p>
      )}

      {boum && souffle && (
        <>
          <p className="cvs-tele-cri">Boum{"\u00a0"}!</p>
          {boum.exemple && <p className="cvs-tele-exemple">On pouvait dire <b>{boum.exemple}</b></p>}
        </>
      )}

      <div className="cvs-tele-bandeau">
        {boum && souffle ? (
          <BandeauTour variante="attente" consigne={v.entrainement ? "Pour de faux, tout le monde va bien" : `${actif?.pseudo ?? "Quelqu’un"} a sauté\u00a0!`} />
        ) : (
          <BandeauTour joueur={actif} consigne={v.entrainement ? "Essai, pour de faux" : duel ? "Duel" : `Encore ${debout.length} debout`} />
        )}
      </div>
    </div>
  );
}

// ---------- Le mot, toujours à la même place ----------

function TeleMot({ v }: { v: VueJeu }) {
  const { fait } = v;
  if (v.mode === "depart") {
    return <div className="cvs-tele-mot"><p className="cvs-tele-mot__attente">{v.entrainement ? "Un mot chacun, et personne n’est éliminé." : v.duel ? "Plus que deux. Respirez." : "Une seule vie. Le dernier debout gagne."}</p></div>;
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
        <p className="cvs-tele-mot__attente">Un mot avec <b>{v.lettres}</b></p>
      )}
      {refus && <p key={`r${refus.n}`} className="cvs-tele-raison">{raisonCourte(refus.raison, refus.lettres)}</p>}
      {passe && <p key={`p${passe.n}`} className="cvs-tele-raison cvs-tele-raison--passe">{passe.pourquoi === "temps" ? `On pouvait dire ${passe.exemple}` : "Joueur parti, la bombe passe"}</p>}
      {ouf && <p key={`o${ouf.n}`} className="cvs-tele-raison cvs-tele-raison--ouf">In extremis{"\u00a0"}!</p>}
    </div>
  );
}

/** Le souffle d’un éliminé : trois traits de vent, une fois. */
function TeleVent() {
  return (
    <svg className="cvs-tele-vent" viewBox="0 0 1728 520" fill="none" stroke="var(--c-lampe)" strokeWidth="12" strokeLinecap="round" aria-hidden="true">
      <path d="M40 120H820c90 0 100-104 20-104-60 0-70 74-14 78" />
      <path d="M220 262H1240c100 0 112 116 24 116-66 0-76-80-14-86" />
      <path d="M90 420H700c70 0 80 76 18 76-44 0-52-50-14-56" />
    </svg>
  );
}

// ---------- Les joueurs ----------

/** Dans le cercle, face à face, en bas à regarder le duel, ou noirci devant la colonne de feu. */
type Role = "cercle" | "duel" | "spectateur" | "victime";

interface PropsTeleJoueur {
  j: JoueurSauter;
  affiche: JoueurAffiche;
  place: Place;
  role: Role;
  /** Côté du pion au repos, en pixels. */
  pion: number;
  palier: Palier;
  /** Où est la bombe : on la suit des yeux, on s’en écarte. */
  bombe: { x: number; y: number };
  /** Il a la bombe. */
  tient: boolean;
  /** Le numéro de son souffle, si c’est lui qui vient de souffler : il gonfle les joues. */
  souffle: number | null;
  delai: number;
}

function TeleJoueur({ j, affiche, place, role, pion, palier, bombe, tient, souffle, delai }: PropsTeleJoueur) {
  const saute = j.place !== null && role !== "victime";
  const vise = tient && (palier === "alerte" || palier === "panique");
  // En duel, tout est déjà en gros : la panique n’ajoute qu’un cran.
  const plan = !tient ? 1 : role === "duel" ? (palier === "panique" ? 1.25 : 1.1) : palier === "panique" ? grosPlan(place, pion) : Math.min(1.28, grosPlan(place, pion));
  const base = role === "victime" ? PION_VICTIME / pion : role === "duel" ? 1.5 : role === "spectateur" ? 0.62 : 1;
  const dx = bombe.x - place.x;
  const dy = bombe.y - 60 - place.y;
  const loin = Math.hypot(dx, dy) || 1;
  const style = {
    transform: `translate(${place.x}px, ${place.y}px)`,
    ["--joueur" as string]: `var(--j-${affiche.couleur})`,
    ["--ech" as string]: Math.round(base * plan * 100) / 100,
    // Sens de la bombe, vu d’ici : les pupilles y vont, le corps s’en écarte.
    ["--vx" as string]: (dx / loin).toFixed(2),
    ["--vy" as string]: (dy / loin).toFixed(2),
  } as CSSProperties;
  const etat = tient ? " cvs-tele-joueur--actif" : saute ? " cvs-tele-joueur--saute" : "";
  const classe = `cvs-tele-joueur cvs-tele-joueur--${role}${etat}`;
  const frisson = role === "victime" || saute ? "cvs-tele-joueur__frisson cvs-tele-joueur__frisson--suie" : "cvs-tele-joueur__frisson";
  return (
    <li className={classe} style={style}>
      <span className="cvs-tele-joueur__pion">
        {vise && (
          <svg className="cvs-tele-viseur" viewBox="-60 -60 120 120" fill="none" stroke="var(--c-lampe)" strokeWidth="5" strokeLinecap="round" aria-hidden="true">
            <circle r="46" strokeDasharray="22 14.1" /><path d="M0-58V-38M0 58V38M-58 0H-38M58 0H38" />
          </svg>
        )}
        <span key={souffle ?? 0} className={souffle === null ? "cvs-tele-joueur__corps" : "cvs-tele-joueur__corps cvs-tele-joueur__corps--souffle"}>
          <span className={frisson}>
            <PionJoueur joueur={affiche} delai={delai} statut={saute ? "hors jeu" : undefined} />
          </span>
        </span>
        {vise && (
          <svg className="cvs-tele-sueur" viewBox="0 0 100 100" fill="var(--j-ciel)" stroke="var(--c-nuit)" strokeWidth="2.5" aria-hidden="true">
            <path d="M8 18c-5 9-7 13-7 17a7 7 0 0 0 14 0c0-4-2-8-7-17ZM92 10c-5 9-7 13-7 17a7 7 0 0 0 14 0c0-4-2-8-7-17Z" />
          </svg>
        )}
        {role === "victime" && <span className="cvs-tele-fumee" aria-hidden="true"><i /><i /><i /></span>}
      </span>
      {role !== "spectateur" && <span className="cvs-tele-joueur__nom" aria-hidden="true">{affiche.pseudo}{j.place !== null && <b>{rangOrdinal(j.place)}</b>}</span>}
    </li>
  );
}

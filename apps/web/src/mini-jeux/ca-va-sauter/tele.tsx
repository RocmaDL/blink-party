"use client";

// « Ça va sauter » à la télé : la bombe au centre, les joueurs en cercle, le mot tapé en direct sous celui qui cherche.
// Texte de 36 px au moins ; mouvement en transform et opacity seulement (voir DESIGN.md).

import { useRef, useState, type CSSProperties } from "react";
import type { FaitSauter, JoueurSauter, RefusSauter, VueTeleCaVaSauter } from "@blink/shared";
import { BlocTitre, Classement, Colonnes, ListeJoueurs, PionJoueur, type JoueurAffiche } from "../../composants";
import { nombre, pluriel, rangOrdinal, signe } from "../../lib/format";
import type { PropsMiniJeuTele } from "../types";
import { lireVue } from "../vue";
import { Bombe, Eclat } from "./bombe";
import { Coeur, Mot, Vies } from "./dessins";
import { angleSuivant, bondVers, CERCLE, chaleur, decalageDuMot, DUEL, ecarter, enHaut, finAuTemps, gonfle, hauteurBombe, placesDuCercle, placesDuDuel, rayonAiguille, tailleDesLettres, tailleDuMot, type Place } from "./logique";
import { MecheTele, useMeche, type MecheVive } from "./meche";
import { useSonBombe } from "./son-bombe";
import "./tele-sauter.css";

type VueJeu = Extract<VueTeleCaVaSauter, { etape: "jeu" }>;
const LARGEUR = CERCLE.x * 2;

export function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTeleCaVaSauter>(vue, ["intro", "jeu", "manche", "resultats"]);
  const joueur = (id: string) => etat.joueurs.find((j) => j.id === id);

  if (!v || v.etape === "intro") {
    const { lettres, mot } = v?.exemple ?? { lettres: "TAB", mot: "TABLEAU" };
    return (
      <div className="cvs-tele-intro">
        <div className="cvs-tele-bombe"><MecheTele allumee depart={0.3} /><Bombe angle={90} /><p className="cvs-tele-lettres" style={{ ["--taille" as string]: `${tailleDesLettres(lettres)}px` }}>{lettres}</p></div>
        <p className="cvs-tele-intro__mot"><Mot mot={mot} lettres={lettres} /></p>
      </div>
    );
  }

  if (v.etape === "manche") {
    const gagnant = joueur(v.gagnantId);
    const temps = finAuTemps(v.joueurs.map((j) => j.vies));
    const raison = temps && `Temps écoulé\u00a0: ${temps === "vies" ? "il lui restait le plus de vies" : "à vies égales, les mots départagent"}. `;
    return (
      <Colonnes
        gauche={
          <BlocTitre
            surtitre={v.manche.double ? `${v.manche.titre}, points doublés` : v.manche.titre}
            media={gagnant && <span aria-hidden="true"><PionJoueur joueur={gagnant} taille={260} /></span>}
            titre={gagnant ? `${gagnant.pseudo} gagne la manche` : "Manche finie"}
            sousTitre={`${raison ?? ""}${v.derniere ? "C’était la dernière manche." : "La suivante arrive."}`}
          />
        }
        droite={
          <ListeJoueurs
            etiquette="Points de la manche"
            lignes={v.gains.flatMap(({ joueurId, gain, mots }) => {
              const j = joueur(joueurId);
              const total = v.joueurs.find((x) => x.joueurId === joueurId)?.points ?? 0;
              return j ? [{ joueur: j, statut: mots > 0 ? `total\u00a0: ${nombre(total)}` : "aucun mot", valeur: gain > 0 ? signe(gain) : "0", accent: joueurId === v.gagnantId ? ("fait" as const) : ("aucun" as const) }] : [];
            })}
          />
        }
      />
    );
  }

  if (v.etape === "resultats") {
    const froid = v.classement.reduce((a, b) => (b.sangFroid > a.sangFroid ? b : a));
    const long = v.classement.reduce((a, b) => (b.plusLong.length > a.plusLong.length ? b : a), { joueurId: "", plusLong: "" });
    return (
      <Classement
        variante="ecran"
        surtitre={froid.sangFroid > 0 ? `Sang-froid\u00a0: ${joueur(froid.joueurId)?.pseudo ?? "quelqu’un"}, ${pluriel(froid.sangFroid, "mot", "mots")} in extremis` : long.plusLong && `Mot le plus long\u00a0: ${long.plusLong}, par ${joueur(long.joueurId)?.pseudo ?? "quelqu’un"}`}
        issue={v.issue}
        unite="pts"
        lignes={v.classement.flatMap((c) => {
          const j = joueur(c.joueurId);
          return j ? [{ joueur: j, detail: pluriel(c.mots, "mot", "mots"), valeur: nombre(c.points) }] : [];
        })}
      />
    );
  }

  return <TeleCercle key={v.manche.numero} v={v} joueur={joueur} maintenant={maintenant} />;
}

// ---------- Le cercle ----------

const REFUS: Record<RefusSauter, (lettres: string) => string> = {
  lettres: (lettres) => `sans ${lettres}`,
  inconnu: () => "mot inconnu",
  deja_dit: () => "déjà dit",
};

/** L’écran où l’on tremble : la bombe, la mèche, le cercle. Les quatre temps (`data-temps`) commandent tout le style. */
function TeleCercle({ v, joueur, maintenant }: { v: VueJeu; joueur: (id: string) => JoueurAffiche | undefined; maintenant: () => number }) {
  const { fait } = v;
  const boum = v.mode === "boum" && fait?.type === "boum" ? fait : null;
  const cercle = placesDuCercle(v.joueurs.length, CERCLE);
  const vivants = v.joueurs.flatMap((j, i) => (j.vies > 0 || j.joueurId === boum?.joueurId ? [i] : []));
  // Le duel s’installe après l’explosion qui l’a créé, pas pendant.
  const duel = vivants.length === 2;
  const places = duel ? placesDuDuel(cercle, vivants as [number, number], CERCLE) : cercle;
  const indice = v.joueurs.findIndex((j) => j.joueurId === v.actifId);
  const chez = places[indice];
  const cible = chez?.angle ?? null;
  // L’aiguille tourne toujours dans le sens du jeu : son angle s’accumule d’un passage à l’autre.
  // Mise à jour pendant le rendu (motif React « état dérivé d’une prop »), sans effet.
  const [aiguille, setAiguille] = useState(cible ?? 0);
  const voulu = cible === null ? aiguille : angleSuivant(aiguille, cible);
  if (voulu !== aiguille) setAiguille(voulu);

  // Une seule courbe : ce qui reste de mèche. Elle gonfle et rougit la bombe, et resserre l’ombre, à chaque image.
  const meche = useRef<MecheVive>(null);
  const corps = useRef<HTMLDivElement>(null);
  const rouge = useRef<SVGCircleElement>(null);
  const ombre = useRef<HTMLDivElement>(null);
  const temps = useMeche(v.mode === "tour" ? v.meche : null, boum ? 0 : 1, maintenant, (reste) => {
    const peur = chaleur(reste);
    meche.current?.bruler(reste);
    if (corps.current) corps.current.style.transform = `scale(${gonfle(reste).toFixed(3)})`;
    rouge.current?.setAttribute("opacity", (peur * 0.92).toFixed(2));
    if (ombre.current) {
      ombre.current.style.transform = `scale(${(5 - 2.05 * peur).toFixed(3)})`;
      ombre.current.style.opacity = (0.8 * peur).toFixed(3);
    }
  });
  useSonBombe(v.mode === "tour" ? v.meche : null, maintenant, fait);

  const pion = v.joueurs.length <= 4 ? 132 : v.joueurs.length <= 6 ? 124 : 112;
  const centreY = duel ? DUEL.bombe : hauteurBombe(v.joueurs.length);
  const enJeu = v.mode !== "depart";
  const bond = !enJeu || !chez ? { x: 0, y: 0 } : duel ? { x: Math.sign(chez.x - CERCLE.x) * DUEL.bond, y: 0 } : bondVers(chez, v.joueurs.length, CERCLE);
  const bombe = { x: CERCLE.x + bond.x, y: centreY + bond.y };
  const vol = fait?.type === "valide" ? places[v.joueurs.findIndex((j) => j.joueurId === fait.joueurId)] : undefined;
  const actif = v.actifId ? joueur(v.actifId) : undefined;
  const precision = [duel && enJeu && "Duel", v.manche.double && "points doublés"].filter(Boolean).join(", ");
  const parite = v.tour % 2 ? "a" : "b";
  return (
    <div className={`cvs-tele-scene${boum ? " cvs-tele-scene--boum" : ""}`} data-temps={enJeu ? temps : "calme"} style={{ ["--pion" as string]: `${pion}px` }}>
      {enJeu && <p className="cvs-tele-manche">{v.manche.titre}{precision && <span>{precision}</span>}</p>}
      <p className="sr-only" role="status">{v.mode === "tour" && actif ? `${actif.pseudo} cherche un mot avec ${[...v.lettres].join(" ")}` : ""}</p>

      {/* Le noir se resserre entre la bombe et celui qui l’a. */}
      <div className="cvs-tele-fond" aria-hidden="true">
        {v.manche.double && <div className="cvs-tele-fond__sombre" />}
        <div className="cvs-tele-ombre" style={{ transform: `translate(${Math.round((bombe.x + (chez?.x ?? bombe.x)) / 2)}px, ${Math.round((bombe.y + (chez?.y ?? bombe.y)) / 2)}px)` }}><div ref={ombre} /></div>
      </div>

      <div className="cvs-tele-centre" style={{ transform: `translate(${bombe.x}px, ${bombe.y}px)` }}>
        {v.mode === "tour" && (
          <svg className="cvs-tele-aiguille" viewBox="-44 -48 88 56" style={{ transform: `rotate(${voulu}deg) translateY(-${rayonAiguille(voulu)}px)` }} aria-hidden="true">
            <path d="M0-40 36 0Q0-14-36 0Z" fill="var(--c-lampe)" stroke="var(--c-nuit)" strokeWidth="8" strokeLinejoin="round" />
          </svg>
        )}
        {/* Deux noms pour la même animation : elle se rejoue à chaque passage sans recréer la bombe. */}
        <div className={`cvs-tele-saut${v.mode === "tour" ? ` cvs-tele-saut--${parite}` : ""}`}>
          <div className="cvs-tele-frisson">
            <div ref={corps} className="cvs-tele-bombe">
              <MecheTele ref={meche} allumee={enJeu} />
              <Bombe angle={enJeu ? voulu : null} temps={enJeu ? temps : "calme"} rouge={rouge} />
              {enJeu ? (
                <p className="cvs-tele-lettres" style={{ ["--taille" as string]: `${tailleDesLettres(v.lettres)}px` }}>{v.lettres}</p>
              ) : (
                <p className="cvs-tele-lettres cvs-tele-lettres--titre" style={{ ["--taille" as string]: v.manche.titre.length > 8 && !v.manche.titre.includes(" ") ? "40px" : "50px" }}>{v.manche.titre}</p>
              )}
            </div>
          </div>
        </div>
        {v.mode === "tour" && <div className={`cvs-tele-poussiere cvs-tele-poussiere--${parite}`} aria-hidden="true"><i /><i /><i /><i /></div>}
        {!enJeu && v.manche.double && <p className="cvs-tele-double">Points doublés</p>}
        {boum && (
          <div key={boum.n} className="cvs-tele-boum">
            <Eclat />
            <p className="cvs-tele-boum__cri">Boum{"\u00a0"}!</p>
          </div>
        )}
      </div>

      {/* La fumée, derrière les noms. */}
      {boum && (
        <div key={`fumee-${boum.n}`} className="cvs-tele-fumee" style={{ transform: `translate(${bombe.x}px, ${bombe.y}px)` }} aria-hidden="true">
          {FUMEE.map(([x, y, t], i) => <i key={i} style={{ ["--x" as string]: `${x}px`, ["--y" as string]: `${y}px`, ["--t" as string]: t }} />)}
        </div>
      )}
      <ul className="cvs-tele-cercle" aria-label="Joueurs">
        {v.joueurs.map((j, i) => {
          const affiche = joueur(j.joueurId);
          const tient = j.joueurId === v.actifId && enJeu;
          const place = places[i] && (duel || !enJeu ? places[i] : ecarter(places[i], bombe));
          if (!affiche || !place) return null;
          const role: Role = duel ? (vivants.includes(i) ? "duel" : "spectateur") : "cercle";
          return <TeleJoueur key={j.joueurId} j={j} affiche={affiche} place={place} role={role} bombe={bombe} pion={pion} tient={tient} v={v} fait={fait?.joueurId === j.joueurId ? fait : null} delai={(i * 0.3) % 1} />;
        })}
      </ul>

      {fait?.type === "valide" && vol && (
        <p key={fait.n} className="cvs-tele-vol" aria-hidden="true" style={{ left: vol.x, top: vol.y, ["--dx" as string]: `${bombe.x - vol.x}px`, ["--dy" as string]: `${bombe.y - vol.y - 80}px`, ["--taille" as string]: `${tailleDuMot(fait.mot.length)}px` }}>
          <Mot mot={fait.mot} lettres="" />
        </p>
      )}

      <div className="cvs-tele-bord" aria-hidden="true" />
      {boum && <div key={boum.n} className="cvs-tele-eclair" aria-hidden="true" />}
    </div>
  );
}

/** Dans le cercle, face à face, ou en bas à regarder le duel. */
type Role = "cercle" | "duel" | "spectateur";

interface PropsTeleJoueur {
  j: JoueurSauter;
  affiche: JoueurAffiche;
  place: Place;
  role: Role;
  /** Où est la bombe : on la suit des yeux, on s’en écarte. */
  bombe: { x: number; y: number };
  /** Côté du pion, en pixels. */
  pion: number;
  /** Il a la bombe, ou elle vient de sauter chez lui. */
  tient: boolean;
  v: VueJeu;
  /** Ce qui vient d’arriver à ce joueur. */
  fait: FaitSauter | null;
  delai: number;
}

/** Un joueur : son pion, ses vies à côté, son pseudo ; dessous, ce qu’il tape ou ce qui vient de lui arriver. */
function TeleJoueur({ j, affiche, place, role, bombe, pion, tient, v, fait, delai }: PropsTeleJoueur) {
  const boum = v.mode === "boum" && fait?.type === "boum" ? fait : null;
  const actif = tient && v.mode === "tour";
  const elimine = j.vies === 0;
  const refus = actif && fait?.type === "refus" && (v.frappe === fait.mot || v.frappe === "") ? fait : null;
  const mot = v.frappe || refus?.mot || "";
  const etat = actif ? " cvs-tele-joueur--actif" : boum ? " cvs-tele-joueur--touche" : elimine ? " cvs-tele-joueur--elimine" : "";
  const dx = bombe.x - place.x;
  const dy = bombe.y - 60 - place.y;
  const loin = Math.hypot(dx, dy) || 1;
  const style = {
    transform: `translate(${place.x}px, ${place.y}px)`,
    ["--joueur" as string]: `var(--j-${affiche.couleur})`,
    ["--taille" as string]: `${tailleDuMot(mot.length)}px`,
    ["--decale" as string]: `${decalageDuMot(place.x, mot.length, LARGEUR, enHaut(place) ? bombe.x : null)}px`,
    ["--ech" as string]: (role === "duel" ? 1.5 : role === "spectateur" ? 0.62 : 1) * (tient ? 1.28 : 1),
    // Sens de la bombe, vu d’ici : les pupilles y vont, le corps s’en écarte.
    ["--vx" as string]: (dx / loin).toFixed(2),
    ["--vy" as string]: (dy / loin).toFixed(2),
  } as CSSProperties;
  const montre = role !== "spectateur";
  return (
    <li className={`cvs-tele-joueur cvs-tele-joueur--${role}${etat}`} style={style}>
      <span className="cvs-tele-joueur__pion">
        <span className="cvs-tele-joueur__corps">
          <span className="cvs-tele-joueur__frisson">
            <PionJoueur joueur={affiche} taille={pion} delai={delai} statut={elimine ? "hors jeu" : undefined} />
            {boum && <span key={boum.n} className="cvs-tele-joueur__suie" aria-hidden="true"><PionJoueur joueur={affiche} taille={pion} /></span>}
          </span>
        </span>
      </span>
      {montre && (
        <span className="cvs-tele-joueur__cote">
          {elimine ? !boum && j.place !== null && <b>{rangOrdinal(j.place)}</b> : <Vies vies={j.vies} className="cvs-tele-joueur__vies" />}
          {boum && <span key={boum.n} className="cvs-tele-joueur__tombe"><Coeur /></span>}
        </span>
      )}
      {montre && <span className="cvs-tele-joueur__nom" aria-hidden="true">{affiche.pseudo}</span>}

      {actif && (
        <span className="cvs-tele-joueur__dessous">
          {mot ? (
            <span key={refus?.n ?? "frappe"} className={refus ? "cvs-tele-frappe cvs-tele-frappe--refus" : "cvs-tele-frappe"}><Mot mot={mot} lettres={v.lettres} /></span>
          ) : (
            <span className="cvs-tele-cherche">cherche un mot</span>
          )}
          {refus && <span className="cvs-tele-raison">{REFUS[refus.raison](v.lettres)}</span>}
        </span>
      )}
      {boum && <span className="cvs-tele-joueur__dessous cvs-tele-joueur__sort"><span className="cvs-tele-raison">{boum.elimine ? "hors jeu" : "une vie en moins"}</span></span>}
      {fait?.type === "valide" && (fait.vie || fait.inExtremis) && !actif && (
        <span key={fait.n} className="cvs-tele-joueur__dessous cvs-tele-fete">
          {fait.inExtremis && <span className="cvs-tele-fete__texte cvs-tele-fete__texte--froid">In extremis{"\u00a0"}!</span>}
          {fait.vie && <span className="cvs-tele-fete__texte"><Coeur /> +1 vie</span>}
          {fait.vie && CONFETTIS.map(([x, y, tour], i) => <i key={i} style={{ ["--x" as string]: `${x}px`, ["--y" as string]: `${y}px`, ["--tour" as string]: `${tour}deg` }} />)}
        </span>
      )}
      {fait?.type === "valide" && fait.inExtremis && !actif && (
        <svg key={`goutte-${fait.n}`} className="cvs-tele-goutte" viewBox="0 0 24 36" aria-hidden="true"><path d="M12 3C5 15 2 20 2 25a10 9 0 0 0 20 0c0-5-3-10-10-22Z" fill="var(--j-ciel)" stroke="var(--c-nuit)" strokeWidth="3" strokeLinejoin="round" /></svg>
      )}
    </li>
  );
}

/** Arrivée de chaque confetti : distances et angles inégaux, réglés à la main. */
const CONFETTIS = [[-170, -150, 140], [-122, -232, -80], [-64, -196, 210], [-18, -262, 60], [38, -214, -150], [84, -248, 110], [136, -176, -60], [178, -120, 190], [-196, -72, -120], [190, -46, 75]] as const;
/** La fumée de l’explosion : où va chaque boule, et sa taille. */
const FUMEE = [[-330, -90, 1.1], [-215, -235, 0.8], [-40, -290, 1], [170, -250, 1.2], [335, -120, 0.9], [300, 110, 1.1], [90, 190, 0.8], [-190, 165, 1.2], [-360, 60, 0.7]] as const;

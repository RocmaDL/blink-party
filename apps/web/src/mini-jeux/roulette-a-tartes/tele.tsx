"use client";

// Vue de secours de la télé : la table de la roulette sans Godot. En temps normal, le moteur du plateau joue la scène en 3D et
// cette vue ne sert qu’à l’intro et au classement final. Godot absent ou en panne, elle suffit pour suivre et jouer : le canon au
// milieu, tout le monde autour, chacun à sa place du début à la fin. La voix off est dans voix.ts : c’est la page qui la dit.

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { JoueurRoulette, ProjectileRoulette, VueTeleRoulette } from "@blink/shared";
import { BandeauTour, Classement, lettresMoyennes, Minuteur, PionJoueur, type JoueurAffiche } from "../../composants";
import type { Regard } from "../../da";
import { nombre, pluriel, signe } from "../../lib/format";
import { styleJoueur } from "../../telephone/commun";
import { LARGE, placesDeLaFile, type Cotes, type Place } from "../ca-va-sauter/logique";
import type { PropsMiniJeuTele } from "../types";
import { lireVue } from "../vue";
import { DessinCanon, DessinGadget, DessinProjectile, Flaque, PionTarte, SerieParis, ViesTarte } from "./dessins";
import { attente, GADGETS, regardVers, viseeVers } from "./logique";
import { IMPACT_MS } from "./voix";
import "./tele-tartes.css";

type VueJeuTele = Extract<VueTeleRoulette, { etape: "jeu" }>;
type VueMancheTele = Extract<VueTeleRoulette, { etape: "manche" }>;
type Point = { x: number; y: number };
type JoueurDe = (id: string) => JoueurAffiche & { id: string };

/** Le pivot du fût, au milieu de la table : les angles et les vols se comptent depuis lui. */
const PIVOT = { x: LARGE / 2, y: 640 };
/** Le canon balaie la table avant de s’arrêter : jusque-là, personne ne sait sur qui. Réglé sur `rlt-tele-tourne`. */
const VISE_MS = 1_500;

export function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTeleRoulette>(vue, ["intro", "jeu", "manche", "resultats"]);
  const joueurDe: JoueurDe = (id) => etat.joueurs.find((j) => j.id === id) ?? { id, pseudo: "Quelqu’un", astre: "caillou", couleur: "lune" };

  if (!v || v.etape === "intro") return <TeleIntro joueurs={etat.joueurs} />;
  if (v.etape === "resultats") {
    return (
      <Classement
        variante="ecran"
        unite="pts"
        issue={v.issue}
        lignes={v.classement.map((c) => ({ joueur: joueurDe(c.joueurId), detail: <span className="sr-only">{pluriel(c.tartesDonnees, "tarte donnée", "tartes données")}, {pluriel(c.tartesRecues, "reçue", "reçues")}</span>, valeur: c.points }))}
      />
    );
  }
  return v.etape === "manche" ? <TeleManche v={v} joueurDe={joueurDe} /> : <TeleTable v={v} joueurDe={joueurDe} maintenant={maintenant} />;
}

// ---------- L’intro : le même canon, deux surprises ----------

function TeleIntro({ joueurs }: { joueurs: readonly JoueurAffiche[] }) {
  // Les deux premiers : qui arrive en cours de route est au bout de la liste, et ne joue pas.
  const [premier, second] = joueurs;
  return (
    <div className="rlt-tele-intro" aria-hidden="true">
      <span className="rlt-tele-intro__entarte">{premier && <PionTarte joueur={premier} tartes={3} regard="surpris" />}</span>
      <span className="rlt-tele-intro__fete"><TeleEclats quoi="confettis" />{second && <PionTarte joueur={second} regard="haut" />}</span>
      <span className="rlt-tele-intro__canon"><DessinCanon visee={-152} /></span>
      <span className="rlt-tele-intro__tarte"><DessinProjectile quoi="tarte" /></span>
    </div>
  );
}

// ---------- La table ----------

/** Sous chaque pion, un nom et ses vies : la cible grandit et saute sans les couvrir au rang de derrière, ni toucher le titre. */
const COTES: Cotes = [
  { taille: 0, ou: [] },
  { taille: 300, ou: [[290, 858]] },
  { taille: 250, ou: [[344, 850], [226, 446]] },
  { taille: 220, ou: [[410, 830], [152, 872], [268, 432]] },
  { taille: 206, ou: [[406, 830], [152, 872], [152, 466], [406, 404]] },
  { taille: 140, ou: [[406, 790], [152, 872], [152, 632], [406, 424], [152, 392]] },
];
const teteDe = (p: Place): Point => ({ x: p.x, y: p.y - p.taille / 2 });

/** Deux collines, comme dans « Ça va sauter » : elles touchent les bords de l’écran. */
const TeleSol = () => (
  <svg className="rlt-tele-sol" viewBox="0 0 1920 1080" aria-hidden="true">
    <path d="M-320 796Q960 60 2240 796V1080H-320Z" />
    <path d="M-320 1154Q960 418 2240 1154V1400H-320Z" />
  </svg>
);

/** Le temps fort du coup est passé : le canon s’est arrêté sur sa cible (`tir`), le projectile a touché (`verdict`). Rendu sans navigateur : tout de suite. */
function useArrive({ mode, coup }: VueJeuTele): boolean {
  const cle = mode === "tir" || mode === "verdict" ? `${mode}${coup}` : null;
  const [arrive, setArrive] = useState(() => (typeof window === "undefined" ? cle : null));
  useEffect(() => {
    if (cle === null) return;
    const id = window.setTimeout(() => setArrive(cle), mode === "tir" ? VISE_MS : IMPACT_MS);
    return () => window.clearTimeout(id);
  }, [cle, mode]);
  return cle !== null && arrive === cle;
}

function TeleTable({ v, joueurDe, maintenant }: { v: VueJeuTele; joueurDe: JoueurDe; maintenant: () => number }) {
  const { mode, charge, gadget, verdict } = v;
  const arrive = useArrive(v);
  const places = placesDeLaFile(v.joueurs.length, COTES);
  const placeDe = (id: string) => places[v.joueurs.findIndex((j) => j.joueurId === id)];
  // Tous les yeux au même endroit : sur la cible, sur qui reçoit la ficelle, sur qui joue, ou sur le canon qu’on remplit.
  const vue = mode === "charge" ? undefined : placeDe(v.cibleId ?? gadget?.victimeId ?? v.actifId);
  const point = vue ? teteDe(vue) : PIVOT;
  const visee = mode === "charge" ? -90 : viseeVers(point.x - PIVOT.x, point.y - PIVOT.y);
  /** Un point devant la gueule du canon, à cette distance du pivot. */
  const devant = (loin: number) => ({ x: PIVOT.x + loin * Math.cos((visee * Math.PI) / 180), y: PIVOT.y + loin * Math.sin((visee * Math.PI) / 180) });
  // La loupe, le goûteur et la double crème servent au bout du canon ; les autres, sur quelqu’un.
  const objet = gadget && (gadget.type === "serviette" || gadget.type === "ficelle" ? { x: point.x + (point.x < PIVOT.x ? 120 : -120), y: point.y + 44 } : devant(270));
  const dit = attente({ ...v, moi: { joueurId: "" }, vu: null }, (id) => joueurDe(id).pseudo);
  const agit = mode === "choix" || mode === "gadget" || mode === "tir";
  const vise = (mode === "tir" && arrive) || (mode === "verdict" && !arrive);
  // À l’entraînement, la phrase du canon est la consigne du tir : elle s’écrit. En vrai, elle n’est que de l’ambiance.
  const consigne = v.manche.titre === "Essai" && (mode === "charge" || mode === "choix") ? v.phrase : "";
  // La question du pari, seulement quand elle est seule à lire : à l’entraînement, les téléphones la posent déjà.
  const parient = mode === "choix" && !consigne && v.parieurs.length < v.attendus;

  return (
    <div className="rlt-tele">
      {vise ? <TeleVise tireur={joueurDe(v.actifId)} cible={joueurDe(v.cibleId ?? v.actifId)} /> : agit && <BandeauTour joueur={joueurDe(v.actifId)} consigne={<span className="sr-only">{consigneDe(v)}</span>} />}
      <p className="sr-only">{v.manche.titre}. {!consigne && v.phrase}</p>
      <TeleSol />
      <div className="rlt-tele-scene">
        <span className={`rlt-tele-canon rlt-tele-canon--${mode}`} key={mode === "tir" || mode === "verdict" ? v.coup : "table"} aria-hidden="true"><DessinCanon visee={visee} /></span>
        <ul className="rlt-tele-joueurs" aria-label="Joueurs">
          {v.joueurs.map((j, i) => {
            const place = places[i];
            // Un tir et un verdict repartent de zéro : c’est ce qui rejoue l’attente, puis le choc.
            return place && <TeleJoueur key={mode === "tir" || mode === "verdict" ? `${j.joueurId}-${v.coup}` : j.joueurId} v={v} j={j} joueur={joueurDe(j.joueurId)} place={place} point={point} rang={i} arrive={arrive} />;
          })}
        </ul>
        {gadget && objet && (
          <span className={gadget.type === "serviette" || gadget.type === "ficelle" ? "rlt-tele-objet rlt-tele-objet--petit" : "rlt-tele-objet"} key={v.coup} style={{ left: objet.x, top: objet.y }} aria-hidden="true">
            <DessinGadget quoi={gadget.type} />
            {gadget.montre && <span className="rlt-tele-objet__montre"><DessinProjectile quoi={gadget.montre} /></span>}
          </span>
        )}
        {verdict && (
          <span className="rlt-tele-vol" key={`vol-${v.coup}`} style={{ left: point.x, top: point.y, "--dx": `${devant(190).x - point.x}px`, "--dy": `${devant(190).y - point.y}px` } as CSSProperties} aria-hidden="true"><DessinProjectile quoi={verdict.projectile} /></span>
        )}
        {charge && consigne && <p className="rlt-tele-consigne">{consigne}</p>}
        {charge ? <TeleCharge {...charge} dureeMs={v.dureeMs} /> : <p className="rlt-tele-reste">{Array.from({ length: v.restants }, (_, i) => <i key={i} aria-hidden="true">?</i>)}<span className="sr-only">{v.restants > 0 ? `${pluriel(v.restants, "projectile", "projectiles")} dans le canon` : "Le canon est vide"}</span></p>}
      </div>
      {charge && <TeleTitre avant={v.manche.numero > 1 && `${v.manche.titre}, tout compte double`} titre={`${pluriel(charge.tartes, "tarte", "tartes")}, ${charge.confettis} confettis`} />}
      {mode === "choix" && (
        <div className="rlt-tele-mot">
          {consigne ? <p>{consigne}</p> : parient && <h1>{v.cibleChoisie ? "Derniers paris" : "Les autres, pariez"}<span className="sr-only">{"\u00a0"}: que va-t-il sortir{"\u00a0"}?</span></h1>}
          {parient && <p className="rlt-tele-pari" aria-hidden="true"><DessinProjectile quoi="tarte" />ou<DessinProjectile quoi="confettis" />?</p>}
          <div className="rlt-tele-temps"><Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} /></div>
        </div>
      )}
      {(gadget || (mode === "tir" && dit.regle)) && <div className="rlt-tele-mot" key={v.coup}>{gadget && <h1>{dit.titre}</h1>}{dit.regle && <p>{dit.regle}</p>}</div>}
      {arrive && verdict && <TeleVerdict r={verdict} joueurDe={joueurDe} />}
    </div>
  );
}

/** Le mot du moment, sur une ligne, aussi grand qu’il y tient. */
const TeleTitre = ({ avant, titre, apres }: { avant?: ReactNode; titre: string; apres?: ReactNode }) => (
  <div className="rlt-tele-titre">
    {avant && <p>{avant}</p>}
    <h1 style={{ "--signes": titre.length } as CSSProperties}>{titre}</h1>
    {apres && <p>{apres}</p>}
  </div>
);

/** Le canon s’est arrêté : le bandeau dit sur qui, avec les mots de la scène en 3D. Aux cotes de `BandeauTour`, qu’il remplace sur place. */
const TeleVise = ({ tireur, cible }: { tireur: ReturnType<JoueurDe>; cible: ReturnType<JoueurDe> }) => (
  <div className="rlt-tele-vise" style={{ "--joueur": `var(--j-${tireur.couleur})` } as CSSProperties}>
    <span aria-hidden="true"><PionJoueur joueur={tireur} regard="droite" /></span>
    <p role="status">{tireur.pseudo} {cible.id === tireur.id ? <small>se vise</small> : <><small>vise</small> <b style={styleJoueur(cible.couleur)}>{cible.pseudo}</b></>}</p>
  </div>
);

/** Dit une fois, pour qui ne voit pas l’écran : le canon et les regards le montrent aux autres. */
const consigneDe = (v: VueJeuTele): string => (v.gadget ? GADGETS[v.gadget.type].nom : v.cibleChoisie || v.cibleId ? "A choisi sa cible" : "Choisit sa cible");

/** La manche est finie : qui la gagne fait la fête à sa place, tous le regardent. Sous chaque nom, où il en est. */
function TeleManche({ v, joueurDe }: { v: VueMancheTele; joueurDe: JoueurDe }) {
  const places = placesDeLaFile(v.joueurs.length, COTES);
  const gagnant = places[v.joueurs.findIndex((j) => j.joueurId === v.gagnantId)];
  const point = gagnant ? teteDe(gagnant) : PIVOT;
  return (
    <div className="rlt-tele">
      <TeleSol />
      <div className="rlt-tele-scene">
        <span className="rlt-tele-canon rlt-tele-canon--charge" aria-hidden="true"><DessinCanon visee={viseeVers(point.x - PIVOT.x, point.y - PIVOT.y)} /></span>
        <ul className="rlt-tele-joueurs" aria-label="Points">
          {v.joueurs.map((j, i) => {
            const place = places[i];
            const gagne = j.joueurId === v.gagnantId;
            return place && (
              <TelePlace key={j.joueurId} joueur={joueurDe(j.joueurId)} place={place} rang={i} role={gagne ? "fete" : "attend"} eclats={gagne ? "confettis" : undefined} tartes={j.tartes} regard={gagne ? "clin" : regardVers(point.x - place.x, point.y - teteDe(place).y)}>
                <b className="rlt-tele-joueur__points">{nombre(j.points)}<small>{"\u00a0"}pts</small></b>
              </TelePlace>
            );
          })}
        </ul>
        <p className={v.derniere ? "sr-only" : "rlt-tele-consigne"}>{v.derniere ? "Place aux résultats." : "Tout le monde revient, et tout compte double."}</p>
      </div>
      <TeleTitre titre={`${joueurDe(v.gagnantId).pseudo} gagne la manche`} />
    </div>
  );
}

/** Un joueur à sa place : son pion et sa crème, son nom, et dessous ce qui compte à cet instant. `role` : ce que joue le pion. */
function TelePlace({ joueur, place, rang, role, eclats, tartes, ficele, coche, regard, children }: { joueur: JoueurAffiche; place: Place; rang: number; role: string; eclats?: ProjectileRoulette; tartes: number; ficele?: boolean; coche?: boolean; regard: Regard; children: ReactNode }) {
  return (
    <li className={`rlt-tele-joueur rlt-tele-joueur--${role}`} style={{ left: place.x, top: place.y, "--pion": `${place.taille}px`, "--grandit": Math.max(1.1, 250 / place.taille), "--delai": `${((rang * 370) % 1000) - 1000}ms` } as CSSProperties}>
      <Flaque tartes={tartes} />
      <span className="rlt-tele-joueur__corps"><PionTarte joueur={joueur} tartes={tartes} ficele={ficele} coche={coche} delai={(rang * 0.37) % 1} regard={regard} /></span>
      {eclats && <TeleEclats quoi={eclats} />}
      <span className="rlt-tele-joueur__nom" aria-hidden="true" style={{ "--m": lettresMoyennes(joueur.pseudo) } as CSSProperties}>{joueur.pseudo}</span>
      {children}
    </li>
  );
}

/** Il vit le tir : il guette le canon, il tremble, il prend le coup ou il en rit. */
function TeleJoueur({ v, j, joueur, place, point, rang, arrive }: { v: VueJeuTele; j: JoueurRoulette; joueur: JoueurAffiche; place: Place; point: Point; rang: number; arrive: boolean }) {
  const { verdict } = v;
  const sort = arrive ? verdict?.projectile : undefined;
  const vise = v.cibleId === j.joueurId;
  const cible = vise && (v.mode === "verdict" || (v.mode === "tir" && arrive));
  // La vue du verdict compte déjà la tarte, la vie perdue et celle qui revient : rien n’en paraît avant l’impact.
  const avant = v.mode === "verdict" && !arrive;
  const enAttente = avant && vise && verdict?.projectile === "tarte";
  const tartes = j.tartes - (enAttente ? 1 : 0);
  const vies = avant && verdict?.revenantId === j.joueurId ? 0 : j.vies + (enAttente ? (verdict?.degats ?? 0) : 0);
  const gain = sort ? (verdict?.gains.find((g) => g.joueurId === j.joueurId)?.gain ?? 0) : 0;
  const role = cible ? (sort === "tarte" ? "entarte" : sort === "confettis" ? "fete" : "cible") : vies <= 0 ? "hors" : sort === "tarte" ? "rit" : v.mode !== "charge" && v.actifId === j.joueurId ? "actif" : "attend";
  // Qui joue regarde le canon ; tant qu’il tourne, tout le monde aussi.
  const vers = vise || v.actifId === j.joueurId || (v.mode === "tir" && !arrive) ? PIVOT : point;
  const regard = !cible ? regardVers(vers.x - place.x, vers.y - teteDe(place).y) : sort === "confettis" ? "haut" : "surpris";
  return (
    <TelePlace joueur={joueur} place={place} rang={rang} role={role} eclats={cible ? sort : undefined} tartes={tartes} ficele={j.ficele} coche={v.mode === "choix" && v.parieurs.includes(j.joueurId)} regard={regard}>
      {gain > 0 && role !== "entarte" ? <b className="rlt-tele-joueur__gain">{signe(gain)}</b> : vies <= 0 && j.serie !== null ? <SerieParis serie={j.serie} /> : <ViesTarte vies={vies} viesMax={j.viesMax} />}
    </TelePlace>
  );
}

/** Ce qu’il y a dans le canon : chacun compte, puis il gobe tout. En éventail au-dessus de sa gueule. */
function TeleCharge({ tartes, confettis, dureeMs }: { tartes: number; confettis: number; dureeMs: number }) {
  const lot = Array.from({ length: tartes + confettis }, (_, i): ProjectileRoulette => (i < tartes ? "tarte" : "confettis"));
  const pas = Math.min(26, 150 / Math.max(1, lot.length - 1));
  return (
    <span className="rlt-tele-charge" style={{ "--duree": `${dureeMs}ms`, "--cote": `${Math.min(150, Math.round(6 * pas))}px` } as CSSProperties} aria-hidden="true">
      {lot.map((quoi, i) => <span key={i} style={{ "--rang": i, "--angle": `${(i - (lot.length - 1) / 2) * pas}deg` } as CSSProperties}><DessinProjectile quoi={quoi} /></span>)}
    </span>
  );
}

/** Le mot arrive avec le projectile, jamais avant. Dessous, ce que ce tir change à la partie. */
function TeleVerdict({ r, joueurDe }: { r: NonNullable<VueJeuTele["verdict"]>; joueurDe: JoueurDe }) {
  const suite = r.revenantId ? `${joueurDe(r.revenantId).pseudo} revient en jeu\u00a0!` : r.elimine ? "C’était sa dernière vie." : r.degats > 1 ? "Deux vies d’un coup\u00a0!" : r.rejoue ? `${joueurDe(r.tireurId).pseudo} rejoue.` : null;
  return <TeleTitre titre={r.projectile === "tarte" ? `Splatch\u00a0! ${joueurDe(r.cibleId).pseudo}` : "Des confettis\u00a0!"} apres={suite} />;
}

/** Au point d’impact : la crème gicle, les confettis volent. En gerbe vers le haut : dessous, il y a le nom et les points. */
const ECLATS = [[-88, 215], [-54, 262], [-22, 196], [12, 238], [46, 205], [79, 268], [102, 190], [-38, 142], [64, 138], [-70, 168], [-106, 176], [28, 150]] as const;
const PAPIERS = ["ciel", "pomme", "rose", "lagon", "lilas"] as const;

const TeleEclats = ({ quoi }: { quoi: ProjectileRoulette }) => (
  <span className={quoi === "tarte" ? "rlt-tele-eclats" : "rlt-tele-eclats rlt-tele-eclats--papier"} aria-hidden="true">
    {ECLATS.map(([angle, portee], i) => <i key={angle} style={{ "--angle": `${angle}deg`, "--portee": `${-portee}px`, ...(quoi === "confettis" && { background: `var(--j-${PAPIERS[i % PAPIERS.length]})` }) } as CSSProperties} />)}
  </span>
);

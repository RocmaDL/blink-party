"use client";

// « Balade ministère » à la télé : la balade filmée, nue, entre deux paupières ; puis la carte du lieu, où tombent les épingles.

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import type { JoueurPublic, VueTeleBaladeMystere } from "@blink/shared";
import { BlocTitre, Classement, Colline, lettresMoyennes, Minuteur, PionJoueur, Presence, useSortie } from "../../composants";
import type { Regard } from "../../da";
import { nombre } from "../../lib/format";
import { useCompteARebours } from "../../lib/horloge";
import { sonCoupeDepuis } from "../../lib/son";
import { useMusique } from "../../lib/use-musique";
import type { CommandesCarte } from "../../lib/use-gestes-carte";
import { ecranBalade, prochainChangement } from "../balade-rideau";
import type { PropsMiniJeuTele } from "../types";
import { lireVue } from "../vue";
import { CarteMonde, Epingle, VUE_MONDE, vueSur } from "./carte";
import { chargerDetail } from "./dessin";
import { LecteurBalade, type LectureBalade } from "./lecteur";
import { MUSIQUE_BALADE } from "./musique";
import { arrondi, humeur, km, nomBalade, NOM_MS, placesReperes, PLONGEON_APRES_MS, PLONGEON_MS, pts, reperes } from "./partage";
import "./carte.css";
import "./tele-balade.css";

/** Le plus petit nom lisible du canapé (DESIGN.md, `--tv-min`). */
const TEXTE_TELE = 36;
/** Aucun nom dans l’arrondi, sous le crédit de la vidéo, ni sur les bords qu’une télé peut rogner. */
const sansNom = ({ largeur, hauteur }: { largeur: number; hauteur: number }) => [
  { x0: 0, y0: hauteur - 124, x1: 1_000, y1: hauteur },
  { x0: 0, y0: hauteur - 54, x1: largeur, y1: hauteur },
  { x0: 0, y0: 0, x1: 96, y1: hauteur },
  ...arrondi({ largeur }),
];
/** La chute de la feuille de la révélation (`bm-tele-tombe`, 380 ms), avec de la marge pour une télé lente. */
const FEUILLE_MS = 500;

type VideoBalade = { id: string; debut: number; son: boolean } | null;

/** À la révélation, la rue et l’équipe restent dessous le temps que la feuille tombe ; la balade suivante se charge ensuite, bien cachée. */
function useVideo(voulue: VideoBalade, revelation: boolean): VideoBalade {
  const [dessous, setDessous] = useState<VideoBalade>(null);
  const cle = JSON.stringify(voulue);
  useEffect(() => {
    const id = window.setTimeout(() => setDessous(JSON.parse(cle) as VideoBalade), FEUILLE_MS);
    return () => window.clearTimeout(id);
  }, [cle]);
  return revelation ? dessous : voulue;
}

export function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTeleBaladeMystere>(vue, ["intro", "jeu", "resultats"]);
  const ouverture = useCompteARebours(v?.etape === "jeu" && v.mode === "devinette" ? v.ouvertA : null, maintenant);
  const [lecture, setLecture] = useState<LectureBalade | null>(null);
  const joueur = (id: string) => etat.joueurs.find((j) => j.id === id);
  // Dès l’intro : la carte détaillée sera prête à la première révélation.
  useEffect(() => void chargerDetail(), []);
  const revelation = v?.etape === "jeu" && v.mode === "revelation";
  const video = useVideo(v?.etape !== "jeu" ? null : v.mode === "devinette" ? { ...v.video, son: v.son } : v.prochaine, revelation);

  if (!v || v.etape === "intro") return <TeleIntro joueurs={etat.joueurs} />;

  if (v.etape === "jeu") {
    // Le lecteur reste en place de la révélation à la balade suivante : le déplacer dans la page rechargerait la vidéo.
    return (<>
      <div className="bm-scene" aria-hidden="true">
        {/* Un aperçu n’a pas de vidéo : son identifiant est vide. */}
        {video?.id && <LecteurBalade key={`${video.id}-${video.debut}`} id={video.id} debut={video.debut} son={video.son} ouverte={v.mode === "devinette" && ouverture === 0 && maintenant() >= v.ouvertA} coupe={sonCoupeDepuis(etat.reglages)} maintenant={maintenant} surLecture={setLecture} />}
      </div>
      <Presence duree={FEUILLE_MS}>
        {v.mode === "devinette" && <TeleDevinette key={`${v.entrainement}-${v.manche}`} v={v} joueurs={etat.joueurs} maintenant={maintenant} departDans={ouverture ?? 0} litDepuis={lecture?.id === v.video.id ? lecture.litDepuis : null} />}
      </Presence>
      {v.mode === "revelation" && <TeleRevelation key={`${v.entrainement}-${v.manche}`} v={v} joueurs={etat.joueurs} />}
    </>);
  }

  const premier = joueur(v.classement[0]?.joueurId ?? "");
  return (
    <div className="bm-tele-resultats">
      <BlocTitre titre="Balade ministère" />
      <Classement
        variante="ecran"
        etiquette="Classement de la balade"
        issue={v.issue}
        lignes={v.classement.flatMap((c) => {
          const j = joueur(c.joueurId);
          return j ? [{ joueur: j, valeur: nombre(c.total) }] : [];
        })}
      />
      <p className="sr-only">
        {v.issue.gagnant && premier && `${premier.pseudo} gagne avec ${pts(v.classement[0]!.total)}. `}
        {v.meilleure && `Épingle la plus proche\u00a0: ${joueur(v.meilleure.joueurId)?.pseudo ?? "un joueur"}, à ${km(v.meilleure.distanceKm)} de ${v.meilleure.ville}.`}
      </p>
    </div>
  );
}

// ---------- Introduction ----------

/** La règle sans un mot : deux épingles, le vrai lieu, deux traits ; le plus court gagne. */
const EXEMPLE = { but: { lat: 41, lon: 14, ville: "", pays: "", chaine: "" }, loin: { lat: -25, lon: 134 }, pres: { lat: 14, lon: -9 } };
/** Le drapeau est levé, puis la démonstration recommence. */
const EXEMPLE_LEVE_MS = 2_000;
const EXEMPLE_MS = 5_200;

function TeleIntro({ joueurs }: { joueurs: JoueurPublic[] }) {
  const [temps, setTemps] = useState(0);
  /** Avant le drapeau, personne ne sait encore qui a vu juste. */
  const leve = temps % 2 === 1;
  useEffect(() => {
    const id = window.setTimeout(() => setTemps((n) => n + 1), leve ? EXEMPLE_MS - EXEMPLE_LEVE_MS : EXEMPLE_LEVE_MS);
    return () => window.clearTimeout(id);
  }, [temps, leve]);
  const estimations = [EXEMPLE.pres, EXEMPLE.loin].flatMap((p, i) => (joueurs[i] ? [{ ...p, joueurId: joueurs[i].id, distanceKm: 1 + i * 9_000, points: 0 }] : []));
  return (
    <div className="bm-tele-intro">
      <CarteMonde depart={VUE_MONDE} texte={null} surcouche={(ou, cadre) => <g key={temps >> 1}>{reperes(EXEMPLE.but, estimations, joueurs, 50, (i) => [1_700, 900, 300][i + 1]!, (i) => 2_700 - i * 500, leve ? humeur : () => "bas")(ou, cadre)}</g>} />
    </div>
  );
}

// ---------- Révélation ----------

type VueRevelation = Extract<VueTeleBaladeMystere, { mode: "revelation" }>;

/** Les épingles tombent de la plus loin à la plus proche, qui se fait attendre. */
const CHUTE_MS = 170;

/** Le lieu en géant, sa carte dessous. Le fond est plein : la balade suivante se charge derrière. */
function TeleRevelation({ v, joueurs }: { v: VueRevelation; joueurs: JoueurPublic[] }) {
  const joueur = (id: string) => joueurs.find((j) => j.id === id);
  const sansEpingle = v.sansEpingle.flatMap((id) => joueur(id) ?? []);
  const carte = useRef<CommandesCarte>(null);
  const lieux = useRef([v.lieu, ...v.estimations]);
  useEffect(() => {
    const id = window.setTimeout(() => carte.current?.aller(vueSur(lieux.current, 170, 16), PLONGEON_MS), PLONGEON_APRES_MS);
    return () => window.clearTimeout(id);
  }, []);
  const n = v.estimations.length;
  const points = (e: { points: number }) => !v.entrainement && <span className="bm-tele-points">+{nombre(e.points)}</span>;
  const chute = (i: number) => (i < 0 ? NOM_MS - 100 : NOM_MS + 550 + (n - 1 - i) * CHUTE_MS + (i === 0 && n > 1 ? 350 : 0));
  return (
    <div className={v.entrainement ? "bm-revelation bm-revelation--essai" : "bm-revelation"}>
      <h2 className="bm-tele-lieu" style={{ "--n": v.lieu.ville.length } as CSSProperties}>
        {v.lieu.ville} <span>{v.lieu.pays}</span>
      </h2>
      <div className="bm-revelation__carte">
        <CarteMonde etiquette={`Carte\u00a0: ${v.lieu.ville}, ${v.lieu.pays}`} depart={VUE_MONDE} texte={TEXTE_TELE} commandes={carte} surcouche={reperes(v.lieu, v.estimations, joueurs, 96, chute)} obstacles={(ou, cadre) => [...placesReperes(v.lieu, v.estimations, 96)(ou, cadre), ...sansNom(cadre)]} />
        <p className="bm-tele-credit">Vidéo{"\u00a0"}: {v.lieu.chaine} sur YouTube</p>
      </div>
      <ol className="bm-tele-distances" aria-label="De l’épingle la plus proche à la plus loin">
        {v.estimations.map((e, i) => {
          const j = joueur(e.joueurId);
          const distance = km(e.distanceKm);
          return j && (
            <li key={j.id} style={{ "--n": distance.length, animationDelay: `${chute(i) + 320}ms` } as CSSProperties}>
              <PionJoueur joueur={j} regard={i === 0 ? humeur(0, e.distanceKm) : "gauche"} delai={(i * 0.37) % 1} />
              {/* Le nom du plus proche ; les autres se reconnaissent à leur pion. */}
              <span className={i > 0 ? "sr-only" : "bm-tele-nom"} style={{ "--m": lettresMoyennes(j.pseudo) } as CSSProperties}>{j.pseudo}{i === 0 && points(e)}</span>
              <b>{distance}</b>
              {i > 0 && points(e)}
            </li>
          );
        })}
        {sansEpingle.length > 0 && (
          <li className="bm-tele-sans" style={{ animationDelay: `${NOM_MS + 550}ms` }}>
            {sansEpingle.map((j) => <PionJoueur key={j.id} joueur={j} regard="decu" />)}
            <span>Sans épingle<span className="sr-only">{"\u00a0"}: {sansEpingle.map((j) => j.pseudo).join(", ")}</span></span>
          </li>
        )}
      </ol>
      <p className="sr-only">{nomBalade(v)}</p>
    </div>
  );
}

// ---------- Devinette ----------

type VueDevinette = Extract<VueTeleBaladeMystere, { mode: "devinette" }>;

/** Les yeux partout : chacun cherche où il est, à son rythme. */
const GUET: readonly Regard[] = ["haut-gauche", "haut", "droite", "haut-droite", "gauche", "haut"];

function useGuet(actif: boolean): number {
  const [coup, setCoup] = useState(0);
  useEffect(() => {
    if (!actif || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setCoup((c) => c + 1), 420);
    return () => window.clearInterval(id);
  }, [actif]);
  return coup;
}

/** La balade en plein écran. Si la vidéo ne se lance pas, les indices la remplacent : la manche se joue quand même. */
function TeleDevinette({ v, joueurs, maintenant, departDans, litDepuis }: { v: VueDevinette; joueurs: JoueurPublic[]; maintenant: () => number; departDans: number; litDepuis: number | null }) {
  // `departDans` vient d’un compte à rebours qui part après la première image : sans ce calcul, le rideau s’ouvrait un
  // instant sur « La vidéo ne se lance pas » et ses deux indices.
  const enChargement = Math.max(departDans, Math.ceil((v.ouvertA - maintenant()) / 1000)) > 0;
  const [, redessiner] = useState(0);
  const rafraichir = useCallback(() => redessiner((n) => n + 1), []);
  const moment = { maintenant: maintenant(), ouvertA: v.ouvertA, litDepuis };
  // Le classement provisoire ne laisse sa place qu’au départ.
  const ecran = v.classement && enChargement ? "rideau" : ecranBalade(moment);
  // La vidéo ne se lance pas : la rue ne fait aucun bruit, la musique la remplace. Rendue dès que la feuille tombe : l’hôte joue la
  // même à la révélation, et l’arrêter après lui la couperait pour de bon.
  const sort = useSortie();
  useMusique(ecran === "indices" && v.son && !sort ? MUSIQUE_BALADE : null);
  const changeA = prochainChangement(moment);
  useEffect(() => {
    if (changeA === null) return;
    const id = window.setTimeout(rafraichir, Math.max(0, changeA - maintenant()) + 20);
    return () => window.clearTimeout(id);
  }, [changeA, maintenant, rafraichir]);
  const coup = useGuet(ecran !== "video");
  const equipe = joueurs.filter((j) => v.finis.includes(j.id) || v.poses.includes(j.id) || v.attendus.includes(j.id));
  // Gardé jusqu’au bout du lever de rideau : il part avec lui.
  const provisoire = ecran !== "indices" ? v.classement : null;
  return (
    <div className={`bm-devinette bm-devinette--${ecran}`}>
      {/* La paupière du haut cache aussi l’écran de démarrage du lecteur. */}
      <div className={provisoire ? "bm-rideau bm-rideau--classement" : "bm-rideau"} aria-hidden={ecran === "video"}>
        {provisoire ? (<>
          <BlocTitre titre="Avant la dernière balade" sousTitre="Elle rapporte des points doubles." />
          <Classement
            variante="ecran"
            etiquette="Classement provisoire"
            lignes={provisoire.flatMap((c) => {
              const j = joueurs.find((x) => x.id === c.joueurId);
              return j ? [{ joueur: j, valeur: nombre(c.total) }] : [];
            })}
          />
        </>) : (
          <div className="bm-tele-question" data-repli={ecran === "indices" || undefined} role="status">
            <h2>Où sommes-nous{"\u00a0"}?</h2>
            <p>{ecran === "indices" ? "La vidéo ne se lance pas. Devinez avec ces deux indices." : "Posez vos épingles sur vos téléphones"}</p>
            {ecran === "indices" && <TeleIndices indices={v.secours} />}
          </div>
        )}
      </div>
      {/* La même équipe d’un bout à l’autre : rideau levé, elle s’assied au premier rang. */}
      <div className="bm-tele-equipe">
        <Colline
          joueurs={equipe}
          faits={new Set(v.finis)}
          statut="a fini"
          attente="cherche"
          regards={ecran === "video" ? undefined : new Map(equipe.filter((j) => !v.finis.includes(j.id)).map((j, i) => [j.id, GUET[Math.floor((coup + i * 3) / 4) % GUET.length]!]))}
          mots={new Map(equipe.filter((j) => v.poses.includes(j.id) && !v.finis.includes(j.id)).map((j) => [j.id, <TelePose key={j.id} couleur={j.couleur} />]))}
        />
      </div>
      <p className="bm-tele-manche">
        {!v.entrainement && (ecran === "video" || !provisoire) && <span className="bm-tele-repere" aria-hidden="true">{v.manche + 1}/{v.manches}{v.fois === 2 && " ×2"}</span>}
        <span className="sr-only">{nomBalade(v)}</span>
      </p>
      {ecran === "video" && <TeleIndices indices={v.indices} />}
      <div className="bm-tele-temps">
        {enChargement
          ? <Minuteur key="depart" variante="chiffre" finA={v.ouvertA} urgentMs={0} maintenant={maintenant} etiquette="Départ" />
          : <Minuteur key="fin" discret variante="chiffre" finA={v.finMancheA} maintenant={maintenant} />}
      </div>
    </div>
  );
}

function TeleIndices({ indices }: { indices: readonly string[] }) {
  return <ul className="bm-tele-indices" role="status">{indices.map((i) => <li key={i}>{i}</li>)}</ul>;
}

/** Une épingle au-dessus de la tête : la sienne est posée. */
function TelePose({ couleur }: { couleur: string }) {
  return (
    <>
      <svg className="bm-tele-pose" viewBox="-14 -35 28 38" aria-hidden="true"><Epingle couleur={`var(--j-${couleur})`} /></svg>
      <span className="sr-only">, épingle posée</span>
    </>
  );
}

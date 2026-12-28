"use client";

// Écrans web du mini-jeu « Balade ministère » (créé par « npm run nouveau-mini-jeu »).
// Télé : la balade filmée (lecteur YouTube intégré) pendant la devinette, puis la carte du lieu et des épingles.
// Téléphone : une carte du monde à déplacer et zoomer, un appui pose l’épingle, « Valider » l’envoie.
// Le serveur décide de tout : on affiche la dernière `vue` reçue, aucun score n’est calculé ici.
// Interface : composants de la bibliothèque (src/composants, REGISTRE.md). La carte et le lecteur vidéo sont propres au jeu.

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as EvenementPointeur } from "react";
import type {
  EstimationBalade,
  JoueurPublic,
  LieuBalade,
  MessageBaladeMystere,
  PositionBalade,
  SerieBalade,
  TourBalade,
  VueTeleBaladeMystere,
  VueTelephoneBaladeMystere,
} from "@blink/shared";
import { BlocTitre, Bouton, CadreMedia, Classement, Colonnes, EcranCentre, Gabarit, Icone, ListeJoueurs, Minuteur } from "../../composants";
import { nombre } from "../../lib/format";
import { useCompteARebours } from "../../lib/horloge";
import type { ModuleMiniJeu, PropsMiniJeuTele, PropsMiniJeuTelephone } from "../types";
import { ecranBalade, prochainChangement } from "../balade-rideau";
import { useEnvoi } from "../envoi";
import { lireVue } from "../vue";
import {
  Epingle,
  Drapeau,
  PionCarte,
  FondCarte,
  HAUTEUR_CARTE,
  LARGEUR_CARTE,
  bornerVue,
  deprojeter,
  projeter,
  vuePour,
  zoomerAutour,
  vueDepart,
  type Vue2D,
} from "./carte";
import "./tele-balade.css";
import "./telephone-balade.css";

const km = (d: number) => `${nombre(d)}\u00a0km`;
/** « 0 pt », « 1 pt », « 2 pts » : le pluriel français commence à 2. */
const pts = (p: number) => `${nombre(p)}\u00a0${Math.abs(p) >= 2 ? "pts" : "pt"}`;

// ---------- Lecteur YouTube ----------

/** Sans image nouvelle depuis ce délai, la vidéo est considérée comme arrêtée (le lecteur donne sa position 1 à 4 fois par seconde). */
const SILENCE_MS = 4000;

/** Message du lecteur intégré (`enablejsapi=1`) : son état, sa position, une erreur. */
interface MessageLecteur {
  event?: string;
  info?: { playerState?: number; currentTime?: number } | number | null;
}

/** Volume de la balade, de 0 à 100. */
const VOLUME = 70;

/** Depuis quand la vidéo `id` avance sans arrêt (heure du serveur) ; `null` si elle n’avance pas. */
interface LectureBalade {
  id: string;
  litDepuis: number | null;
}

/**
 * Balade filmée, lue sans contrôles ni clavier, recadrée (agrandie de 20 %) pour cacher le logo que le lecteur affiche
 * sur ses bords. Elle se lance pendant la révélation précédente, cachée et muette : au lever du rideau, le bouton pause
 * et le titre que YouTube montre à chaque démarrage ont disparu (voir `balade-rideau.ts`).
 *
 * La lecture démarre en muet, seul mode toujours autorisé. Le son est rétabli tout de suite, volume à zéro : si le
 * navigateur le refuse, la vidéo s’arrête sous le rideau et repart muette. Le volume monte à l’ouverture.
 */
function LecteurBalade({ id, debut, son, ouverte, maintenant, surLecture }: { id: string; debut: number; son: boolean; ouverte: boolean; maintenant: () => number; surLecture: (l: LectureBalade) => void }) {
  const cadre = useRef<HTMLIFrameElement>(null);
  const src = useMemo(() => {
    const p = new URLSearchParams({
      start: String(debut),
      autoplay: "1",
      mute: "1",
      controls: "0",
      disablekb: "1",
      fs: "0",
      iv_load_policy: "3",
      rel: "0",
      playsinline: "1",
      enablejsapi: "1",
    });
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?${p.toString()}`;
  }, [id, debut]);

  const commander = useCallback((func: string, args: unknown[] = []) => {
    cadre.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), "*");
  }, []);

  /**
   * La vidéo avance-t-elle vraiment ? Une page intégrée qui ne se charge pas ne prévient pas : réseau coupé, vidéo
   * retirée, lecture refusée, tout finit en cadre noir. On n’affiche donc la vidéo que tant que le lecteur donne signe de vie.
   */
  useEffect(() => {
    let etat = -1;
    let position: number | null = null;
    let dernierSigne: number | null = null;
    let vivait = false;
    let sonDemande = false;
    // Les sous-titres se rallument au début de la lecture, et les réglages d’adresse n’y font rien : on retire le module.
    const sansSousTitres = () => {
      commander("unloadModule", ["captions"]);
      commander("setOption", ["captions", "track", {}]);
    };
    const surMessage = (e: MessageEvent) => {
      if (e.source !== cadre.current?.contentWindow || typeof e.data !== "string") return;
      let m: MessageLecteur;
      try {
        m = JSON.parse(e.data) as MessageLecteur;
      } catch {
        return;
      }
      if (m.event === "onError") dernierSigne = null;
      if (!m.info || typeof m.info !== "object") return;
      if (typeof m.info.playerState === "number" && m.info.playerState !== etat) {
        etat = m.info.playerState;
        if (etat === 1) {
          sansSousTitres();
          if (son && !sonDemande) {
            sonDemande = true;
            commander("setVolume", [0]);
            commander("unMute");
          }
        } else if (etat === 2) {
          // Arrêtée : le navigateur refuse le son. Une balade muette vaut mieux qu’une image fixe.
          commander("mute");
          commander("playVideo");
        }
      }
      if (typeof m.info.currentTime !== "number" || m.info.currentTime === position) return;
      if (position !== null && etat === 1) dernierSigne = performance.now();
      position = m.info.currentTime;
    };
    window.addEventListener("message", surMessage);
    const minuteur = window.setInterval(() => {
      // Le lecteur ne parle qu’à qui s’annonce, et seulement une fois prêt : on s’annonce jusqu’au premier message.
      if (position === null) cadre.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*");
      const vit = dernierSigne !== null && performance.now() - dernierSigne < SILENCE_MS;
      if (vit === vivait) return;
      vivait = vit;
      surLecture({ id, litDepuis: vit ? maintenant() : null });
    }, 250);
    return () => {
      window.removeEventListener("message", surMessage);
      window.clearInterval(minuteur);
    };
  }, [id, son, commander, maintenant, surLecture]);

  useEffect(() => {
    if (ouverte && son) commander("setVolume", [VOLUME]);
  }, [ouverte, son, commander]);

  return (
    <iframe
      ref={cadre}
      src={src}
      title="Balade filmée"
      allow="autoplay; encrypted-media"
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}

const POINTS: Record<SerieBalade, string> = { premiere: "", double: ", points doubles", finale: ", points triples" };
/** « Balade 4, points doubles ». Leur nombre dépend de la vitesse des joueurs : on ne l’annonce pas. */
const nomBalade = (v: TourBalade) => `${v.serie === "finale" ? "Dernière balade" : `Balade\u00a0${v.manche + 1}`}${POINTS[v.serie]}`;

// ---------- Carte de révélation (télé et téléphone) ----------

function CarteRevelation({
  lieu,
  estimations,
  joueurs,
  className,
  taillePion = 40,
}: {
  lieu: LieuBalade;
  estimations: EstimationBalade[];
  joueurs: JoueurPublic[];
  className: string;
  /** Hauteur d’un pion en unités du canevas (1000 de large) : plus grand sur la petite carte du téléphone. */
  taillePion?: number;
}) {
  const pLieu = projeter(lieu);
  const points = estimations
    .map((e) => ({ e, xy: projeter(e) }))
    .filter((x): x is { e: EstimationBalade; xy: [number, number] } => x.xy !== null);
  const vue = vuePour([...(pLieu ? [pLieu] : []), ...points.map((p) => p.xy)], 7);
  const inv = 1 / vue.k;
  return (
    <svg className={className} viewBox={`0 0 ${LARGEUR_CARTE} ${HAUTEUR_CARTE}`} role="img" aria-label={`Carte\u00a0: ${lieu.ville}, ${lieu.pays}`}>
      <g transform={`translate(${vue.x} ${vue.y}) scale(${vue.k})`}>
        <FondCarte trait={0.6 * inv} />
        {pLieu &&
          points.map(({ e, xy }) => (
            <line key={`l-${e.joueurId}`} x1={xy[0]} y1={xy[1]} x2={pLieu[0]} y2={pLieu[1]} className="bm-trait" strokeWidth={2 * inv} strokeDasharray={`${6 * inv} ${5 * inv}`} />
          ))}
        {pLieu && <Drapeau x={pLieu[0]} y={pLieu[1]} echelle={inv} taille={taillePion * 0.9} />}
        {points.map(({ e, xy }) => {
          const j = joueurs.find((x) => x.id === e.joueurId);
          return j ? <PionCarte key={e.joueurId} x={xy[0]} y={xy[1]} astre={j.astre} couleur={j.couleur} echelle={inv} taille={taillePion} /> : null;
        })}
      </g>
    </svg>
  );
}

// ---------- Télé ----------

function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTeleBaladeMystere>(vue, ["intro", "jeu", "resultats"]);
  const ouverture = useCompteARebours(v?.etape === "jeu" && v.mode === "devinette" ? v.ouvertA : null, maintenant);
  const [lecture, setLecture] = useState<LectureBalade | null>(null);
  const joueur = (id: string) => etat.joueurs.find((j) => j.id === id);

  if (!v || v.etape === "intro") {
    return (
      <div className="bm-tele-intro" aria-hidden="true">
        <svg viewBox={`0 0 ${LARGEUR_CARTE} ${HAUTEUR_CARTE}`} className="bm-tele-intro__carte">
          <FondCarte trait={0.6} />
        </svg>
      </div>
    );
  }

  if (v.etape === "jeu") {
    // Le lecteur reste en place de la révélation à la balade suivante : le déplacer dans la page rechargerait la vidéo.
    const video = v.mode === "devinette" ? { ...v.video, son: v.son } : v.prochaine;
    return (<>
      <div className="bm-scene" aria-hidden="true">
        {video && <LecteurBalade key={`${video.id}-${video.debut}`} id={video.id} debut={video.debut} son={video.son} ouverte={v.mode === "devinette" && (ouverture ?? 0) <= 0} maintenant={maintenant} surLecture={setLecture} />}
      </div>
      {v.mode === "devinette"
        ? <TeleDevinette key={v.manche} v={v} joueurs={etat.joueurs} maintenant={maintenant} departDans={ouverture ?? 0} litDepuis={lecture?.id === v.video.id ? lecture.litDepuis : null} />
        : <TeleRevelation v={v} joueurs={etat.joueurs} />}
    </>);
  }

  return (
    <Classement
      variante="ecran"
      etiquette="Classement de la balade"
      issue={v.issue}
      lignes={v.classement.flatMap((c) => {
        const j = joueur(c.joueurId);
        return j ? [{ joueur: j, valeur: pts(c.total) }] : [];
      })}
      surtitre={v.lieux.length > 1 ? `${v.lieux.length} balades` : undefined}
      note={v.meilleure && `Épingle la plus proche\u00a0: ${joueur(v.meilleure.joueurId)?.pseudo ?? "un joueur"}, à ${km(v.meilleure.distanceKm)} de ${v.meilleure.ville}.`}
    />
  );
}

type VueRevelation = Extract<VueTeleBaladeMystere, { mode: "revelation" }>;

/** Le lieu et les épingles. Le fond est plein : la balade suivante se charge derrière. */
function TeleRevelation({ v, joueurs }: { v: VueRevelation; joueurs: JoueurPublic[] }) {
  const joueur = (id: string) => joueurs.find((j) => j.id === id);
  const sansEpingle = v.sansEpingle.flatMap((id) => joueur(id)?.pseudo ?? []);
  return (<>
    <div className="bm-tele-fond" aria-hidden="true" />
    <div className="bm-tele-dessus">
      <Colonnes
        variante="large"
        gauche={
          <div className="bm-revelation">
            <BlocTitre variante="reponse" surtitre={nomBalade(v)} titre={v.lieu.ville} sousTitre={v.lieu.pays} />
            <CadreMedia variante="libre" legende={`Vidéo\u00a0: ${v.lieu.chaine} sur YouTube`}>
              <CarteRevelation lieu={v.lieu} estimations={v.estimations} joueurs={joueurs} className="bm-carte" />
            </CadreMedia>
          </div>
        }
        droite={<>
          <ListeJoueurs
            variante="compacte"
            etiquette="Épingles de la balade"
            lignes={v.estimations.flatMap((e) => {
              const j = joueur(e.joueurId);
              return j ? [{ joueur: j, statut: km(e.distanceKm), valeur: `+${nombre(e.points)}` }] : [];
            })}
          />
          {sansEpingle.length > 0 && <p className="bm-tele-doux">Sans épingle{"\u00a0"}: {sansEpingle.join(", ")}</p>}
        </>}
      />
    </div>
  </>);
}

type VueDevinette = Extract<VueTeleBaladeMystere, { mode: "devinette" }>;

/** La balade en plein écran. Si la vidéo ne se lance pas, deux indices la remplacent : la manche se joue quand même. */
function TeleDevinette({ v, joueurs, maintenant, departDans, litDepuis }: { v: VueDevinette; joueurs: JoueurPublic[]; maintenant: () => number; departDans: number; litDepuis: number | null }) {
  // `departDans` vient d’un compte à rebours qui part après la première image : sans ce calcul, le rideau s’ouvrait un
  // instant sur « La vidéo ne se lance pas » et ses deux indices.
  const reste = Math.max(departDans, Math.ceil((v.ouvertA - maintenant()) / 1000));
  const enChargement = reste > 0;
  const suite = v.serie === "finale" ? "Une dernière balade, points triples." : `Seconde série\u00a0: points doubles, ${Math.round((v.finMancheA - v.ouvertA) / 1000)}\u00a0secondes par balade.`;
  const [, redessiner] = useState(0);
  const moment = { maintenant: maintenant(), ouvertA: v.ouvertA, litDepuis };
  const ecran = ecranBalade(moment);
  const changeA = prochainChangement(moment);
  useEffect(() => {
    if (changeA === null) return;
    const id = window.setTimeout(() => redessiner((n) => n + 1), Math.max(0, changeA - maintenant()) + 20);
    return () => window.clearTimeout(id);
  }, [changeA, maintenant]);
  return (
    <div className="bm-tele-devinette">
      {ecran === "indices" && (
        <div className="bm-tele-repli" data-repli role="status">
          <BlocTitre surtitre="La vidéo ne se lance pas. Devine avec ces deux indices." titre={"Où se passe la balade\u00a0?"} />
          <div className="bm-tele-indices">
            {v.indices.map((indice) => <p key={indice}>{indice}</p>)}
          </div>
        </div>
      )}
      {/* Rideau pendant le chargement : il cache aussi l’écran de démarrage du lecteur. */}
      <div className={`bm-tele-chargement ${ecran === "rideau" ? "" : "bm-tele-chargement--fini"}`} aria-hidden={ecran !== "rideau"}>
        {v.classement ? (
          <div className="bm-tele-chargement__classement">
            <Classement
              variante="ecran"
              etiquette="Classement provisoire"
              surtitre={v.serie === "finale" ? "Avant la dernière balade" : "À la fin de la première série"}
              lignes={v.classement.flatMap((c) => {
                const j = joueurs.find((x) => x.id === c.joueurId);
                return j ? [{ joueur: j, valeur: pts(c.total) }] : [];
              })}
              note={`${suite} Départ dans ${Math.max(1, reste)}\u00a0s.`}
            />
          </div>
        ) : (<>
          <svg viewBox={`0 0 ${LARGEUR_CARTE} ${HAUTEUR_CARTE}`} className="bm-tele-chargement__carte" aria-hidden="true">
            <FondCarte trait={0.6} />
          </svg>
          <div className="bm-tele-chargement__texte">
            <BlocTitre centre titre="La balade commence…" sousTitre="Regarde bien, puis pose ton épingle sur la carte de ton téléphone." />
          </div>
        </>)}
      </div>
      <div className="bm-tele-bandeau" aria-hidden="true" />
      {/* Le classement provisoire prend tout l’écran : il annonce lui-même le départ. */}
      {!(enChargement && v.classement) && <div className="bm-tele-devinette__bas">
        <p className="bm-tele-manche">
          {nomBalade(v)}
          {enChargement && <span className="bm-tele-doux">départ dans</span>}
          <Minuteur variante="chiffre" finA={enChargement ? v.ouvertA : v.finMancheA} urgentMs={enChargement ? 0 : undefined} maintenant={maintenant} />
        </p>
        <ListeJoueurs
          variante="rangee"
          etiquette="Épingles posées"
          lignes={joueurs.filter((j) => v.repondus.includes(j.id) || v.attendus.includes(j.id)).map((j) => {
            const pose = v.repondus.includes(j.id);
            return { joueur: j, statut: pose ? "a posé son épingle" : "cherche", accent: pose ? "fait" : "aucun" };
          })}
        />
      </div>}
    </div>
  );
}

// ---------- Téléphone ----------

function Telephone({ vue, etat, maintenant, envoyer, joueur }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephoneBaladeMystere>(vue, ["intro", "devinette", "revelation", "resultats"]);

  if (!v || v.etape === "intro") {
    return (
      <EcranCentre variante="intro" joueur={joueur} titre="Balade ministère">
        {v?.etape === "intro" ? v.regle : "Regarde la télé."}
      </EcranCentre>
    );
  }

  if (v.etape === "resultats") {
    return (
      <EcranCentre surtitre="Ton rang" geant={v.rang} note={v.issue.gagnant ? null : v.issue.departage}>
        {pts(v.total)} en tout
      </EcranCentre>
    );
  }

  if (v.etape === "revelation") {
    return (
      <Gabarit consigne={<><p className="bm-tel-doux">{nomBalade(v)}</p><p><b>C’était {v.lieu.ville}</b>, {v.lieu.pays}</p></>}>
        <CadreMedia variante="libre">
          <CarteRevelation lieu={v.lieu} estimations={v.mien ? [v.mien] : []} joueurs={etat.joueurs} className="bm-carte" taillePion={90} />
        </CadreMedia>
        {v.mien ? (
          <p>
            Ton épingle{"\u00a0"}: <b>{km(v.mien.distanceKm)}</b>, <b>+{nombre(v.mien.points)}</b>
          </p>
        ) : (
          <p>Tu n’as pas posé d’épingle.</p>
        )}
        <p className="bm-tel-doux">{pts(v.total)} en tout</p>
      </Gabarit>
    );
  }

  return <TelephoneBalade key={v.manche} v={v} maintenant={maintenant} envoyer={envoyer} joueur={joueur} />;
}

/** Au départ de la balade, le téléphone laisse regarder la télé ce temps. Qui a déjà trouvé ouvre sa carte tout de suite. */
const REGARDER_MS = 6_000;

/** La carte masquée au départ : le regard est à la télé, où les premières images donnent les indices. */
function TelephoneBalade(props: PropsDevinette) {
  const { v, maintenant } = props;
  const [ouverte, setOuverte] = useState(v.envoye !== null);
  const attente = useCompteARebours(v.ouvertA + REGARDER_MS, maintenant);
  if (ouverte || attente === 0) return <TelephoneDevinette {...props} />;
  const enChargement = attente === null || attente > REGARDER_MS / 1000;
  return (
    <Gabarit
      consigne={<><b>Où se passe la balade{"\u00a0"}?</b> {nomBalade(v)}</>}
      bas={<Bouton large variante="secondaire" disabled={enChargement} onClick={() => setOuverte(true)}>Ouvrir la carte</Bouton>}
    >
      <EcranCentre titre="Regarde la télé" note={enChargement ? (v.rang ? `Ton rang pour l’instant\u00a0: ${v.rang}.` : "La balade commence…") : `La carte s’ouvre dans ${attente}\u00a0s.`}>
        <p>Cherche les panneaux, les voitures, le décor.</p>
      </EcranCentre>
    </Gabarit>
  );
}

type PropsDevinette = { v: Extract<VueTelephoneBaladeMystere, { etape: "devinette" }> } & Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer" | "joueur">;

/** Carte à déplacer (un doigt), zoomer (deux doigts ou boutons) ; un appui bref pose l’épingle. */
function TelephoneDevinette({
  v,
  maintenant,
  envoyer,
  joueur,
}: PropsDevinette) {
  const duree = Math.max(1000, v.finMancheA - v.ouvertA);
  const ouverture = useCompteARebours(v.ouvertA, maintenant);
  // Pendant le chargement de la vidéo, on peut déjà déplacer la carte, pas encore poser l’épingle.
  const enChargement = ouverture !== null && ouverture > 0;
  // Hauteur du cadre en unités du canevas (largeur fixe de 1000) : suit la taille réelle de la carte à l’écran.
  const [hauteur, setHauteur] = useState(HAUTEUR_CARTE);
  const [vue2d, setVue2d] = useState<Vue2D>(() => vueDepart());
  const [choix, setChoix] = useState<PositionBalade | null>(null);
  const [envoye, noterEnvoi] = useEnvoi(v.envoye);
  const svg = useRef<SVGSVGElement>(null);
  const cadre = useRef<HTMLDivElement>(null);
  const hauteurMesuree = useRef(HAUTEUR_CARTE);
  const pointeurs = useRef(new Map<number, { x: number; y: number }>());
  const geste = useRef<{ depart: { x: number; y: number }; t: number; bouge: boolean; ecart: number | null } | null>(null);

  useEffect(() => {
    const el = cadre.current;
    if (!el) return;
    const mesurer = () => {
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      const h = Math.round((LARGEUR_CARTE * r.height) / r.width);
      if (h === hauteurMesuree.current) return;
      hauteurMesuree.current = h;
      setHauteur(h);
      setVue2d(vueDepart(h));
    };
    mesurer();
    const obs = new ResizeObserver(mesurer);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Coordonnées écran → canevas de la carte (avant zoom).
  const versCanevas = (cx: number, cy: number): { x: number; y: number } | null => {
    const el = svg.current;
    const m = el?.getScreenCTM();
    if (!el || !m) return null;
    const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };

  const echelleEcran = (): number => {
    const el = svg.current;
    return el ? LARGEUR_CARTE / Math.max(1, el.getBoundingClientRect().width) : 1;
  };

  const surAppui = (e: EvenementPointeur<SVGSVGElement>) => {
    if (envoye) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointeurs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointeurs.current.size === 1) {
      geste.current = { depart: { x: e.clientX, y: e.clientY }, t: e.timeStamp, bouge: false, ecart: null };
    } else if (geste.current) {
      geste.current.bouge = true;
      const [a, b] = [...pointeurs.current.values()];
      geste.current.ecart = a && b ? Math.hypot(a.x - b.x, a.y - b.y) : null;
    }
  };

  const surDeplacement = (e: EvenementPointeur<SVGSVGElement>) => {
    const avant = pointeurs.current.get(e.pointerId);
    if (!avant || !geste.current) return;
    pointeurs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = geste.current;
    if (Math.hypot(e.clientX - g.depart.x, e.clientY - g.depart.y) > 8) g.bouge = true;
    if (pointeurs.current.size >= 2) {
      const [a, b] = [...pointeurs.current.values()];
      if (!a || !b) return;
      const ecart = Math.hypot(a.x - b.x, a.y - b.y);
      const centre = versCanevas((a.x + b.x) / 2, (a.y + b.y) / 2);
      if (g.ecart && centre && ecart > 0) setVue2d((vv) => zoomerAutour(vv, ecart / g.ecart!, centre.x, centre.y, hauteur));
      g.ecart = ecart;
      return;
    }
    if (g.bouge) {
      const s = echelleEcran();
      setVue2d((vv) => bornerVue({ ...vv, x: vv.x + (e.clientX - avant.x) * s, y: vv.y + (e.clientY - avant.y) * s }, hauteur));
    }
  };

  const surRelache = (e: EvenementPointeur<SVGSVGElement>) => {
    const g = geste.current;
    pointeurs.current.delete(e.pointerId);
    if (pointeurs.current.size > 0) return;
    geste.current = null;
    if (!g || g.bouge || e.timeStamp - g.t > 500 || envoye || enChargement) return;
    const c = versCanevas(e.clientX, e.clientY);
    if (!c) return;
    const p = deprojeter((c.x - vue2d.x) / vue2d.k, (c.y - vue2d.y) / vue2d.k);
    if (p) setChoix(p);
  };

  const zoomBouton = (f: number) => setVue2d((vv) => zoomerAutour(vv, f, LARGEUR_CARTE / 2, hauteur / 2, hauteur));

  const valider = () => {
    if (!choix || envoye || enChargement) return;
    const message: MessageBaladeMystere = { manche: v.manche, lat: choix.lat, lon: choix.lon };
    envoyer(message);
    noterEnvoi(choix);
  };

  const epingle = envoye ?? choix;
  const xy = epingle ? projeter(epingle) : null;
  const inv = 1 / vue2d.k;

  return (
    <Gabarit
      variante="plein"
      consigne={<><b>Où se passe la balade{"\u00a0"}?</b> {nomBalade(v)}</>}
      minuteur={<Minuteur finA={v.finMancheA} dureeMs={duree} urgentMs={5000} maintenant={maintenant} />}
      bas={
        <Bouton large etat={envoye ? "fait" : "repos"} disabled={!choix || enChargement} onClick={valider}>
          {envoye ? "Envoyé" : "Valider mon épingle"}
        </Bouton>
      }
    >
      <div className="bm-tel-carte" ref={cadre}>
        <svg
          ref={svg}
          className="bm-carte bm-carte--tactile"
          viewBox={`0 0 ${LARGEUR_CARTE} ${hauteur}`}
          role="application"
          aria-label="Carte du monde&nbsp;: touche pour poser ton épingle"
          onPointerDown={surAppui}
          onPointerMove={surDeplacement}
          onPointerUp={surRelache}
          onPointerCancel={surRelache}
        >
          <g transform={`translate(${vue2d.x} ${vue2d.y}) scale(${vue2d.k})`}>
            <FondCarte trait={0.6 * inv} />
            {xy && <Epingle x={xy[0]} y={xy[1]} couleur={`var(--j-${joueur.couleur})`} echelle={inv * 1.6} />}
          </g>
        </svg>
        {!envoye && (
          <div className="bm-tel-zoom">
            <Bouton taille="carre" aria-label="Zoomer" onClick={() => zoomBouton(2)}><Icone nom="plus" /></Bouton>
            <Bouton taille="carre" aria-label="Dézoomer" onClick={() => zoomBouton(0.5)} disabled={vue2d.k <= vueDepart(hauteur).k}><Icone nom="moins" /></Bouton>
          </div>
        )}
      </div>
      <p className="bm-tel-doux" role="status">
        {enChargement ? (v.rang ? `Ton rang pour l’instant\u00a0: ${v.rang}. La balade arrive.` : "La balade commence… regarde la télé.") : envoye ? "Épingle posée. Regarde la télé." : choix ? "Touche ailleurs pour la déplacer." : "Déplace et zoome, puis touche la carte."}
      </p>
    </Gabarit>
  );
}

export const baladeMystere: ModuleMiniJeu = { Tele, Telephone };

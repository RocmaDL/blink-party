"use client";

// Écrans web du mini-jeu « Balade mystère » (créé par « npm run nouveau-mini-jeu »).
// Télé : la balade filmée (lecteur YouTube intégré) pendant la devinette, puis la carte du lieu et des épingles.
// Téléphone : une carte du monde à déplacer et zoomer, un appui pose l’épingle, « Valider » l’envoie.
// Le serveur décide de tout : on affiche la dernière `vue` reçue, aucun score n’est calculé ici.
// Règles : texte Télé 36 px au moins, cibles tactiles 48 px au moins, mouvement en transform et opacity seulement.

import { useEffect, useMemo, useRef, useState, type PointerEvent as EvenementPointeur } from "react";
import type {
  EstimationBalade,
  JoueurPublic,
  LieuBalade,
  MessageBaladeMystere,
  PositionBalade,
  VueTeleBaladeMystere,
  VueTelephoneBaladeMystere,
} from "@blink/shared";
import { Pion } from "../../da";
import { useCompteARebours, useFractionRestante } from "../../lib/horloge";
import type { ModuleMiniJeu, PropsMiniJeuTele, PropsMiniJeuTelephone } from "../types";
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

// ---------- Lecture défensive de la vue ----------

function lireVueTele(vue: unknown): VueTeleBaladeMystere | null {
  if (!vue || typeof vue !== "object" || !("etape" in vue)) return null;
  const e = (vue as { etape: unknown }).etape;
  return e === "intro" || e === "jeu" || e === "resultats" ? (vue as VueTeleBaladeMystere) : null;
}

function lireVueTelephone(vue: unknown): VueTelephoneBaladeMystere | null {
  if (!vue || typeof vue !== "object" || !("etape" in vue)) return null;
  const e = (vue as { etape: unknown }).etape;
  return e === "intro" || e === "devinette" || e === "revelation" || e === "resultats" ? (vue as VueTelephoneBaladeMystere) : null;
}

const km = (d: number) => `${d.toLocaleString("fr-FR")}\u00a0km`;
/** « 0 pt », « 1 pt », « 2 pts » : le pluriel français commence à 2. */
const pts = (p: number) => `${p.toLocaleString("fr-FR")}\u00a0${Math.abs(p) >= 2 ? "pts" : "pt"}`;

// ---------- Lecteur YouTube ----------

/**
 * Balade filmée, lue sans contrôles ni clavier, recadrée (agrandie de 20 %) pour cacher le titre et le logo que le
 * lecteur affiche sur ses bords. La lecture démarre en muet (seul mode toujours autorisé) ; si la partie autorise le
 * son de la télé, on demande au lecteur de le rétablir une fois chargé.
 */
function LecteurBalade({ id, debut, son, ouvertA, maintenant }: { id: string; debut: number; son: boolean; ouvertA: number; maintenant: () => number }) {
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

  const [charge, setCharge] = useState(false);

  useEffect(() => {
    if (!charge || !son) return;
    const commander = (func: string, args: unknown[] = []) => {
      cadre.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), "*");
    };
    // Le lecteur n’écoute qu’une fois prêt : on répète la demande, mais seulement sous le rideau de chargement. Chaque
    // commande fait clignoter l’icône lecture/pause du lecteur : après le lever du rideau, elle se verrait.
    const minuteurs = [400, 1200, 2200].map((ms) =>
      window.setTimeout(() => {
        if (maintenant() > ouvertA - 300) return;
        commander("unMute");
        commander("setVolume", [70]);
        commander("playVideo");
      }, ms),
    );
    return () => minuteurs.forEach((m) => window.clearTimeout(m));
  }, [charge, son, ouvertA, maintenant]);

  return (
    <div className="bm-video" aria-hidden="true">
      <iframe
        ref={cadre}
        src={src}
        title="Balade filmée"
        allow="autoplay; encrypted-media"
        referrerPolicy="strict-origin-when-cross-origin"
        onLoad={() => setCharge(true)}
      />
    </div>
  );
}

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
  const v = lireVueTele(vue);
  const fin = v?.etape === "jeu" ? (v.mode === "devinette" ? v.finMancheA : v.finRevelationA) : null;
  const secondes = useCompteARebours(fin, maintenant);
  const ouverture = useCompteARebours(v?.etape === "jeu" && v.mode === "devinette" ? v.ouvertA : null, maintenant);
  const enChargement = ouverture !== null && ouverture > 0;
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

  if (v.etape === "jeu" && v.mode === "devinette") {
    return (
      <div className="bm-tele-devinette">
        <LecteurBalade key={`${v.manche}-${v.video.id}`} id={v.video.id} debut={v.video.debut} son={v.son} ouvertA={v.ouvertA} maintenant={maintenant} />
        <div className="bm-tele-devinette__voile" aria-hidden="true" />
        {/* Rideau pendant le chargement : il cache aussi l’écran de démarrage du lecteur. */}
        <div className={`bm-tele-chargement ${enChargement ? "" : "bm-tele-chargement--fini"}`} aria-hidden={!enChargement}>
          <p className="bm-tele-doux">Manche {v.manche + 1}/{v.totalManches}</p>
          <p className="bm-tele-chargement__titre">La balade commence…</p>
        </div>
        <div className="bm-tele-devinette__bas">
          <p className="bm-tele-manche">
            Manche {v.manche + 1}/{v.totalManches}
            {secondes !== null && !enChargement && <span className={`bm-tele-chrono ${secondes <= 5 ? "bm-tele-chrono--urgent" : ""}`}>{secondes}</span>}
          </p>
          <ul className="bm-tele-poses" aria-label="Épingles posées">
            {etat.joueurs.map((j, i) => {
              const pose = v.repondus.includes(j.id);
              return (
                <li key={j.id} className={pose ? "bm-pose" : ""}>
                  <Pion astre={j.astre} couleur={j.couleur} taille={56} delai={(i * 0.3) % 1} />
                  {pose && (
                    <svg className="bm-pose__coche" viewBox="0 0 24 24" aria-hidden="true">
                      <circle cx={12} cy={12} r={11} />
                      <path d="M6.5 12.5 L10.5 16.5 L17.5 8.5" />
                    </svg>
                  )}
                  <span className="sr-only">{pose ? `${j.pseudo} a posé son épingle` : `${j.pseudo} cherche`}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    );
  }

  if (v.etape === "jeu") {
    return (
      <div className="bm-tele-revelation">
        <div className="bm-tele-revelation__carte">
          <CarteRevelation lieu={v.lieu} estimations={v.estimations} joueurs={etat.joueurs} className="bm-carte" />
        </div>
        <div className="bm-tele-revelation__cote">
          <p className="bm-tele-doux">Manche {v.manche + 1}/{v.totalManches}</p>
          <h2 className="bm-tele-ville">{v.lieu.ville}</h2>
          <p className="bm-tele-pays">{v.lieu.pays}</p>
          <ol className="bm-tele-scores" aria-label="Épingles de la manche">
            {v.estimations.map((e) => {
              const j = joueur(e.joueurId);
              if (!j) return null;
              return (
                <li key={e.joueurId}>
                  <Pion astre={j.astre} couleur={j.couleur} taille={52} />
                  <span className="bm-tele-nom">{j.pseudo}</span>
                  <span className="bm-tele-distance">{km(e.distanceKm)}</span>
                  <span className="bm-tele-points">+{e.points}</span>
                </li>
              );
            })}
          </ol>
          {v.estimations.length < etat.joueurs.length && (
            <p className="bm-tele-doux">
              Sans épingle{"\u00a0"}: {etat.joueurs.filter((j) => !v.estimations.some((e) => e.joueurId === j.id)).map((j) => j.pseudo).join(", ")}
            </p>
          )}
          <p className="bm-tele-credit">Vidéo{"\u00a0"}: {v.lieu.chaine} sur YouTube</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bm-tele-resultats">
      <ol className="bm-tele-final" aria-label="Classement de la balade">
        {v.classement.map((c, i) => {
          const j = joueur(c.joueurId);
          if (!j) return null;
          return (
            <li key={c.joueurId} className={i === 0 ? "bm-tele-final__premier" : ""}>
              <span className="bm-tele-rang">{i + 1}</span>
              <Pion astre={j.astre} couleur={j.couleur} taille={i === 0 ? 80 : 60} />
              <span className="bm-tele-nom">{j.pseudo}</span>
              <span className="bm-tele-points">{pts(c.total)}</span>
            </li>
          );
        })}
      </ol>
      <p className="bm-tele-doux">Balades{"\u00a0"}: {v.lieux.map((l) => `${l.ville} (${l.pays})`).join(", ")}</p>
    </div>
  );
}

// ---------- Téléphone ----------

function Telephone({ vue, etat, maintenant, envoyer, joueur }: PropsMiniJeuTelephone) {
  const v = lireVueTelephone(vue);

  if (!v || v.etape === "intro") {
    return (
      <div className="tel__corps">
        <div className="mj-gabarit__milieu" style={{ flex: 1 }}>
          <Pion astre={joueur.astre} couleur={joueur.couleur} taille={120} />
          <h1>Balade mystère</h1>
          <p>{v?.etape === "intro" ? v.regle : "Regarde la télé."}</p>
        </div>
      </div>
    );
  }

  if (v.etape === "resultats") {
    return (
      <div className="tel__corps">
        <div className="mj-gabarit__milieu" style={{ flex: 1 }}>
          <p className="doux">Ton rang</p>
          <span className="tel__geant">{v.rang}</span>
          <p>{pts(v.total)} en tout</p>
        </div>
      </div>
    );
  }

  if (v.etape === "revelation") {
    return (
      <div className="tel__corps">
        <div className="mj-gabarit">
          <div className="mj-gabarit__haut">
            <p className="doux">Manche {v.manche + 1}/{v.totalManches}</p>
            <p><b>C’était {v.lieu.ville}</b>, {v.lieu.pays}</p>
          </div>
          <div className="mj-gabarit__milieu">
            <div className="bm-tel-carte bm-tel-carte--fixe">
              <CarteRevelation lieu={v.lieu} estimations={v.mien ? [v.mien] : []} joueurs={etat.joueurs} className="bm-carte" taillePion={90} />
            </div>
            {v.mien ? (
              <p>
                Ton épingle{"\u00a0"}: <b>{km(v.mien.distanceKm)}</b>, <b>+{v.mien.points}</b>
              </p>
            ) : (
              <p>Tu n’as pas posé d’épingle.</p>
            )}
            <p className="doux">{pts(v.total)} en tout</p>
          </div>
        </div>
      </div>
    );
  }

  return <Devinette key={v.manche} v={v} maintenant={maintenant} envoyer={envoyer} joueur={joueur} />;
}

/** Carte à déplacer (un doigt), zoomer (deux doigts ou boutons) ; un appui bref pose l’épingle. */
function Devinette({
  v,
  maintenant,
  envoyer,
  joueur,
}: { v: Extract<VueTelephoneBaladeMystere, { etape: "devinette" }> } & Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer" | "joueur">) {
  const duree = Math.max(1000, v.finMancheA - v.ouvertA);
  const ouverture = useCompteARebours(v.ouvertA, maintenant);
  // Pendant le chargement de la vidéo, on peut déjà déplacer la carte, pas encore poser l’épingle.
  const enChargement = ouverture !== null && ouverture > 0;
  const fraction = useFractionRestante(v.finMancheA, duree, maintenant);
  // Hauteur du cadre en unités du canevas (largeur fixe de 1000) : suit la taille réelle de la carte à l’écran.
  const [hauteur, setHauteur] = useState(HAUTEUR_CARTE);
  const [vue2d, setVue2d] = useState<Vue2D>(() => vueDepart());
  const [choix, setChoix] = useState<PositionBalade | null>(null);
  const [envoyeLocal, setEnvoyeLocal] = useState<PositionBalade | null>(null);
  const envoye = v.envoye ?? envoyeLocal;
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
    setEnvoyeLocal(choix);
  };

  const epingle = envoye ?? choix;
  const xy = epingle ? projeter(epingle) : null;
  const inv = 1 / vue2d.k;

  return (
    <div className="tel__corps">
      <div className="mj-gabarit bm-gabarit">
        <div className="mj-gabarit__haut">
          <p>
            <b>Manche {v.manche + 1}/{v.totalManches}</b> · Où se passe la balade{"\u00a0"}?
          </p>
          <div className={`bp-chrono chrono ${fraction * duree <= 5000 ? "chrono--urgent" : ""}`} role="progressbar" aria-label="Temps restant" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fraction * 100)}>
            <i style={{ transform: `scaleX(${fraction})` }} />
          </div>
        </div>
        <div className="mj-gabarit__milieu">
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
                <button type="button" className="bp-bouton bm-tel-zoom__bouton" aria-label="Zoomer" onClick={() => zoomBouton(2)}>+</button>
                <button type="button" className="bp-bouton bm-tel-zoom__bouton" aria-label="Dézoomer" onClick={() => zoomBouton(0.5)} disabled={vue2d.k <= vueDepart(hauteur).k}>−</button>
              </div>
            )}
          </div>
          <p className="doux">
            {enChargement ? "La balade commence… regarde la télé." : envoye ? "Épingle posée. Regarde la télé." : choix ? "Touche ailleurs pour la déplacer." : "Déplace et zoome, puis touche la carte."}
          </p>
        </div>
        <div className="mj-gabarit__bas">
          <button type="button" className="bp-bouton bp-bouton--large" disabled={!choix || envoye !== null || enChargement} onClick={valider}>
            {envoye ? "Envoyé" : "Valider mon épingle"}
          </button>
        </div>
      </div>
    </div>
  );
}

export const baladeMystere: ModuleMiniJeu = { Tele, Telephone };


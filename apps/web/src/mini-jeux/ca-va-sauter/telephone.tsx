"use client";

// « Ça va sauter » au téléphone : le clavier du jeu reste en place du début à la fin ; seul ce qui est au-dessus change.
// Quand la bombe arrive, la feuille devient la bombe : une mèche lui pousse sur l’arc et ses lettres s’ouvrent comme un œil. La même
// chaleur qu’à la télé monte derrière elles, sur tous les téléphones ; passé le point de non-retour, la bête y ouvre les yeux, et le
// danger s’entend dans la main (son-telephone.ts). Mon pion, au-dessus, vit la scène.
// Sauté, on garde un pouvoir : souffler sur la bombe, qui secoue la télé sans rien changer à la mèche.

import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties } from "react";
import { SAUTER_MOT_MAX, SAUTER_SOUFFLE_MS, type MessageCaVaSauter, type VueTelephoneCaVaSauter } from "@blink/shared";
import { BandeauTour, Bouton, Clavier, EcranCentre, Icone, PionJoueur, type JoueurAffiche } from "../../composants";
import type { Regard } from "../../da";
import { pluriel, rangOrdinal } from "../../lib/format";
import { LienContexte } from "../../telephone/commun";
import type { PropsMiniJeuTelephone } from "../types";
import { lireVue } from "../vue";
import { Bombe, Goulot } from "./bombe";
import { Mot } from "./dessins";
import { bouffees } from "./explosion";
import { ajouterLettre, COUPURE, creerDebit, effacerLettre, folieDe, LETTRES_MAX, lettreDeTouche, palierDe, RAFALE, raisonCourte, raisonLongue, tailleDesLettres, vibration, type Debit } from "./logique";
import { sonCoupeDepuis } from "../../lib/son";
import { useSonTelephone } from "./son-telephone";
import "./telephone-sauter.css";

type VueJeu = Extract<VueTelephoneCaVaSauter, { etape: "jeu" }>;

/** Six frappes par seconde au plus : la télé suit en direct, le serveur n’est pas inondé. */
const FRAPPE_MS = 170;
/** Sans réponse du serveur au bout de ce temps, le mot peut repartir. */
const SANS_REPONSE_MS = 2500;
/** Un peu plus que le serveur n’exige : l’appui suivant n’est jamais refusé pour un dixième de seconde. */
const RECHARGE_MS = SAUTER_SOUFFLE_MS + 150;

const epeler = (lettres: string) => [...lettres].join(" ");

export function Telephone({ vue, etat, envoyer, joueur }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephoneCaVaSauter>(vue, ["intro", "jeu", "resultats"]);

  if (!v || v.etape === "intro") {
    return (
      <EcranCentre variante="intro" visuel={<div className="cvs-tel-porteur" aria-hidden="true"><span><PionJoueur joueur={joueur} regard="haut" /></span><TelephoneBombe angle={180} lettres="TAB" /></div>} titre="Ça va sauter" note="Regarde la télé">
        <span className="sr-only">{v?.regle ?? "Une seule vie\u00a0: tape un mot qui contient les lettres de la bombe avant qu’elle saute."} Le clavier est déjà là quand la bombe arrive chez toi.</span>
      </EcranCentre>
    );
  }

  if (v.etape === "resultats") {
    return (
      <EcranCentre variante={v.rang === 1 ? "envoye" : "resultat"} regard={v.rang === 1 ? "clin" : v.rang < etat.joueurs.length ? "haut" : "decu"} surtitre={<span className="sr-only">Ton rang</span>} geant={rangOrdinal(v.rang)} note={v.issue.gagnant ? null : v.issue.departage}>
        <span className="sr-only">
          {v.sangFroid > 0 && `${pluriel(v.sangFroid, "mot trouvé", "mots trouvés")} en pleine panique. `}
          {v.plusLong && `Ton mot le plus long\u00a0: ${v.plusLong}. `}
          {pluriel(v.mots, "mot trouvé", "mots trouvés")}
        </span>
      </EcranCentre>
    );
  }

  return <TelephoneJeu v={v} etat={etat} joueur={joueur} envoyer={envoyer} />;
}

const TelephoneBombe = ({ lettres, ...bombe }: ComponentProps<typeof Bombe> & { lettres: string }) => <span className="cvs-tel-bombe"><Bombe {...bombe} /><b>{lettres}</b></span>;

interface PropsTelephoneJeu {
  v: VueJeu;
  etat: PropsMiniJeuTelephone["etat"];
  joueur: PropsMiniJeuTelephone["joueur"];
  envoyer: (m: unknown) => void;
}

function TelephoneJeu({ v, etat, joueur, envoyer }: PropsTelephoneJeu) {
  const enTour = v.mode === "tour";
  const boum = v.mode === "boum" && v.fait?.type === "boum" ? v.fait.n : null;
  useVibration(v.aMoi, enTour ? v.tension : 0, boum);
  useSonTelephone({ aMoi: v.aMoi, tension: enTour ? v.tension : 0, boum, rang: etat.joueurs.findIndex((j) => j.id === joueur.id), coupe: sonCoupeDepuis(etat.reglages) });
  const style = { ["--tension" as string]: enTour ? v.tension : 0, ["--folie" as string]: enTour ? folieDe(v.tension) : 0 } as CSSProperties;
  return (
    <div className="cvs-tel-jeu" data-palier={enTour ? palierDe(v.tension) : "calme"} style={style}>
      {v.place === null ? <TelephoneClavier key={`${v.entrainement}`} v={v} etat={etat} joueur={joueur} envoyer={envoyer} /> : <TelephoneSouffle v={v} place={v.place} etat={etat} joueur={joueur} envoyer={envoyer} />}
    </div>
  );
}

/** Au-dessus de la feuille : à qui c’est, et rien d’autre. La mèche dit que la bombe est ici ; mon pion la surveille. */
function TelephoneHaut({ v, actif, joueur, regard, moment }: { v: VueJeu; actif?: JoueurAffiche; joueur: JoueurAffiche; regard?: Regard; moment?: string }) {
  const saute = v.mode === "boum";
  const commence = v.mode === "depart" && v.actifId === joueur.id;
  const annonce = saute ? (v.actifId === joueur.id ? "Tu as sauté\u00a0!" : `${actif?.pseudo ?? "Quelqu’un"} a sauté\u00a0!`) : commence ? "Tu commences" : null;
  return (
    <div className={`cvs-tel-haut${regard ? " cvs-tel-haut--pion" : ""}${v.aMoi ? " cvs-tel-haut--moi" : ""}`}>
      {annonce ? <BandeauTour variante="attente" consigne={annonce} /> : <BandeauTour joueur={actif} moi={v.aMoi} />}
      <p className="sr-only">{v.entrainement ? "Pour de faux." : v.duel ? "Duel." : `Encore ${v.debout} debout.`}</p>
      {v.aMoi && <svg className="cvs-tel-meche" viewBox="150 -44 120 140" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><Goulot /></svg>}
      {regard && <span className="cvs-tel-moi" aria-hidden="true"><span key={moment}><PionJoueur joueur={joueur} regard={regard} /></span></span>}
    </div>
  );
}

const FEU = [["var(--j-tomate)", 100, 47], ["var(--c-store)", 78, 33], ["var(--c-cueillette)", 54, 21]] as const;

/** L’explosion dans la main : quatre dixièmes de silence, comme à la télé, puis une boule de feu derrière ce qui se lit. */
const TelephoneBoum = () => (
  <svg className="cvs-tel-boum" viewBox="-120 -120 240 240" aria-hidden="true">
    {FEU.map(([teinte, rayon, graine]) => <path key={teinte} d={bouffees(0, 0, rayon, rayon, 13, graine)} fill={teinte} />)}
  </svg>
);

/** La chaleur monte du bas de l’écran, à la même hauteur sur tous les téléphones : du corail, puis du rouge quand tout est perdu. */
const TelephoneChaleur = () => <><i className="cvs-tel-maree" aria-hidden="true" /><i className="cvs-tel-maree cvs-tel-maree--rouge" aria-hidden="true" /></>;

/** La même bête qu’à la télé, de part et d’autre des lettres. */
const TelephoneBete = () => (
  <svg className="cvs-tel-yeux" viewBox="0 0 390 90" aria-hidden="true">
    <path d="M-20-2Q44-4 80 66 22 92-20 58ZM410-2Q346-4 310 66 368 92 410 58Z" fill="var(--c-cueillette)" />
    <path d="M44 24Q58 44 50 70 34 48 44 24ZM346 24Q332 44 340 70 356 48 346 24Z" fill="var(--c-nuit)" />
  </svg>
);

/** La bombe dans la main : elle bat de plus en plus vite ; dans la panique, tous les téléphones battent. Rien sur Safari, qui ne vibre pas. */
function useVibration(aMoi: boolean, tension: number, boum: number | null): void {
  const courante = useRef(tension);
  useEffect(() => {
    // Le point de non-retour : un grand coup, partout en même temps.
    if (palierDe(tension) === "panique" && palierDe(courante.current) !== "panique") navigator.vibrate?.([...COUPURE]);
    courante.current = tension;
  }, [tension]);
  useEffect(() => {
    if (aMoi) navigator.vibrate?.([70, 50, 70]);
    let id = 0;
    const battre = () => {
      const bat = vibration(courante.current, aMoi);
      if (bat) navigator.vibrate?.(bat.motif);
      id = window.setTimeout(battre, bat?.toutesLesMs ?? 600);
    };
    id = window.setTimeout(battre, 900);
    return () => window.clearTimeout(id);
  }, [aMoi]);
  const vu = useRef(boum);
  useEffect(() => {
    if (boum !== null && boum !== vu.current) navigator.vibrate?.([...RAFALE]);
    vu.current = boum;
  }, [boum]);
}

// ---------- Debout : les lettres, le mot, le clavier, qu’on ait la bombe ou non ----------

/** Ce qui vient de se passer, ou ce qui m’attend, en une ligne. */
function nouvelle(v: VueJeu, etat: PropsMiniJeuTelephone["etat"], moi: string): string {
  const { fait } = v;
  const qui = etat.joueurs.find((j) => j.id === fait?.joueurId)?.pseudo ?? "Quelqu’un";
  if (fait?.type === "refus" && fait.joueurId === v.actifId) return `${fait.mot}\u00a0: ${raisonCourte(fait.raison, fait.lettres)}`;
  if (fait?.type === "passe" && fait.pourquoi === "temps") return `On pouvait dire ${fait.exemple}.`;
  if (fait?.type === "passe") return `${qui} est parti, la bombe passe.`;
  if (v.avantMoi === 1) return "Tu es juste après\u00a0!";
  if (fait?.type === "valide" && fait.joueurId === moi) return `${fait.mot} passe${fait.inExtremis ? ", in extremis\u00a0!" : "."}`;
  return v.avantMoi === null ? "" : `${v.avantMoi} passages avant toi`;
}

/** Ce que ressent mon pion, et où il regarde : mes lettres, ou celui qui a la bombe. */
function humeur(v: VueJeu, moi: string, refuse: boolean, trouve: boolean): Regard {
  if (v.mode !== "tour") return v.mode === "boum" || v.actifId === moi ? "surpris" : "gauche";
  if (v.aMoi) return refuse ? "decu" : trouve ? "malin" : palierDe(v.tension) === "panique" ? "surpris" : "bas";
  if (v.fait?.type === "valide" && v.fait.joueurId === moi) return "malin";
  return v.avantMoi === 1 ? "surpris" : "gauche";
}

function TelephoneClavier({ v, etat, joueur, envoyer }: PropsTelephoneJeu) {
  const { tour, lettres, fait, aMoi } = v;
  const moi = joueur.id;
  /** La frappe appartient à un tour : celle d’avant ne revient pas. */
  const [saisie, setSaisie] = useState({ tour, texte: "" });
  const frappe = aMoi && saisie.tour === tour ? saisie.texte : "";
  /** Change à une coupure et à un refus sans fait (« Pas si vite. », affiché par l’écran commun) : le mot peut repartir. */
  const { jeton } = useContext(LienContexte);
  const [envoi, setEnvoi] = useState<{ mot: string; fait: number | null; jeton: string } | null>(null);
  const attend = envoi !== null && envoi.mot === frappe && envoi.fait === (fait?.n ?? null) && envoi.jeton === jeton;
  const refus = aMoi && fait?.type === "refus" && fait.joueurId === moi && fait.mot === frappe ? fait : null;

  const emettre = useRef<(m: MessageCaVaSauter) => void>(envoyer);
  useEffect(() => {
    emettre.current = envoyer;
  }, [envoyer]);

  const debit = useRef<Debit | null>(null);
  const montree = useRef("");
  useEffect(() => {
    if (!aMoi) return;
    montree.current = "";
    const d = creerDebit((f) => emettre.current({ tour, frappe: f }), FRAPPE_MS, {
      maintenant: () => performance.now(),
      apres: (ms, action) => {
        const id = window.setTimeout(action, ms);
        return () => window.clearTimeout(id);
      },
    });
    debit.current = d;
    return () => {
      d.arreter();
      debit.current = null;
    };
  }, [tour, aMoi]);
  useEffect(() => {
    if (!aMoi || frappe === montree.current) return;
    montree.current = frappe;
    debit.current?.pousser(frappe);
  }, [frappe, aMoi]);

  // Le tour prend le focus : Entrée envoie le mot, et ne presse plus le bouton touché juste avant.
  const cadre = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (aMoi) cadre.current?.focus({ preventScroll: true });
  }, [aMoi, tour]);
  useEffect(() => {
    if (!attend) return;
    const id = window.setTimeout(() => setEnvoi(null), SANS_REPONSE_MS);
    return () => window.clearTimeout(id);
  }, [attend]);

  // Hors de mon tour, les touches ne font rien : la bombe n’est pas chez moi.
  const changer = useCallback((suite: (texte: string) => string) => {
    if (aMoi) setSaisie((s) => ({ tour, texte: suite(s.tour === tour ? s.texte : "") }));
  }, [aMoi, tour]);
  const lettre = useCallback((l: string) => changer((t) => ajouterLettre(t, l, SAUTER_MOT_MAX)), [changer]);
  const effacer = useCallback(() => changer(effacerLettre), [changer]);
  const peutEnvoyer = aMoi && frappe.length > 0 && !attend && !refus;
  const proposer = useCallback(() => {
    if (!peutEnvoyer) return;
    debit.current?.vider();
    emettre.current({ tour, mot: frappe });
    setEnvoi({ mot: frappe, fait: fait?.n ?? null, jeton });
  }, [peutEnvoyer, tour, frappe, fait, jeton]);

  // Clavier d’ordinateur, à l’écoute dès que le tour s’affiche : la première lettre ne se perd pas.
  useLayoutEffect(() => {
    if (!aMoi) return;
    const surTouche = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // Une touche du jeu a le focus : Entrée et Espace la pressent, elles n’envoient pas le mot.
      const surBouton = e.target instanceof HTMLButtonElement;
      const l = lettreDeTouche(e.key);
      if (l) lettre(l);
      else if (e.key === "Backspace") effacer();
      else if (e.key === "Enter" && !surBouton) proposer();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, [aMoi, lettre, effacer, proposer]);

  const montre = aMoi ? frappe : v.mode === "tour" ? v.frappe : "";
  const trouve = lettres !== "" && montre.includes(lettres);
  const exemple = v.mode === "boum" && fait?.type === "boum" ? fait.exemple : "";
  const mot = (m: string) => <p className="cvs-tel-frappe" style={{ ["--n" as string]: Math.max(6, m.length) }}><Mot mot={m} lettres={lettres} />{aMoi && !refus && <i className="cvs-tel-curseur" aria-hidden="true" />}</p>;
  return (
    <>
      <TelephoneHaut v={v} actif={etat.joueurs.find((j) => j.id === v.actifId)} joueur={joueur} regard={humeur(v, moi, refus !== null, trouve)} moment={`${v.mode}${tour}${refus?.n ?? ""}`} />
      <div ref={cadre} className={`cvs-tel-feuille${aMoi ? " cvs-tel-feuille--moi" : ""}`} role="group" aria-label={aMoi ? "Ton tour" : "La bombe est ailleurs"} tabIndex={-1}>
        <TelephoneChaleur />
        <p className="sr-only" role="status">{aMoi ? `À toi. Un mot avec ${epeler(lettres)}.` : ""}</p>
        <div className="cvs-tel-scene">
          {v.mode === "tour" && palierDe(v.tension) === "panique" && <TelephoneBete />}
          {/* La bombe arrive : un œil s’ouvre derrière ses lettres, et se referme. Rien n’attend, rien n’est caché. */}
          {aMoi && <svg key={tour} className="cvs-tel-oeil" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M-14 50Q50-50 114 50Q50 150-14 50Z" fill="var(--papier)" /><path d="M-6 50Q50-38 106 50Q50 138-6 50Z" fill="var(--joueur)" /></svg>}
          {v.mode === "boum" ? (
            <>
              <TelephoneBoum />
              <p className="cvs-tel-lettres cvs-tel-lettres--boum">Boum{"\u00a0"}!</p>
              {exemple && <><p className="cvs-tel-retour">On pouvait dire</p>{mot(exemple)}</>}
            </>
          ) : v.mode === "depart" ? (
            <>
              <p className="cvs-tel-lettres cvs-tel-lettres--annonce">{v.duel ? "Duel" : "Prêts\u00a0?"}</p>
              <p className="sr-only">{v.entrainement ? "Un mot chacun, et personne n’est éliminé." : v.duel ? "Plus que deux. Respirez." : "Une seule vie. Le dernier debout gagne."}</p>
            </>
          ) : (
            <>
              <p key={`t${tour}`} className={`cvs-tel-lettres${trouve ? " cvs-tel-lettres--placees" : ""}`} style={{ ["--serre" as string]: tailleDesLettres(lettres) / LETTRES_MAX }}><span className="sr-only">{epeler(lettres)}</span><span aria-hidden="true">{lettres}</span></p>
              {montre ? mot(montre) : <p className="cvs-tel-frappe cvs-tel-frappe--vide">{aMoi && <><i className="cvs-tel-curseur" aria-hidden="true" />Tape ton mot</>}</p>}
              {refus ? <p key={`r${refus.n}`} className="cvs-tel-retour" role="alert"><Icone nom="croix" />{raisonLongue(refus.raison, refus.lettres)}</p> : <p className={v.avantMoi === 1 ? "cvs-tel-retour cvs-tel-retour--fort" : "cvs-tel-retour"}>{!aMoi && nouvelle(v, etat, moi)}</p>}
            </>
          )}
        </div>
        <div className="cvs-tel-touches">
          <Clavier peutEnvoyer={peutEnvoyer} surLettre={lettre} surEffacer={effacer} surEnvoyer={proposer} />
        </div>
      </div>
    </>
  );
}

// ---------- Sauté : souffler ----------

function TelephoneSouffle({ v, place, etat, joueur, envoyer }: PropsTelephoneJeu & { place: number }) {
  const [recharge, setRecharge] = useState(false);
  useEffect(() => {
    if (!recharge) return;
    const id = window.setTimeout(() => setRecharge(false), RECHARGE_MS);
    return () => window.clearTimeout(id);
  }, [recharge]);
  const actif = etat.joueurs.find((j) => j.id === v.actifId);
  const saute = v.mode === "boum";
  return (
    <>
      <TelephoneHaut v={v} actif={actif} joueur={joueur} />
      <div key={v.fait?.type === "boum" && saute ? v.fait.n : "calme"} className={`cvs-tel-feuille cvs-tel-hors${saute ? " cvs-tel-hors--boum" : ""}${recharge ? " cvs-tel-hors--souffle" : ""}`}>
        <p className="cvs-tel-hors__rang">{rangOrdinal(place)}<span className="sr-only"> Tu as sauté, mais tu as encore du souffle.</span></p>
        {/* Mon pion, tout en suie, contre la bombe : il gonfle les joues, elle penche. */}
        <div className="cvs-tel-duo" aria-hidden="true">
          <span className="cvs-tel-duo__moi"><PionJoueur joueur={joueur} regard={saute ? "surpris" : "droite"} /></span>
          {saute ? <TelephoneBoum /> : <TelephoneBombe angle={v.mode === "tour" ? 270 : null} palier={v.tension >= 0.55 ? "inquiet" : "calme"} lettres={v.lettres} />}
          {recharge && <svg className="cvs-tel-vent" viewBox="0 0 120 80" fill="none" stroke="var(--encre)" strokeWidth="6" strokeLinecap="round"><path d="M6 24H74c20 0 22-20 6-20-10 0-12 10-4 13M22 44H104c14 0 16 20 2 20-9 0-11-8-4-11M10 64H58" /></svg>}
        </div>
        <p className="cvs-tel-hors__suivi">{v.mode === "tour" ? (v.frappe ? <Mot mot={v.frappe} lettres={v.lettres} /> : `${actif?.pseudo ?? "Quelqu’un"} cherche un mot`) : saute ? "Boum\u00a0!" : "La bombe se rallume"}</p>
        <Bouton
          large
          disabled={recharge || v.mode !== "tour"}
          onClick={() => {
            setRecharge(true);
            navigator.vibrate?.(30);
            envoyer({ souffle: true } satisfies MessageCaVaSauter);
          }}
        >
          {recharge ? "Reprends ton souffle" : "Souffler"}
        </Bouton>
        <p className="sr-only">{v.souffles > 0 ? `${pluriel(v.souffles, "souffle", "souffles")} sur la bombe` : "La télé tremble, la mèche ne change pas."}</p>
      </div>
    </>
  );
}

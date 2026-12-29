"use client";

// « Ça va sauter » au téléphone : le clavier du jeu reste en place du début à la fin ; seul ce qui est au-dessus change.
// Passé le point de non-retour, tous les téléphones rougissent, tremblent et vibrent ; les touches, elles, ne bougent jamais.
// Les yeux de la bête s’y ouvrent, et le danger s’entend dans la main (son-telephone.ts).
// Sauté, on garde un pouvoir : souffler sur la bombe, qui secoue la télé sans rien changer à la mèche.

import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { SAUTER_MOT_MAX, SAUTER_SOUFFLE_MS, type MessageCaVaSauter, type VueTelephoneCaVaSauter } from "@blink/shared";
import { BandeauTour, Bouton, Clavier, EcranCentre, Message } from "../../composants";
import { pluriel, rangOrdinal } from "../../lib/format";
import { LienContexte } from "../../telephone/commun";
import type { PropsMiniJeuTelephone } from "../types";
import { lireVue } from "../vue";
import { Bombe } from "./bombe";
import { Mot } from "./dessins";
import { ajouterLettre, COUPURE, creerDebit, effacerLettre, folieDe, lettreDeTouche, palierDe, RAFALE, raisonCourte, raisonLongue, tailleDesLettres, vibration, type Debit } from "./logique";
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
      <EcranCentre variante="intro" joueur={joueur} titre="Ça va sauter" note="Le clavier est déjà là quand la bombe arrive chez toi.">
        <p>{v?.regle ?? "Une seule vie : tape un mot qui contient les lettres de la bombe avant qu’elle saute."}</p>
      </EcranCentre>
    );
  }

  if (v.etape === "resultats") {
    return (
      <EcranCentre surtitre="Ton rang" geant={v.rang} note={v.issue.gagnant ? pluriel(v.mots, "mot trouvé", "mots trouvés") : v.issue.departage}>
        {v.sangFroid > 0 && <p>{pluriel(v.sangFroid, "mot trouvé", "mots trouvés")} en pleine panique</p>}
        {v.plusLong && <p>Ton mot le plus long{"\u00a0"}: <b className="cvs-tel-long">{v.plusLong}</b></p>}
      </EcranCentre>
    );
  }

  return <TelephoneJeu v={v} etat={etat} moi={joueur.id} envoyer={envoyer} />;
}

interface PropsTelephoneJeu {
  v: VueJeu;
  etat: PropsMiniJeuTelephone["etat"];
  moi: string;
  envoyer: (m: unknown) => void;
}

function TelephoneJeu({ v, etat, moi, envoyer }: PropsTelephoneJeu) {
  const palier = palierDe(v.tension);
  const boum = v.mode === "boum" && v.fait?.type === "boum" ? v.fait : null;
  const actif = etat.joueurs.find((j) => j.id === v.actifId);
  useVibration(v.aMoi, v.mode === "tour" ? v.tension : 0, boum?.n ?? null);
  useSonTelephone({ aMoi: v.aMoi, tension: v.mode === "tour" ? v.tension : 0, boum: boum?.n ?? null, rang: etat.joueurs.findIndex((j) => j.id === moi), coupe: sonCoupeDepuis(etat.reglages) });
  const chaleur = v.mode === "depart" ? 0 : Math.min(0.95, v.tension);
  return (
    <div className="cvs-tel-jeu" data-palier={v.mode === "depart" ? "calme" : palier} style={{ ["--folie" as string]: v.mode === "tour" ? folieDe(v.tension) : 0 }}>
      <i className="cvs-tel-chaleur" style={{ opacity: chaleur }} aria-hidden="true" />
      {palier === "panique" && v.mode === "tour" && (
        <>
          <i className="cvs-tel-alarme" aria-hidden="true" />
          {/* La même bête qu’à la télé, derrière les lettres. */}
          <svg className="cvs-tel-yeux" viewBox="0 0 390 150" aria-hidden="true">
            <path d="M8 34Q82 22 158 104 60 138 8 34ZM382 34Q308 22 232 104 330 138 382 34Z" fill="var(--c-rue)" />
            <path d="M84 52Q100 76 90 104 74 80 84 52ZM306 52Q290 76 300 104 316 80 306 52Z" fill="var(--j-tomate)" />
          </svg>
        </>
      )}
      {boum ? (
        <BandeauTour variante="attente" consigne={v.entrainement ? "Boum, pour de faux\u00a0!" : `${actif?.pseudo ?? "Quelqu’un"} a sauté\u00a0!`} />
      ) : (
        <BandeauTour joueur={actif} moi={v.aMoi} consigne={v.entrainement ? "Pour de faux" : v.duel ? "Duel" : `Encore ${v.debout} debout`} />
      )}
      {v.place === null ? <TelephoneClavier key={`${v.entrainement}`} v={v} etat={etat} moi={moi} envoyer={envoyer} /> : <TelephoneSouffle v={v} etat={etat} envoyer={envoyer} />}
      {boum && <i key={boum.n} className="cvs-tel-eclair" aria-hidden="true" />}
    </div>
  );
}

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

/** Le mot rétrécit pour tenir sur une ligne à 360 px, même à 25 lettres. */
const tailleMot = (n: number) => (n <= 10 ? 36 : n <= 14 ? 27 : n <= 18 ? 21 : 17);

/** Ce qui vient de se passer, ou ce qui m’attend, en une ligne. */
function nouvelle(v: VueJeu, etat: PropsMiniJeuTelephone["etat"], moi: string): string {
  const { fait } = v;
  const qui = etat.joueurs.find((j) => j.id === fait?.joueurId)?.pseudo ?? "Quelqu’un";
  if (v.mode === "depart") return v.entrainement ? "Un mot chacun, et personne n’est éliminé." : v.duel ? "Plus que deux. Respirez." : "Une seule vie. Le dernier debout gagne.";
  if (fait?.type === "refus" && fait.joueurId === v.actifId) return `${fait.mot}\u00a0: ${raisonCourte(fait.raison, fait.lettres)}`;
  if (fait?.type === "boum" || (fait?.type === "passe" && fait.pourquoi === "temps")) return `On pouvait dire ${fait.exemple}.`;
  if (fait?.type === "passe") return `${qui} est parti, la bombe passe.`;
  if (v.avantMoi === 1) return "Tu es juste après\u00a0!";
  if (fait?.type === "valide" && fait.joueurId === moi) return `${fait.mot} passe${fait.inExtremis ? ", in extremis\u00a0!" : "."}`;
  return v.avantMoi === null ? "" : `${v.avantMoi} passages avant toi`;
}

function TelephoneClavier({ v, etat, moi, envoyer }: PropsTelephoneJeu) {
  const { tour, lettres, fait, aMoi } = v;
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
  const classe = refus ? "cvs-tel-tour cvs-tel-tour--moi cvs-tel-tour--refus" : aMoi ? "cvs-tel-tour cvs-tel-tour--moi" : "cvs-tel-tour";
  return (
    <div ref={cadre} className={classe} role="group" aria-label={aMoi ? "Ton tour" : "La bombe est ailleurs"} tabIndex={-1}>
      <p className="sr-only" role="status">{aMoi ? `À toi. Un mot avec ${epeler(lettres)}.` : ""}</p>
      {v.mode === "boum" ? (
        <p key="boum" className="cvs-tel-lettres cvs-tel-lettres--boum">Boum{"\u00a0"}!</p>
      ) : lettres ? (
        <p className="cvs-tel-lettres" style={{ ["--serre" as string]: tailleDesLettres(lettres) / 112 }} aria-label={epeler(lettres)}>{lettres}</p>
      ) : (
        <p className="cvs-tel-lettres cvs-tel-lettres--annonce">{v.entrainement ? "Essai" : v.duel ? "Duel" : "Prêts\u00a0?"}</p>
      )}
      <div className="cvs-tel-frappe" style={{ ["--taille" as string]: `${tailleMot(montre.length)}px` }}>
        {montre ? <Mot mot={montre} lettres={lettres} /> : aMoi && <span className="cvs-tel-frappe__vide">Tape ton mot</span>}
      </div>
      <div className="cvs-tel-retour">
        {refus ? <Message key={refus.n} variante="erreur"><span className="cvs-tel-refus--long">{raisonLongue(refus.raison, refus.lettres)}</span><span className="cvs-tel-refus--court">{`${refus.mot}\u00a0: ${raisonCourte(refus.raison, refus.lettres)}`}</span></Message> : !aMoi && <p>{nouvelle(v, etat, moi)}</p>}
      </div>
      <div className="cvs-tel-touches">
        <Clavier peutEnvoyer={peutEnvoyer} surLettre={lettre} surEffacer={effacer} surEnvoyer={proposer} />
      </div>
      {/* Par-dessus tout, sans rien bloquer : le clavier, dessous, prend déjà les lettres, et la première enlève l’annonce. */}
      {aMoi && !frappe && <TelephoneAnnonce key={tour} lettres={lettres} />}
    </div>
  );
}

/** « À TOI ! » et les lettres, sur tout l’écran, une fois. */
function TelephoneAnnonce({ lettres }: { lettres: string }) {
  const [finie, setFinie] = useState(false);
  if (finie) return null;
  return <p className="cvs-tel-claque" aria-hidden="true" onAnimationEnd={() => setFinie(true)}><span>À TOI{"\u00a0"}!</span><b>{lettres}</b></p>;
}

// ---------- Sauté : souffler ----------

function TelephoneSouffle({ v, etat, envoyer }: Omit<PropsTelephoneJeu, "moi">) {
  const [recharge, setRecharge] = useState(false);
  useEffect(() => {
    if (!recharge) return;
    const id = window.setTimeout(() => setRecharge(false), RECHARGE_MS);
    return () => window.clearTimeout(id);
  }, [recharge]);
  const actif = etat.joueurs.find((j) => j.id === v.actifId);
  const pret = !recharge && v.mode === "tour";
  return (
    <div className="cvs-tel-hors">
      <p className="cvs-tel-hors__place"><b>{v.place === null ? "Hors jeu" : rangOrdinal(v.place)}</b> <span>Tu as sauté, mais tu as encore du souffle.</span></p>
      <div className={recharge ? "cvs-tel-hors__bombe cvs-tel-hors__bombe--penche" : "cvs-tel-hors__bombe"} aria-hidden="true"><Bombe angle={180} palier={v.tension >= 0.55 ? "inquiet" : "calme"} /><p>{v.lettres}</p></div>
      <p className="cvs-tel-hors__suivi">{v.mode === "tour" ? (v.frappe ? <Mot mot={v.frappe} lettres={v.lettres} /> : `${actif?.pseudo ?? "Quelqu’un"} cherche un mot`) : v.mode === "boum" ? "Boum\u00a0!" : "La bombe se rallume"}</p>
      <Bouton
        large
        disabled={!pret}
        onClick={() => {
          setRecharge(true);
          navigator.vibrate?.(30);
          envoyer({ souffle: true } satisfies MessageCaVaSauter);
        }}
      >
        {recharge ? "Reprends ton souffle" : "Souffler"}
      </Bouton>
      <p className="cvs-tel-hors__compte">{v.souffles > 0 ? `${pluriel(v.souffles, "souffle", "souffles")} sur la bombe` : "La télé tremble, la mèche ne change pas."}</p>
    </div>
  );
}

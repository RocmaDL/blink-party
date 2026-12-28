"use client";

// « Ça va sauter » au téléphone : attendre la bombe, puis taper un mot sur le clavier du jeu.

import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { SAUTER_ALPHABET, SAUTER_MOT_MAX, type FaitSauter, type MessageCaVaSauter, type RefusSauter, type VueTelephoneCaVaSauter } from "@blink/shared";
import { Clavier, EcranCentre, Message, PionJoueur } from "../../composants";
import { nombre, pluriel, rangOrdinal, signe } from "../../lib/format";
import { LienContexte } from "../../telephone/commun";
import type { PropsMiniJeuTelephone } from "../types";
import { lireVue } from "../vue";
import { Coeur, Mot, Vies } from "./dessins";
import { ajouterLettre, chaleur, creerDebit, effacerLettre, lettreDeTouche, lettresManquantes, type Debit, type Temps } from "./logique";
import { MecheTelephone, useBattementEnMain, useMeche, type MecheVive } from "./meche";
import "./telephone-sauter.css";

type VueJeu = Extract<VueTelephoneCaVaSauter, { etape: "jeu" }>;

/** Six frappes par seconde au plus : la télé suit en direct, le serveur n’est pas inondé. */
const FRAPPE_MS = 170;
/** Sans réponse du serveur au bout de ce temps, le mot peut repartir. */
const SANS_REPONSE_MS = 2500;

const points = (n: number) => `${nombre(n)}\u00a0${Math.abs(n) > 1 ? "points" : "point"}`;
const epeler = (lettres: string) => [...lettres].join(" ");

export function Telephone({ vue, etat, envoyer, joueur, maintenant }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephoneCaVaSauter>(vue, ["intro", "jeu", "manche", "resultats"]);

  if (!v || v.etape === "intro") {
    return (
      <EcranCentre variante="intro" joueur={joueur} titre="Ça va sauter" note="Un clavier apparaîtra quand la bombe sera chez toi.">
        <p>{v?.regle ?? "Trouve un mot qui contient les lettres de la bombe avant qu’elle saute."}</p>
      </EcranCentre>
    );
  }

  if (v.etape === "resultats") {
    return (
      <EcranCentre surtitre="Ton rang" geant={v.rang} note={v.issue.gagnant ? pluriel(v.mots, "mot trouvé", "mots trouvés") : v.issue.departage}>
        <p><b>{points(v.points)}</b></p>
        {v.sangFroid > 0 && <p>{pluriel(v.sangFroid, "mot trouvé", "mots trouvés")} in extremis</p>}
        {v.plusLong && <p>Ton mot le plus long{"\u00a0"}: <b className="cvs-tel-long">{v.plusLong}</b></p>}
      </EcranCentre>
    );
  }

  if (v.etape === "manche") {
    return (
      <EcranCentre surtitre={v.manche.double ? `${v.manche.titre}, points doublés` : v.manche.titre} geant={rangOrdinal(v.place)} note={v.derniere ? "Place aux résultats." : "Une nouvelle manche arrive."}>
        <p>{v.mots > 0 ? <><b>{signe(v.gain)}</b>, tu en es à {points(v.points)}.</> : <>Aucun mot, donc aucun point. Tu en es à {points(v.points)}.</>}</p>
      </EcranCentre>
    );
  }

  const annonce = v.aMoi ? `À toi. Un mot avec ${epeler(v.lettres)}.` : v.avantMoi === 1 && v.lettres ? `Tu es juste après. Lettres ${epeler(v.lettres)}.` : "";
  return (
    <>
      <p className="sr-only" role="status">{annonce}</p>
      <TelephoneMeche v={v} maintenant={maintenant}>
        {(temps) => (v.aMoi ? <TelephoneTour key={v.tour} v={v} temps={temps} envoyer={envoyer} /> : <TelephoneAttente v={v} etat={etat} moi={joueur.id} />)}
      </TelephoneMeche>
    </>
  );
}

// ---------- La mèche, pour tous : la même qu’à la télé, et l’écran qui chauffe avec elle ----------

function TelephoneMeche({ v, maintenant, children }: { v: VueJeu; maintenant: () => number; children: (temps: Temps) => ReactNode }) {
  const meche = useRef<MecheVive>(null);
  const fond = useRef<HTMLDivElement>(null);
  const temps = useMeche(v.meche, null, maintenant, (reste) => {
    meche.current?.bruler(reste);
    if (fond.current) fond.current.style.opacity = (v.meche ? 0.78 * chaleur(reste) : 0).toFixed(3);
  });
  return (
    <div className="cvs-tel-jeu" data-temps={v.meche ? temps : "calme"}>
      <div ref={fond} className="cvs-tel-chaleur" aria-hidden="true" />
      <MecheTelephone ref={meche} allumee={v.meche !== null} />
      {children(temps)}
    </div>
  );
}

// ---------- Mon tour : les lettres, le mot, le clavier ----------

const RAISON: Record<RefusSauter, (lettres: string) => string> = {
  lettres: (lettres) => `Il faut ${lettres} dans le mot, à la suite.`,
  inconnu: () => "Ce mot n’est pas dans le dictionnaire.",
  deja_dit: () => "Ce mot a déjà été dit.",
};

/** Le mot rétrécit pour tenir sur une ligne à 360 px, même à 25 lettres. */
const tailleMot = (n: number) => (n <= 10 ? 36 : n <= 14 ? 27 : n <= 18 ? 21 : 17);

function TelephoneTour({ v, temps, envoyer }: { v: VueJeu; temps: Temps; envoyer: (m: unknown) => void }) {
  const { tour, lettres, fait } = v;
  const [frappe, setFrappe] = useState("");
  /** Le dernier fait avant ce tour : un ancien refus ne se raffiche pas. */
  const [faitAvant] = useState(fait?.n ?? null);
  /** Change à une coupure et à un refus sans fait (« Pas si vite. », affiché par l’écran commun) : le mot peut repartir. */
  const { jeton } = useContext(LienContexte);
  const [envoi, setEnvoi] = useState<{ mot: string; fait: number | null; jeton: string } | null>(null);
  const attend = envoi !== null && envoi.mot === frappe && envoi.fait === (fait?.n ?? null) && envoi.jeton === jeton;
  const refus = fait?.type === "refus" && fait.n !== faitAvant && fait.mot === frappe ? fait : null;

  const emettre = useRef<(m: MessageCaVaSauter) => void>(envoyer);
  useEffect(() => {
    emettre.current = envoyer;
  }, [envoyer]);

  const debit = useRef<Debit | null>(null);
  useEffect(() => {
    const d = creerDebit((f) => emettre.current({ tour, frappe: f }), FRAPPE_MS, {
      maintenant: () => performance.now(),
      apres: (ms, action) => {
        const id = window.setTimeout(action, ms);
        return () => window.clearTimeout(id);
      },
    });
    debit.current = d;
    return () => d.arreter();
  }, [tour]);
  const montree = useRef("");
  useEffect(() => {
    if (frappe === montree.current) return;
    montree.current = frappe;
    debit.current?.pousser(frappe);
  }, [frappe]);

  // Le tour prend le focus : Entrée envoie le mot, et ne presse plus le bouton touché juste avant.
  const cadre = useRef<HTMLDivElement>(null);
  useEffect(() => cadre.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    // Absent de Safari : le clavier qui apparaît suffit alors.
    navigator.vibrate?.([70, 50, 70]);
  }, []);
  useBattementEnMain(temps === "panique" || temps === "dedans");
  useEffect(() => {
    if (!attend) return;
    const id = window.setTimeout(() => setEnvoi(null), SANS_REPONSE_MS);
    return () => window.clearTimeout(id);
  }, [attend]);

  const lettre = useCallback((l: string) => setFrappe((f) => ajouterLettre(f, l, SAUTER_MOT_MAX)), []);
  const effacer = useCallback(() => setFrappe(effacerLettre), []);
  const peutEnvoyer = frappe.length > 0 && !attend && !refus;
  const proposer = useCallback(() => {
    if (!peutEnvoyer) return;
    debit.current?.vider();
    emettre.current({ tour, mot: frappe });
    setEnvoi({ mot: frappe, fait: fait?.n ?? null, jeton });
  }, [peutEnvoyer, tour, frappe, fait, jeton]);

  // Clavier d’ordinateur, à l’écoute dès que le tour s’affiche : la première lettre ne se perd pas.
  useLayoutEffect(() => {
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
  }, [lettre, effacer, proposer]);

  const manquantes = lettresManquantes(SAUTER_ALPHABET, v.lettresFaites);
  return (
    <div ref={cadre} className="cvs-tel-tour" role="group" aria-label="Ton tour" tabIndex={-1}>
      <div className="cvs-tel-tour__haut">
        <p className="cvs-tel-tour__consigne"><b>À toi{"\u00a0"}!</b> Un mot avec</p>
        <Vies vies={v.vies} className="cvs-tel-vies" />
      </div>
      <p className="cvs-tel-lettres" aria-label={epeler(lettres)}>{lettres}</p>
      <div className="cvs-tel-frappe" style={{ ["--taille" as string]: `${tailleMot(frappe.length)}px` }}>
        {frappe ? <Mot mot={frappe} lettres={lettres} /> : <span className="cvs-tel-frappe__vide">Tape ton mot</span>}
      </div>
      <div className="cvs-tel-retour">
        {refus ? (
          <Message key={refus.n} variante="erreur">{RAISON[refus.raison](lettres)}</Message>
        ) : (
          manquantes.length > 0 && <p className="cvs-tel-legende"><Coeur /> Les lettres qui te manquent pour une vie</p>
        )}
      </div>
      {/* Par-dessus tout, sans rien bloquer : la première lettre compte, et l’efface. */}
      <Claque couper={frappe !== ""}>À toi{"\u00a0"}!</Claque>
      <Clavier reperes={{ lettres: manquantes, signe: <span className="cvs-tel-manque"><Coeur /></span>, dit: "te manque pour une vie" }} peutEnvoyer={peutEnvoyer} surLettre={lettre} surEffacer={effacer} surEnvoyer={proposer} />
    </div>
  );
}

// ---------- Pas mon tour : où est la bombe, quand elle arrive, ce qu’il me reste ----------

/** Un mot plein écran qui claque une fois, puis s’enlève : rien ne reste posé sur le clavier. `couper` l’enlève tout de suite, pour de bon. */
function Claque({ boum = false, couper = false, children }: { boum?: boolean; couper?: boolean; children: ReactNode }) {
  const [finie, setFinie] = useState(false);
  if (couper && !finie) setFinie(true);
  if (finie || couper) return null;
  return <p className={boum ? "cvs-tel-claque cvs-tel-claque--boum" : "cvs-tel-claque"} aria-hidden="true" onAnimationEnd={() => setFinie(true)}>{children}</p>;
}

/** Ce qui vient de m’arriver, en une phrase. Un refus ne compte plus une fois la bombe passée. */
function retourDuTour(fait: FaitSauter | null): { variante: "succes" | "erreur" | "info"; texte: string } | null {
  if (fait?.type === "valide") return { variante: "succes", texte: `${fait.mot} passe${fait.inExtremis ? " in extremis" : ""}${fait.vie ? ", et tu gagnes une vie\u00a0!" : fait.inExtremis ? "\u00a0!" : "."}` };
  if (fait?.type === "boum") return { variante: "erreur", texte: `Boum\u00a0! ${fait.elimine ? "C’était ta dernière vie." : "Une vie en moins."}` };
  return null;
}

function TelephoneAttente({ v, etat, moi }: { v: VueJeu; etat: PropsMiniJeuTelephone["etat"]; moi: string }) {
  const actif = etat.joueurs.find((j) => j.id === v.actifId);
  /** Chez moi sans que ce soit mon tour : la manche s’annonce et je commence, ou la bombe vient de sauter ici. */
  const chezMoi = v.actifId === moi;
  const jeCommence = chezMoi && v.fait === null;
  const vientDeSauter = chezMoi && v.fait?.type === "boum";
  const retour = retourDuTour(v.fait);
  const elimine = v.avantMoi === null;
  const jeSuis = v.avantMoi === 1 && !chezMoi;
  useEffect(() => {
    if (vientDeSauter) navigator.vibrate?.([0, 300, 420]);
  }, [vientDeSauter]);
  const manquantes = lettresManquantes(SAUTER_ALPHABET, v.lettresFaites);
  return (
    <div className="cvs-tel-attente">
      {vientDeSauter && <Claque boum>Boum{"\u00a0"}!</Claque>}
      {v.manche.double && <p className="cvs-tel-double"><b>{v.manche.titre}</b> Les points comptent double.</p>}
      <div className="cvs-tel-chez">
        {actif && <span aria-hidden="true"><PionJoueur joueur={actif} taille={56} /></span>}
        <p className="cvs-tel-chez__texte">
          <span>{!actif ? v.manche.titre : `${v.duel ? "Duel\u00a0: la" : "La"} bombe ${vientDeSauter ? "a sauté" : "est"} chez`}</span>
          <b>{chezMoi ? "toi" : (actif?.pseudo ?? "personne, elle dort")}</b>
        </p>
        {actif && v.lettres && !jeSuis && <p className="cvs-tel-chez__lettres" aria-label={`Lettres ${epeler(v.lettres)}`}>{v.lettres}</p>}
      </div>

      {elimine ? (
        <p className="cvs-tel-avant">
          <b>{v.place === null ? "Hors jeu" : rangOrdinal(v.place)}</b>
          <span>Plus de vie pour cette manche. {v.points > 0 && <>Tu as {points(v.points)}.</>}</span>
        </p>
      ) : jeSuis ? (
        <div className="cvs-tel-avant cvs-tel-avant--moi">
          <b>Tu es juste après</b>
          <p className="cvs-tel-lettres" aria-hidden="true">{v.lettres}</p>
          {/* Un mot trouvé change les lettres ; une explosion les laisse, sauf au deuxième échec de suite. */}
          <span>Si ça saute, ces lettres peuvent être pour toi.</span>
        </div>
      ) : (
        <p className="cvs-tel-avant">
          <b>{jeCommence ? "À toi" : v.avantMoi === 1 ? "À suivre" : v.avantMoi}</b>
          <span>{jeCommence ? `${v.manche.double ? "Tu commences" : `${v.manche.titre}\u00a0: tu commences`}. Le clavier arrive.` : v.avantMoi === 1 ? "Elle revient chez toi au prochain passage." : `passages avant qu’elle ${vientDeSauter ? "revienne" : "arrive"} chez toi`}</span>
        </p>
      )}

      {retour && <Message key={v.fait?.n} variante={retour.variante}>{retour.texte}</Message>}

      {!elimine && !jeSuis && (
        <div className="cvs-tel-vie">
          <div className="cvs-tel-vie__titre">
            <p>Encore <b>{pluriel(manquantes.length, "lettre", "lettres")}</b> pour une vie</p>
            <Vies vies={v.vies} className="cvs-tel-vies" />
          </div>
          <p className="sr-only">{`Il te manque\u00a0: ${manquantes.join(", ")}`}</p>
          <ul className="cvs-tel-alphabet" aria-hidden="true">
            {[...SAUTER_ALPHABET].map((l) => <li key={l} className={manquantes.includes(l) ? "cvs-tel-alphabet__reste" : "cvs-tel-alphabet__faite"}>{l}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}

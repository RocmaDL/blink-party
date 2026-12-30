"use client";

// « Balade ministère » au téléphone : une carte du monde à pincer, glisser et toucher. Un appui pose l’épingle, et elle compte
// aussitôt ; « J’ai fini » sert seulement à ne pas faire attendre les autres.

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { MessageBaladeMystere, PositionBalade, VueTelephoneBaladeMystere } from "@blink/shared";
import { BandeauTour, Bouton, EcranCentre, Gabarit, Icone, Minuteur } from "../../composants";
import { nombre, pluriel, rangOrdinal } from "../../lib/format";
import { useCompteARebours } from "../../lib/horloge";
import type { CadreCarte } from "../../lib/gestes-carte";
import type { CommandesCarte } from "../../lib/use-gestes-carte";
import { useApresLaTele } from "../apres-la-tele";
import type { PropsMiniJeuTelephone } from "../types";
import { lireVue } from "../vue";
import { CarteMonde, PionCarte, VUE_DEPART, vueSur } from "./carte";
import { chargerDetail } from "./dessin";
import type { Boite } from "./etiquettes";
import { creerExpediteur, memePosition, type Expediteur } from "./epingle";
import { arrondi, km, nomBalade, NOM_MS, placesReperes, reperes } from "./partage";
import "./carte.css";
import "./telephone-balade.css";

const TEXTE_TELEPHONE = 16;
/** Taille des têtes d’épingles, en pixels. */
const TETE = 60;
/** Sans confirmation du serveur au bout de ce temps, le message est considéré comme perdu : on le renvoie. */
const SANS_REPONSE_MS = 2_500;

export function Telephone({ vue, etat, joueur, maintenant, envoyer }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephoneBaladeMystere>(vue, ["intro", "devinette", "revelation", "resultats"]);
  // Dès l’intro : les noms et le relief seront là quand la carte s’ouvrira.
  useEffect(() => void chargerDetail(), []);

  if (!v || v.etape === "intro") {
    return (
      <EcranCentre variante="intro" joueur={joueur} titre="Balade ministère" note="Regarde la télé">
        <span className="sr-only">{v?.regle ?? "Une vidéo se promène quelque part. Devine où, et pose ton épingle sur la carte."}</span>
      </EcranCentre>
    );
  }
  if (v.etape === "resultats") {
    return (
      <EcranCentre variante={v.rang === 1 ? "envoye" : "resultat"} regard={v.rang === 1 ? "clin" : "haut"} surtitre={<span className="sr-only">Ton rang</span>} geant={rangOrdinal(v.rang)} note={v.issue.gagnant ? null : v.issue.departage}>
        <b>{pluriel(v.total, "point", "points")}</b>
      </EcranCentre>
    );
  }
  if (v.etape === "revelation") return <TelephoneRevelation key={`${v.entrainement}-${v.manche}`} v={v} joueurs={etat.joueurs} />;
  return <TelephoneDevinette key={`${v.entrainement}-${v.manche}`} v={v} maintenant={maintenant} envoyer={envoyer} joueur={joueur} />;
}

// ---------- Ce qui flotte sur la carte ----------

/** Aucun nom sous les deux touches de zoom, sous le bouton s’il y est, ni dans l’arrondi du haut. */
const touches = ({ largeur, hauteur }: CadreCarte, bouton: number): Boite[] => [
  { x0: largeur - 84, y0: hauteur - bouton - 152, x1: largeur, y1: hauteur },
  { x0: 0, y0: hauteur - bouton, x1: largeur, y1: hauteur },
  ...arrondi({ largeur }),
];
/** La hauteur du bouton et de ses marges. */
const BOUTON = 96;

function BoutonsZoom({ carte }: { carte: React.RefObject<CommandesCarte | null> }) {
  return (
    <div className="bm-tel-zoom">
      <Bouton taille="carre" variante="secondaire" aria-label="Zoomer" onClick={() => carte.current?.zoomer(2)}><Icone nom="plus" /></Bouton>
      <Bouton taille="carre" variante="secondaire" aria-label="Dézoomer" onClick={() => carte.current?.zoomer(0.5)}><Icone nom="moins" /></Bouton>
    </div>
  );
}

/** Le geste attendu, dessiné sur la carte à l’essai : deux doigts qui s’écartent, puis un doigt qui touche. */
function TelephoneGeste({ genre }: { genre: "pincer" | "toucher" }) {
  const doigt = (
    <>
      <circle r={13} fill="none" stroke="var(--papier)" strokeWidth={6} className="bm-tel-onde" />
      <path d="M-19 6 A19 19 0 0 1 19 6 L26 480 H-26 Z" fill="var(--joueur)" stroke="var(--c-nuit)" strokeWidth={5} />
      <path d="M-10 6 A10 10 0 0 1 10 6 V13 A10 5 0 0 1 -10 13 Z" fill="var(--c-lampe)" stroke="var(--c-nuit)" strokeWidth={3} />
      <path d="M-9 74 Q0 79 9 74" fill="none" stroke="var(--c-nuit)" strokeWidth={3} strokeLinecap="round" />
    </>
  );
  return (
    <div className="bm-tel-geste" aria-hidden="true">
      <svg viewBox="-100 -100 200 200">
        {genre === "pincer"
          ? <><g className="bm-tel-doigt bm-tel-doigt--gauche">{doigt}</g><g className="bm-tel-doigt bm-tel-doigt--droite">{doigt}</g></>
          : <g className="bm-tel-doigt bm-tel-doigt--appui">{doigt}</g>}
      </svg>
    </div>
  );
}

// ---------- Devinette ----------

type PropsDevinette = { v: Extract<VueTelephoneBaladeMystere, { etape: "devinette" }> } & Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer" | "joueur">;

function TelephoneDevinette({ v, maintenant, envoyer, joueur }: PropsDevinette) {
  // Le compte à rebours ne dit rien avant la première image.
  const enChargement = (useCompteARebours(v.ouvertA, maintenant) ?? v.ouvertA - maintenant()) > 0;
  const [epingle, setEpingle] = useState<PositionBalade | null>(v.epingle);
  const [zoome, setZoome] = useState(false);
  /** Ce que je viens de demander au bouton, tant que le serveur ne l’a pas confirmé. */
  const [demande, setDemande] = useState<boolean | null>(null);
  const fini = demande ?? v.fini;
  const carte = useRef<CommandesCarte>(null);
  /** L’épingle d’avant le dernier appui : un double appui la remet. */
  const avant = useRef<PositionBalade | null>(v.epingle);
  const expediteur = useRef<Expediteur | null>(null);
  const transmettre = useRef<(p: PositionBalade, verrou: boolean) => void>(() => {});

  useEffect(() => {
    transmettre.current = (p, verrou) => {
      const message: MessageBaladeMystere = { manche: v.manche, lat: p.lat, lon: p.lon, verrou };
      envoyer(message);
    };
  });
  useEffect(() => {
    const e = creerExpediteur((p) => transmettre.current(p, false));
    expediteur.current = e;
    return () => e.vider();
  }, []);
  // Un message perdu (réseau, écran verrouillé) : la carte montre l’épingle, le serveur ne l’a pas. On la renvoie.
  const recue = memePosition(epingle, v.epingle);
  useEffect(() => {
    if (recue || !epingle) return;
    const id = window.setInterval(() => transmettre.current(epingle, false), SANS_REPONSE_MS);
    return () => window.clearInterval(id);
  }, [recue, epingle]);
  useEffect(() => {
    if (demande === null) return;
    const id = window.setTimeout(() => setDemande(null), demande === v.fini ? 0 : SANS_REPONSE_MS);
    return () => window.clearTimeout(id);
  }, [demande, v.fini]);

  const poser = (p: PositionBalade) => {
    if (fini) return;
    avant.current = epingle;
    setEpingle(p);
    expediteur.current?.poser(p, v.finMancheA - maintenant());
  };
  const reprendre = () => {
    if (fini) return;
    expediteur.current?.oublier();
    setEpingle(avant.current);
  };
  const basculer = (verrou: boolean) => {
    if (!epingle) return;
    expediteur.current?.oublier();
    setDemande(verrou);
    transmettre.current(epingle, verrou);
  };

  const etape = etapeEssai(zoome, epingle !== null, fini);
  // Insécables : l’indice se coupe avant « de Paris », ni après « nord- », ni après « de ».
  const indice = v.indices.at(-1)?.replaceAll("-", "\u2011").replace(/ d[eu] .*/, (ville) => ` ${ville.slice(1).replaceAll(" ", "\u00a0")}`);
  const consigne = epingle ? "Ton épingle compte déjà." : <>Pose ton épingle{indice ? <span className="sr-only"> sur la carte</span> : " sur la carte"}</>;
  return (
    <>
      {/* Un indice arrive : il prend la grande ligne, et la consigne monte ici. */}
      <div className="bm-tel-bandeau">
        <BandeauTour variante="tous" moi={!fini} consigne={fini ? undefined : indice ? consigne : v.fois === 2 ? <span aria-hidden="true">Points doubles</span> : undefined} />
      </div>
      <Gabarit
        variante="plein"
        envoye={fini}
        consigne={<>
          <p className="sr-only">{nomBalade(v)}</p>
          <p role="status" className="bm-tel-ligne">
            {indice
              ? <span key={indice} className="bm-tel-indice"><span className="sr-only">Indice{"\u00a0"}: </span>{indice}</span>
              : v.entrainement ? <span key={etape}>{GESTES[etape]}</span>
              : fini ? <TelephoneFinis finis={v.finis} presents={v.presents} />
              : <b key={epingle ? "posee" : "aucune"}>{consigne}</b>}
          </p>
        </>}
        minuteur={<Minuteur discret finA={v.finMancheA} maintenant={maintenant} />}
      >
        <div className="bm-tel-carte">
          <CarteMonde
            etiquette="Carte du monde. Touche un endroit pour y poser ton épingle."
            tactile
            depart={VUE_DEPART}
            texte={TEXTE_TELEPHONE}
            commandes={carte}
            surAppui={poser}
            surDouble={reprendre}
            surGeste={(genre) => genre === "zoom" && setZoome(true)}
            obstacles={(_, cadre) => touches(cadre, BOUTON)}
            surcouche={(ou) => epingle && <PionCarte key={`${epingle.lat} ${epingle.lon}`} {...ou(epingle)} astre={joueur.astre} couleur={joueur.couleur} taille={TETE} regard={fini ? "haut" : "bas"} />}
          />
          {v.entrainement && etape < 2 && <TelephoneGeste key={etape} genre={etape === 0 ? "pincer" : "toucher"} />}
          <div className="bm-tel-pouce">
            <BoutonsZoom carte={carte} />
            <div className="bm-tel-fini">
              {fini
                ? <Bouton large variante="secondaire" onClick={() => basculer(false)}>Déplacer mon épingle</Bouton>
                : <Bouton large appelle={v.entrainement && epingle !== null && !enChargement} etat={enChargement ? "attente" : "repos"} disabled={!epingle} onClick={() => basculer(true)}>{enChargement ? "La balade arrive" : "J’ai fini"}</Bouton>}
            </div>
          </div>
        </div>
      </Gabarit>
    </>
  );
}

/** L’essai, un geste après l’autre. Qui pose son épingle sans zoomer a déjà compris : on passe. */
const etapeEssai = (zoome: boolean, posee: boolean, fini: boolean) => (fini ? 3 : posee ? 2 : zoome ? 1 : 0);
const GESTES = ["Pince la carte pour zoomer.", "Touche la carte pour poser ton épingle.", "Appuie sur «\u00a0J’ai fini\u00a0».", "Même sans «\u00a0J’ai fini\u00a0», ton épingle compte."];

/** J’ai fini : une pupille par joueur, pleine quand il a fini aussi. */
function TelephoneFinis({ finis, presents }: { finis: number; presents: number }) {
  return (
    <span className="bm-tel-finis">
      <span className="sr-only">C’est noté. {finis} sur {presents} ont fini.</span>
      {Array.from({ length: presents }, (_, i) => <i key={i} data-fait={i < finis || undefined} />)}
    </span>
  );
}

// ---------- Révélation ----------

type PropsRevelation = { v: Extract<VueTelephoneBaladeMystere, { etape: "revelation" }>; joueurs: PropsMiniJeuTelephone["etat"]["joueurs"] };

/** Le lieu s’ouvre d’abord à la télé : le téléphone retient son souffle. */
function TelephoneRevelation(props: PropsRevelation) {
  return useApresLaTele(NOM_MS) ? <TelephoneLieu {...props} /> : <EcranCentre regard="haut" geant="…" />;
}

function TelephoneLieu({ v, joueurs }: PropsRevelation) {
  const carte = useRef<CommandesCarte>(null);
  const miennes = v.mien ? [v.mien] : [];
  const lieux = useRef([v.lieu, ...miennes]);
  useEffect(() => {
    const id = window.setTimeout(() => carte.current?.aller(vueSur(lieux.current, 84, 9), 1_100), 300);
    return () => window.clearTimeout(id);
  }, []);
  const distance = v.mien && km(v.mien.distanceKm);
  return (
    <>
      <BandeauTour variante="attente" moi={false} consigne={<><span className="sr-only">C’était </span><span className="bm-tel-lieu">{v.lieu.ville},</span> <span className="bm-tel-lieu">{v.lieu.pays}</span></>} />
      <Gabarit
        variante="plein"
        consigne={v.mien && distance
          ? <p className="bm-tel-distance" style={{ "--n": distance.length } as CSSProperties}><span>{distance}</span>{!v.entrainement && <span>+{nombre(v.mien.points)}</span>}</p>
          : <p><b>Tu n’as pas posé d’épingle.</b></p>}
      >
        <div className="bm-tel-carte bm-tel-carte--revelation">
          <CarteMonde
            etiquette={`Carte\u00a0: ${v.lieu.ville}, ${v.lieu.pays}`}
            tactile
            depart={VUE_DEPART}
            texte={TEXTE_TELEPHONE}
            commandes={carte}
            surcouche={reperes(v.lieu, miennes, joueurs, TETE, (i) => (i < 0 ? 900 : 1_400))}
            obstacles={(ou, cadre) => [...placesReperes(v.lieu, miennes, TETE)(ou, cadre), ...touches(cadre, 0)]}
          />
          <div className="bm-tel-pouce"><BoutonsZoom carte={carte} /></div>
        </div>
        {!v.entrainement && <p className="sr-only">{pluriel(v.total, "point", "points")} en tout, {rangOrdinal(v.rang)}.</p>}
      </Gabarit>
    </>
  );
}

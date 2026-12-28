"use client";

// « Balade ministère » au téléphone : une carte du monde à pincer, glisser et toucher. Un appui pose l’épingle, et elle compte
// aussitôt ; « J’ai fini » sert seulement à ne pas faire attendre les autres.

import { useEffect, useRef, useState } from "react";
import type { MessageBaladeMystere, PositionBalade, VueTelephoneBaladeMystere } from "@blink/shared";
import { BandeauTour, Bouton, EcranCentre, Gabarit, Icone, Minuteur } from "../../composants";
import { nombre } from "../../lib/format";
import { useCompteARebours } from "../../lib/horloge";
import type { CadreCarte } from "../../lib/gestes-carte";
import type { CommandesCarte } from "../../lib/use-gestes-carte";
import type { PropsMiniJeuTelephone } from "../types";
import { lireVue } from "../vue";
import { CarteMonde, Epingle, VUE_DEPART, vueSur } from "./carte";
import { chargerDetail } from "./dessin";
import type { Boite } from "./etiquettes";
import { creerExpediteur, memePosition, type Expediteur } from "./epingle";
import { km, nomBalade, placesReperes, pts, reperes } from "./partage";
import "./carte.css";
import "./telephone-balade.css";

const TEXTE_TELEPHONE = 16;
/** Sans confirmation du serveur au bout de ce temps, le message est considéré comme perdu : on le renvoie. */
const SANS_REPONSE_MS = 2_500;

export function Telephone({ vue, etat, joueur, maintenant, envoyer }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephoneBaladeMystere>(vue, ["intro", "devinette", "revelation", "resultats"]);
  // Dès l’intro : les noms et le relief seront là quand la carte s’ouvrira.
  useEffect(() => void chargerDetail(), []);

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
  if (v.etape === "revelation") return <TelephoneRevelation key={`${v.entrainement}-${v.manche}`} v={v} joueurs={etat.joueurs} />;
  return <TelephoneDevinette key={`${v.entrainement}-${v.manche}`} v={v} maintenant={maintenant} envoyer={envoyer} joueur={joueur} />;
}

// ---------- La carte, avec ses boutons ----------

/** Le coin des deux boutons : aucun nom n’est écrit dessous. */
const sousLesBoutons = ({ largeur, hauteur }: CadreCarte): Boite => ({ x0: largeur - 72, y0: hauteur - 126, x1: largeur, y1: hauteur });

function BoutonsZoom({ carte }: { carte: React.RefObject<CommandesCarte | null> }) {
  return (
    <div className="bm-tel-zoom">
      <Bouton taille="carre" variante="secondaire" aria-label="Zoomer" onClick={() => carte.current?.zoomer(2)}><Icone nom="plus" /></Bouton>
      <Bouton taille="carre" variante="secondaire" aria-label="Dézoomer" onClick={() => carte.current?.zoomer(0.5)}><Icone nom="moins" /></Bouton>
    </div>
  );
}

// ---------- Devinette ----------

type PropsDevinette = { v: Extract<VueTelephoneBaladeMystere, { etape: "devinette" }> } & Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer" | "joueur">;

function TelephoneDevinette({ v, maintenant, envoyer, joueur }: PropsDevinette) {
  const enChargement = (useCompteARebours(v.ouvertA, maintenant) ?? 1) > 0;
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

  const indice = v.indices.at(-1);
  return (
    <>
      <BandeauTour variante="tous" moi={!fini} consigne={fini ? undefined : nomBalade(v)} repondu={v.finis} attendus={v.presents} />
      <Gabarit
        variante="plein"
        // Une ligne à chaque étape, et la place du minuteur gardée : la carte ne bouge jamais sous le doigt.
        consigne={v.entrainement
          ? <p role="status" className="bm-tel-essai"><Etape zoome={zoome} posee={epingle !== null} fini={fini} enChargement={enChargement} /></p>
          : <p role="status">{fini ? "C’est noté." : epingle ? "Ton épingle compte déjà." : "Pose ton épingle sur la carte."}</p>}
        minuteur={<Minuteur discret finA={v.finMancheA} maintenant={maintenant} />}
        bas={fini
          ? <Bouton large variante="secondaire" onClick={() => basculer(false)}>Déplacer mon épingle</Bouton>
          : <Bouton large disabled={!epingle || enChargement} onClick={() => basculer(true)}>J’ai fini</Bouton>}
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
            obstacles={(_, cadre) => [sousLesBoutons(cadre)]}
            surcouche={(ou) => epingle && <Epingle key={`${epingle.lat} ${epingle.lon}`} {...ou(epingle)} couleur={`var(--j-${joueur.couleur})`} taille={48} />}
          />
          {indice && <p className="bm-tel-indice" role="status"><b>Indice{"\u00a0"}:</b> {indice}</p>}
          <BoutonsZoom carte={carte} />
        </div>
      </Gabarit>
    </>
  );
}

/** L’entraînement, un geste après l’autre. Qui pose son épingle sans zoomer a déjà compris : on passe. */
function Etape({ zoome, posee, fini, enChargement }: { zoome: boolean; posee: boolean; fini: boolean; enChargement: boolean }) {
  const [numero, geste] = fini ? [0, "Tu sais tout. L’épingle compte même si tu oublies ce bouton."] : posee ? [3, enChargement ? "Quand la balade commence, appuie sur «\u00a0J’ai fini\u00a0»." : "Appuie sur «\u00a0J’ai fini\u00a0»."] : zoome ? [2, "Touche la carte pour poser ton épingle."] : [1, "Pince la carte avec deux doigts pour zoomer."];
  return <>{numero > 0 && <b>{numero} sur 3 </b>}{geste}</>;
}

// ---------- Révélation ----------

function TelephoneRevelation({ v, joueurs }: { v: Extract<VueTelephoneBaladeMystere, { etape: "revelation" }>; joueurs: PropsMiniJeuTelephone["etat"]["joueurs"] }) {
  const carte = useRef<CommandesCarte>(null);
  const lieux = useRef([v.lieu, ...(v.mien ? [v.mien] : [])]);
  useEffect(() => {
    const id = window.setTimeout(() => carte.current?.aller(vueSur(lieux.current, 70, 9), 1_200), 400);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <>
      <BandeauTour variante="attente" moi={false} />
      <Gabarit
        variante="plein"
        consigne={<p><b>C’était {v.lieu.ville}</b>, {v.lieu.pays}</p>}
        bas={v.entrainement ? <p>Pour de faux{"\u00a0"}: rien n’est compté.</p> : <p>{pts(v.total)} en tout, rang {v.rang}</p>}
      >
        {v.mien
          ? <p>Ton épingle{"\u00a0"}: <b>{km(v.mien.distanceKm)}</b>{!v.entrainement && <>, <b>+{nombre(v.mien.points)}</b></>}</p>
          : <p>Tu n’as pas posé d’épingle.</p>}
        <div className="bm-tel-carte">
          <CarteMonde etiquette={`Carte\u00a0: ${v.lieu.ville}, ${v.lieu.pays}`} tactile depart={VUE_DEPART} texte={TEXTE_TELEPHONE} commandes={carte} surcouche={reperes(v.lieu, v.mien ? [v.mien] : [], joueurs, 44)} obstacles={(ou, cadre) => [...placesReperes(v.lieu, v.mien ? [v.mien] : [], 44)(ou), sousLesBoutons(cadre)]} />
          <BoutonsZoom carte={carte} />
        </div>
      </Gabarit>
    </>
  );
}

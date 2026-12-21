"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Evenement, EtatPublic } from "@blink/shared";
import { chargerConfig } from "../lib/config";
import { useEcranAllume } from "../lib/ecran-allume";
import { useCompteARebours } from "../lib/horloge";
import { calqueOrdreVisible } from "../lib/introduction";
import { debloquerSon, reglerSonCoupe, sonCoupeDepuis, sonDebloque } from "../lib/son";
import { arreterBoucle, demarrerBoucle, jouerSon } from "../lib/sons";
import { progressionBrute } from "../lib/pont-plateau-chargement";
import { useSalle, type VueMiniJeu, type StatutSalle } from "../lib/salle";
import { Chargement } from "./Chargement";
import { Ciel } from "./Ciel";
import { Echelle } from "./Echelle";
import { EcranJeu } from "./EcranJeu";
import { BlinksFilants, Podium, Recompenses } from "./Fin";
import { IntroductionTele, QuiJoueEnPremier } from "./Introduction";
import { Lobby } from "./Lobby";
import { HoteMiniJeu, TransitionClin } from "./MiniJeuTele";
import { useJournal } from "./mise-en-scene";
import { PlateauGodot } from "./PlateauGodot";

type Groupe = "lobby" | "introduction" | "jeu" | "clin" | "mini_jeu" | "recompenses" | "filants" | "podium";

export function groupeDe(etat: EtatPublic): Groupe {
  switch (etat.phase) {
    case "lobby":
      return "lobby";
    case "introduction":
      return "introduction";
    case "transition_mini_jeu":
      return "clin";
    case "mini_jeu":
      return "mini_jeu";
    case "recompenses":
      return "recompenses";
    case "bonus_fin":
      return "filants";
    case "podium":
      return "podium";
    default:
      return "jeu";
  }
}

/** Déblocage du son au premier appui sur la télé (exigence du navigateur) ; aucun bouton visible. */
function useDeblocageSon(surDeblocage: () => void) {
  useEffect(() => {
    const debloquer = () => {
      if (debloquerSon() || sonDebloque()) surDeblocage();
    };
    window.addEventListener("pointerdown", debloquer);
    window.addEventListener("keydown", debloquer);
    return () => {
      window.removeEventListener("pointerdown", debloquer);
      window.removeEventListener("keydown", debloquer);
    };
  }, [surDeblocage]);
}

/** Rideau « paupières » : se ferme, change d’écran dans le noir, se rouvre (600 ms en tout). */
function usePaupieres(groupe: Groupe) {
  const [affiche, setAffiche] = useState<Groupe>(groupe);
  const [rideau, setRideau] = useState<"" | "fermees" | "ouvertes">("");
  const premier = useRef(true);
  useEffect(() => {
    if (premier.current) {
      premier.current = false;
      return;
    }
    if (groupe === affiche) return;
    const t0 = setTimeout(() => {
      setRideau("fermees");
      jouerSon("transition");
    }, 0);
    const t1 = setTimeout(() => {
      setAffiche(groupe);
      setRideau("ouvertes");
    }, 320);
    const t2 = setTimeout(() => setRideau(""), 640);
    return () => {
      clearTimeout(t0);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [groupe, affiche]);
  return { affiche, rideau };
}

/** Délai au bout duquel un Godot encore muet n’empêche plus d’afficher le lobby (repli HTML). */
export const DELAI_CHARGEMENT_MAX_MS = 25_000;

/**
 * Écran de chargement : couvre le lobby (monté dessous) jusqu’au `pret` de Godot, puis la barre
 * atteint 100 % et le rideau « paupières » (600 ms) révèle le lobby complet. Godot en erreur ou muet
 * au bout de 25 s : l’écran s’efface et le lobby s’affiche avec son repli HTML.
 */
function useChargement(godotPret: boolean, godotErreur: string | null) {
  const [telechargement, setTelechargement] = useState(0);
  const [secondesPreparation, setSecondesPreparation] = useState(0);
  const [termine, setTermine] = useState(false);
  const [expire, setExpire] = useState(false);
  const [rideau, setRideau] = useState<"" | "fermees" | "ouvertes">("");

  const surChargement = useCallback((p: number) => setTelechargement((avant) => Math.max(avant, p)), []);

  // Garde-fou : rien ne reste bloqué.
  useEffect(() => {
    const t = setTimeout(() => setExpire(true), DELAI_CHARGEMENT_MAX_MS);
    return () => clearTimeout(t);
  }, []);

  // Téléchargement fini : la préparation avance doucement jusqu’au `pret`.
  const telechargeFini = telechargement >= 1;
  useEffect(() => {
    if (!telechargeFini || godotPret) return;
    const debut = Date.now();
    const i = setInterval(() => setSecondesPreparation((Date.now() - debut) / 1000), 200);
    return () => clearInterval(i);
  }, [telechargeFini, godotPret]);

  // `pret` : la barre finit de se remplir (320 ms), puis les paupières (220 + 100 + 280).
  useEffect(() => {
    if (!godotPret) return;
    const t1 = setTimeout(() => {
      setRideau("fermees");
      jouerSon("transition");
    }, 400);
    const t2 = setTimeout(() => {
      setTermine(true);
      setRideau("ouvertes");
    }, 720);
    const t3 = setTimeout(() => setRideau(""), 1040);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [godotPret]);

  const actif = !termine && !expire && !godotErreur;
  const progression = progressionBrute({ connecte: true, telechargement, pret: godotPret && !godotErreur, secondesPreparation });
  return { actif, progression, rideau, surChargement };
}

export interface PropsEcranTele {
  etat: EtatPublic;
  evenements: Evenement[];
  /** Godot a fini de jouer ces événements : retirés de la file, `tele:fini` envoyé au serveur. */
  confirmerJoues: (ids: string[]) => void;
  abonnerEvenements: (cb: (lot: Evenement[]) => void) => () => void;
  maintenant: () => number;
  urlPublique: string;
  vueMiniJeu: VueMiniJeu | null;
  statut?: StatutSalle;
}

export function EcranTele({ etat, evenements, confirmerJoues, abonnerEvenements, maintenant, urlPublique, vueMiniJeu, statut = "connecte" }: PropsEcranTele) {
  const journal = useJournal(abonnerEvenements, etat.tour);
  const secondes = useCompteARebours(etat.phaseFinA, maintenant);
  const groupe = groupeDe(etat);
  const { affiche, rideau } = usePaupieres(groupe);
  const [godotPret, setGodotPret] = useState(false);
  const [godotErreur, setGodotErreur] = useState<string | null>(null);
  const chargement = useChargement(godotPret, godotErreur);
  // Introduction : règles et « Tous prêts ? » sur le ciel (plateau masqué) ; pendant la visite, le plateau Godot seul.
  const visiteGuidee = affiche === "introduction" && etat.introduction?.etape === "visite";
  const visibilitePlateau = affiche === "jeu" || visiteGuidee || (affiche === "lobby" && godotPret && !godotErreur);
  const signalerDisponibiliteGodot = useCallback((pret: boolean, erreur: string | null) => {
    setGodotPret(pret);
    setGodotErreur(erreur);
  }, []);

  // Musique du lobby (si le manifeste la fournit) : démarre une fois le son débloqué, s’arrête au départ.
  const surDeblocage = useCallback(() => {
    if (affiche === "lobby") setTimeout(() => demarrerBoucle("musique_lobby"), 150);
  }, [affiche]);
  useEffect(() => {
    if (affiche !== "lobby") arreterBoucle("musique_lobby");
  }, [affiche]);
  useDeblocageSon(surDeblocage);
  // Muet commandé par le Capitaine : appliqué d’après l’état public ; rétabli, la musique du lobby reprend.
  const sonCoupe = sonCoupeDepuis(etat.reglages);
  useEffect(() => {
    reglerSonCoupe(sonCoupe);
    if (sonCoupe) arreterBoucle("musique_lobby");
    else if (affiche === "lobby" && sonDebloque()) demarrerBoucle("musique_lobby");
  }, [sonCoupe, affiche]);

  // Dernières secondes d’un mini-jeu : un tic par seconde.
  useEffect(() => {
    if (affiche === "mini_jeu" && secondes !== null && secondes > 0 && secondes <= 3) jouerSon("compteur_tic");
  }, [affiche, secondes]);

  const vue = vueMiniJeu && etat.miniJeu && vueMiniJeu.miniJeuId === etat.miniJeu.id ? vueMiniJeu.vue : (vueMiniJeu?.vue ?? null);

  return (
    <>
      <Ciel />
      <PlateauGodot etat={etat} evenementsEnAttente={evenements} abonnerEvenements={abonnerEvenements} confirmerJoues={confirmerJoues} visible={visibilitePlateau} onDisponibiliteChange={signalerDisponibiliteGodot} onChargement={chargement.surChargement} />
      {affiche === "lobby" && <Lobby etat={etat} urlPublique={urlPublique} godotPret={godotPret && !godotErreur} />}
      {affiche === "introduction" && <IntroductionTele etat={etat} maintenant={maintenant} />}
      {affiche === "jeu" && <EcranJeu etat={etat} secondes={secondes} />}
      {affiche === "jeu" && calqueOrdreVisible(etat) && <QuiJoueEnPremier etat={etat} secondes={secondes} maintenant={maintenant} />}
      {affiche === "clin" && <TransitionClin etat={etat} />}
      {affiche === "mini_jeu" && <HoteMiniJeu etat={etat} vue={vue} maintenant={maintenant} secondes={secondes} />}
      {affiche === "recompenses" && <Recompenses etat={etat} journal={journal} />}
      {affiche === "filants" && <BlinksFilants etat={etat} maintenant={maintenant} />}
      {affiche === "podium" && <Podium etat={etat} />}
      {chargement.actif && <Chargement progression={chargement.progression} />}
      <div className={`paupieres ${rideau || chargement.rideau}`} aria-hidden="true" />
      {statut !== "connecte" && <div className="reconnexion" role="status">Reconnexion…</div>}
    </>
  );
}

export function Tele({ code }: { code: string }) {
  const salle = useSalle({ role: "tele", code });
  // La télé ne doit pas se mettre en veille pendant la partie.
  useEcranAllume(true);
  const [urlPublique, setUrlPublique] = useState("");
  useEffect(() => {
    let ok = true;
    chargerConfig().then((c) => ok && setUrlPublique(c.urlPublique));
    return () => {
      ok = false;
    };
  }, []);

  const { etat, statut } = salle;
  const contenu = useMemo(() => {
    if (statut === "refuse") {
      return (
        <div className="tele-ecran">
          <div className="attente-tele">
            <div>
              <h1 className="t-titre">Cette partie est affichée sur une autre télé</h1>
              <p className="t-consigne t-doux" style={{ margin: "var(--e-5) 0 var(--e-7)" }}>Seule la télé qui a créé la partie peut l’afficher.</p>
              <Link className="btn-tele" href="/">Nouvelle partie</Link>
            </div>
          </div>
        </div>
      );
    }
    if (statut === "introuvable") {
      return (
        <div className="tele-ecran">
          <div className="attente-tele">
            <div>
              <h1 className="t-titre">Cette partie n’existe plus</h1>
              <p className="t-consigne t-doux" style={{ margin: "var(--e-5) 0 var(--e-7)" }}>Le code {code} ne correspond à aucune partie en cours.</p>
              <Link className="btn-tele" href="/">Nouvelle partie</Link>
            </div>
          </div>
        </div>
      );
    }
    if (!etat && statut !== "reconnexion") return <Chargement progression={progressionBrute({ connecte: false, telechargement: 0, pret: false, secondesPreparation: 0 })} />;
    if (!etat) {
      return (
        <div className="tele-ecran">
          <div className="attente-tele">
            <h1 className="t-titre">Reconnexion…</h1>
          </div>
        </div>
      );
    }
    return (
      <EcranTele
        etat={etat}
        evenements={salle.evenements}
        confirmerJoues={salle.confirmerJoues}
        abonnerEvenements={salle.abonnerEvenements}
        maintenant={salle.maintenant}
        urlPublique={urlPublique || (typeof window !== "undefined" ? window.location.origin : "")}
        vueMiniJeu={salle.vueMiniJeu}
        statut={statut}
      />
    );
  }, [etat, statut, code, salle.evenements, salle.confirmerJoues, salle.abonnerEvenements, salle.maintenant, urlPublique, salle.vueMiniJeu]);

  return (
    <Echelle>
      {!etat && <Ciel />}
      {contenu}
    </Echelle>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Evenement, EtatPrive, EtatPublic } from "@blink/shared";
import { chargerConfig } from "../lib/config";
import { useEcranAllume } from "../lib/ecran-allume";
import { useCompteARebours } from "../lib/horloge";
import { finJoueeParLePlateau } from "../lib/filants";
import { partDuPlateau } from "../lib/mini-jeu-plateau";
import { calqueOrdreVisible } from "../lib/introduction";
import { debloquerSon, reglerSonCoupe, sonCoupeDepuis, sonDebloque } from "../lib/son";
import { arreterBoucle, demarrerBoucle, jouerSon } from "../lib/sons";
import { musiqueDeLaPage } from "../lib/musique-page";
import { progressionBrute } from "../lib/pont-plateau-chargement";
import { fermeeApresLePodium, vueDuMiniJeu } from "../lib/reconnexion";
import { trouverMiniJeu } from "../mini-jeux";
import { prechargerMiniJeux } from "../mini-jeux/rendu";
import { useSalle, type VueMiniJeu, type StatutSalle } from "../lib/salle";
import { Chargement } from "./Chargement";
import { Ciel } from "./Ciel";
import { Echelle } from "./Echelle";
import { EcranJeu } from "./EcranJeu";
import { BlinksFilants, Podium, Recompenses } from "./Fin";
import { QuiJoueEnPremier } from "./Introduction";
import { Lobby } from "./Lobby";
import { HoteMiniJeu, MiniJeuParLePlateau, TransitionClin } from "./MiniJeuTele";
import { useJournal } from "./mise-en-scene";
import { PlateauGodot } from "./PlateauGodot";
import { PresentationTele } from "./PresentationTele";
import { TelephoneIncruste, useEtalOuvert, useTelephoneMontre } from "./TelephoneIncruste";
import { useVoixTele } from "./VoixTele";
import { AnnoncesSecours, PauseTele } from "../secours/Pause";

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

/** Rideau « paupières » : se ferme, change d’écran dans le noir, se rouvre (600 ms en tout). Des Blinks filants au podium, joués
 * par Godot dans le même lieu, rien ne se ferme et rien ne sonne. */
function usePaupieres(groupe: Groupe, plateauPret: boolean) {
  const [affiche, setAffiche] = useState<Groupe>(groupe);
  // Lus sans relancer l’effet : un plateau prêt au milieu du geste laissait le rideau fermé, et la télé noire jusqu’à la fin.
  const moment = useRef({ affiche, plateauPret });
  useEffect(() => {
    moment.current = { affiche, plateauPret };
  }, [affiche, plateauPret]);
  const [rideau, setRideau] = useState<"" | "fermees" | "ouvertes">("");
  const premier = useRef(true);
  useEffect(() => {
    if (premier.current) {
      premier.current = false;
      return;
    }
    const { affiche: avant, plateauPret: pret } = moment.current;
    if (groupe === avant || (finJoueeParLePlateau(avant, pret) && finJoueeParLePlateau(groupe, pret))) {
      const t = setTimeout(() => {
        setAffiche(groupe);
        // La phase a changé d’avis pendant la fermeture : on rouvre.
        setRideau((r) => (r === "fermees" ? "ouvertes" : r));
      }, 0);
      return () => clearTimeout(t);
    }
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
  }, [groupe]);
  return { affiche, rideau };
}

/** Délai au bout duquel un Godot encore muet n’empêche plus d’afficher le lobby (repli HTML). */
export const DELAI_CHARGEMENT_MAX_MS = 25_000;

/**
 * Écran de chargement : couvre le lobby (monté dessous) jusqu’au `pret` de Godot, puis la barre
 * atteint 100 % et le rideau « paupières » (600 ms) révèle le lobby complet. Godot en erreur ou muet
 * au bout de 25 s : l’écran s’efface et le lobby s’affiche avec son repli HTML.
 *
 * `couvre` : l’écran du moment a besoin du plateau. Une télé rechargée en plein mini-jeu montre le jeu tout de suite : le
 * plateau finit de charger derrière, sans rideau.
 */
function useChargement(godotPret: boolean, godotErreur: string | null, couvre: boolean) {
  const couvert = useRef(couvre);
  useEffect(() => {
    couvert.current = couvre;
  }, [couvre]);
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
    if (!couvert.current) {
      const t = setTimeout(() => setTermine(true), 0);
      return () => clearTimeout(t);
    }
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

  const actif = couvre && !termine && !expire && !godotErreur;
  const progression = progressionBrute({ connecte: true, telechargement, pret: godotPret && !godotErreur, secondesPreparation });
  /** Le plateau ne s’est jamais montré : la page s’en passe. */
  const jamaisVenu = expire && !termine && !godotPret;
  return { actif, progression, rideau, surChargement, jamaisVenu };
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
  /** Téléphone montré dans un coin : l’écran du joueur dont c’est le tour (`undefined` : rangé). */
  telephone?: EtatPrive | null;
  statut?: StatutSalle;
  /** Le plateau 3D manque pour de bon (panne qui dure, navigateur trop ancien, chargement sans fin), ou revient. */
  onPlateau?: (present: boolean) => void;
  /** Le film de présentation est fini, ou ne peut pas être joué. */
  onPresentation?: (id: string, etat: "finie" | "absente") => void;
}

export function EcranTele({ etat, evenements, confirmerJoues, abonnerEvenements, maintenant, urlPublique, vueMiniJeu, telephone, statut = "connecte", onPlateau, onPresentation }: PropsEcranTele) {
  const journal = useJournal(abonnerEvenements, etat.tour);
  const secondes = useCompteARebours(etat.phaseFinA, maintenant);
  const groupe = groupeDe(etat);
  const [godotPret, setGodotPret] = useState(false);
  const [godotErreur, setGodotErreur] = useState<string | null>(null);
  const plateauPret = godotPret && !godotErreur;
  const { affiche, rideau } = usePaupieres(groupe, plateauPret);
  // Le plateau d’abord : les mini-jeux se chargent une fois qu’il est prêt.
  useEffect(() => {
    if (plateauPret) void prechargerMiniJeux();
  }, [plateauPret]);
  const jeuAffiche = etat.miniJeu ? trouverMiniJeu(etat.miniJeu.id) : null;
  // Un mini-jeu joué par le plateau a aussi son dessin dans la page : elle le montre en attendant.
  const veutPlateau = affiche === "lobby" || affiche === "jeu" || affiche === "filants" || affiche === "podium";
  const chargement = useChargement(godotPret, godotErreur, veutPlateau);
  // Pas pendant une coupure de quelques secondes : le serveur attend encore, et le plateau rejoue à son retour ce qu’il a manqué.
  const sansPlateau = godotErreur !== null || chargement.jamaisVenu;
  useEffect(() => onPlateau?.(!sansPlateau), [sansPlateau, onPlateau]);
  const etalOuvert = useEtalOuvert(etat.etape, evenements, plateauPret);
  // Podium, puis Blinks filants : Godot les joue en 3D ; sans lui, la page affiche les siens.
  const finEn3D = finJoueeParLePlateau(affiche, plateauPret);
  // Un mini-jeu joué par le plateau : visible dès l’intro, sous l’écran de la page, puis seul une fois sa scène dessinée.
  const [scenePrete, setScenePrete] = useState<string | null>(null);
  const vue = vueDuMiniJeu(vueMiniJeu, etat.miniJeu?.id);
  const scene = partDuPlateau({
    ecran: affiche,
    id: etat.miniJeu?.id ?? null,
    sousPhase: etat.miniJeu?.sousPhase ?? etat.sousPhase,
    rendu: jeuAffiche?.rendu?.tele,
    plateauPret,
    scenePrete,
  });
  // Le film attend que les paupières aient changé d’écran. Le plateau ne dessine plus sous lui, sauf pour préparer un mini-jeu.
  const film = affiche === groupe ? (etat.presentation ?? null) : null;
  const surJoue = useVoixTele({ etat, ecran: affiche, evenements, abonnerEvenements, plateauPret, sansPlateau, finEn3D, vue });
  const visibilitePlateau = (affiche === "jeu" && !film) || (affiche === "lobby" && plateauPret) || finEn3D || scene.visible;
  const signalerDisponibiliteGodot = useCallback((pret: boolean, erreur: string | null) => {
    setGodotPret(pret);
    setGodotErreur(erreur);
  }, []);

  // Musique de la page (lobby, présentation, mini-jeu, résultats, récompenses), si le manifeste la fournit. Muet commandé par le
  // Capitaine : appliqué d’après l’état public ; rétabli, la musique du moment reprend.
  const sonCoupe = sonCoupeDepuis(etat.reglages);
  const musique = musiqueDeLaPage({
    ecran: affiche,
    musiqueMiniJeu: typeof jeuAffiche?.musique === "function" ? jeuAffiche.musique(vue) : jeuAffiche?.musique,
    parLePlateau: jeuAffiche?.rendu?.tele === "godot",
    sousPhase: etat.miniJeu?.sousPhase ?? etat.sousPhase,
    pause: Boolean(etat.pause),
  });
  useEffect(() => reglerSonCoupe(sonCoupe), [sonCoupe]);
  useEffect(() => {
    if (sonCoupe || musique === null) return;
    demarrerBoucle(musique);
    return () => arreterBoucle(musique);
  }, [sonCoupe, musique]);
  // Le navigateur n’autorise le son qu’après un premier appui : la musique part à ce moment-là.
  const surDeblocage = useCallback(() => {
    if (musique !== null) demarrerBoucle(musique);
  }, [musique]);
  useDeblocageSon(surDeblocage);

  // Dernières secondes d’un mini-jeu : un tic par seconde.
  useEffect(() => {
    if (affiche === "mini_jeu" && secondes !== null && secondes > 0 && secondes <= 3) jouerSon("compteur_tic");
  }, [affiche, secondes]);

  const finie = fermeeApresLePodium(statut, etat.phase);

  return (
    <>
      <Ciel />
      <PlateauGodot etat={etat} evenementsEnAttente={evenements} abonnerEvenements={abonnerEvenements} confirmerJoues={confirmerJoues} visible={visibilitePlateau} sansAnnonce={affiche === "podium" || affiche === "filants"} onDisponibiliteChange={signalerDisponibiliteGodot} onChargement={chargement.surChargement} telephone={telephone !== undefined} miniJeu={scene.id !== null && vue !== null ? { id: scene.id, vue, pause: Boolean(etat.pause) } : null} maintenant={maintenant} onSceneMiniJeu={setScenePrete} onJoue={surJoue} />
      {affiche === "lobby" && <Lobby etat={etat} urlPublique={urlPublique} godotPret={plateauPret} />}
      {affiche === "jeu" && <EcranJeu etat={etat} secondes={secondes} plateauPret={plateauPret} />}
      {affiche === "jeu" && calqueOrdreVisible(etat) && <QuiJoueEnPremier etat={etat} />}
      {telephone !== undefined && <TelephoneIncruste etat={etat} prive={telephone} maintenant={maintenant} visible={affiche === "jeu" && !calqueOrdreVisible(etat) && !etalOuvert} />}
      {affiche === "clin" && <TransitionClin etat={etat} />}
      {/* En pause, l’écran du mini-jeu est démonté : musique et vidéo se taisent. Il revient à l’heure du jeu, comme après
          un rechargement de la télé. */}
      {affiche === "mini_jeu" && !etat.pause && !film && (scene.seul ? <MiniJeuParLePlateau etat={etat} vue={vue} /> : <HoteMiniJeu etat={etat} vue={vue} maintenant={maintenant} />)}
      {affiche === "recompenses" && <Recompenses etat={etat} journal={journal} />}
      {affiche === "filants" && <BlinksFilants etat={etat} journal={journal} maintenant={maintenant} parLePlateau={finEn3D} />}
      {affiche === "podium" && <Podium etat={etat} urlPublique={urlPublique} plateauPret={finEn3D} />}
      {film && <PresentationTele key={film.cle} presentation={film} etat={etat} vue={vue} maintenant={maintenant} surFin={onPresentation} />}
      <PauseTele etat={etat} />
      <AnnoncesSecours etat={etat} />
      {chargement.actif && <Chargement progression={chargement.progression} />}
      <div className={`paupieres ${rideau || chargement.rideau}`} aria-hidden="true" />
      {finie
        ? <Link className={`btn-tele podium__nouvelle ${etat.souvenirs?.nombre ? "podium__nouvelle--gauche" : ""}`} href="/">Nouvelle partie</Link>
        : statut !== "connecte" && <div className="reconnexion" role="status">Reconnexion…</div>}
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

  const { etat, statut, envoyer } = salle;
  const telephoneMontre = useTelephoneMontre();
  const telephoneDemande = useRef(false);
  useEffect(() => {
    if (statut !== "connecte") return;
    // Redemandé à chaque connexion ; une télé qui ne l’a jamais montré ne dit rien.
    if (telephoneMontre || telephoneDemande.current) envoyer("tele:telephone", { affiche: telephoneMontre });
    telephoneDemande.current = telephoneMontre;
  }, [statut, telephoneMontre, envoyer]);
  // Sans plateau 3D, personne ne dit « fini » au serveur : il le sait, et n’attend pas une réponse à chaque étape. Redit à chaque
  // connexion.
  const [plateau, setPlateau] = useState(true);
  const plateauAnnonce = useRef(true);
  useEffect(() => {
    if (statut !== "connecte") return;
    if (!plateau || !plateauAnnonce.current) envoyer("tele:plateau", { present: plateau });
    plateauAnnonce.current = plateau;
  }, [statut, plateau, envoyer]);
  const surPresentation = useCallback((id: string, fin: "finie" | "absente") => envoyer("tele:presentation", { id, etat: fin }), [envoyer]);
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
    if (statut === "introuvable" && !fermeeApresLePodium(statut, etat?.phase)) {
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
        telephone={telephoneMontre ? salle.telephone : undefined}
        statut={statut}
        onPlateau={setPlateau}
        onPresentation={surPresentation}
      />
    );
  }, [etat, statut, code, salle.evenements, salle.confirmerJoues, salle.abonnerEvenements, salle.maintenant, urlPublique, salle.vueMiniJeu, salle.telephone, telephoneMontre, surPresentation]);

  return (
    <Echelle>
      {!etat && <Ciel />}
      {contenu}
    </Echelle>
  );
}

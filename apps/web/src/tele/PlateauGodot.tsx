"use client";

// Plateau de la Télé : l’iframe Godot (/plateau/index.html), chargée une seule fois dès le lobby.
// Hors des phases de plateau elle est masquée (visibility), jamais démontée ni rechargée : Godot
// garde ses pions, ses cartes et son Blink, et reçoit l’état courant au retour. Masquée, elle ne dessine plus rien
// (message `visible`) : la carte graphique est toute au mini-jeu.
//
// Un appareil incapable d’afficher la 3D est reconnu avant tout téléchargement. Sans plateau, la page joue seule (EcranJeu.tsx),
// et la télé dit pourquoi (`onNote`).

import { useEffect, useRef, useState } from "react";
import type { EtatPublic, Evenement } from "@blink/shared";
import { controlerAppareil, lireCodePanne, niveauChoisi, niveauSuivant, NOM_NIVEAU, retenirNiveau, TEXTE_REPRISE, texteDePanne, type CodePanne, type NiveauImage, type TextePanne } from "../lib/appareil-plateau";
import { creerPontPlateau, VERSION_PONT, type MiniJeuPlateau, type PontPlateau } from "../lib/pont-plateau";
import { creerRelaisPlateau, type RelaisPlateau } from "../lib/relais-plateau";
import { Annonce } from "../composants";
import { abonnerFond } from "../lib/sons";
import { trouverMiniJeu } from "../mini-jeux";

export interface PropsPlateauGodot {
  etat: EtatPublic;
  /** Événements déjà reçus et pas encore joués au montage (reçus pendant la redirection). */
  evenementsEnAttente: Evenement[];
  abonnerEvenements: (cb: (lot: Evenement[]) => void) => () => void;
  /** Godot a fini de jouer ces événements : retire de la file et prévient le serveur (`tele:fini`). */
  confirmerJoues: (ids: string[]) => void;
  visible: boolean;
  /** Pourquoi le plateau n’est pas là, tant qu’il faut le dire. Conseil vide : il revient dans l’instant. */
  onNote: (note: TextePanne | null) => void;
  onDisponibiliteChange: (pret: boolean, erreur: string | null) => void;
  /** Progression du téléchargement de l’export Godot (0 à 1), envoyée par son shell HTML. */
  onChargement?: (progression: number) => void;
  /** Un téléphone occupe le coin en bas à droite : Godot n’y pose ni dé, ni compteur, ni panneau. */
  telephone?: boolean;
  /** Mini-jeu dont la scène se joue ici (rendu `godot`) ; `null` : aucun. */
  miniJeu?: Omit<MiniJeuPlateau, "maintenant"> | null;
  /** Heure du jeu, envoyée avec le mini-jeu. */
  maintenant?: () => number;
  /** Mini-jeu dont Godot a dessiné la scène ; `null` : aucun. */
  onSceneMiniJeu?: (id: string | null) => void;
  /** Godot commence à montrer ces événements. */
  onJoue?: (ids: string[]) => void;
}

declare global {
  interface Window {
    /** Compteurs de diagnostic du plateau (essais de bout en bout). */
    __plateauTele?: { pret: boolean; lots: number; evenements: number; finis: string[]; erreurs: string[]; etat?: EtatPublic; envoyesA: Record<string, number> };
  }
}

/** Fondu de `.plateau-godot` (400 ms) : on ne coupe le dessin qu’une fois le plateau disparu. */
const FONDU_MS = 450;
/** Une panne se dit une fois, puis la note s’en va : la page se passe très bien du plateau. */
const ANNONCE_PANNE_MS = 12_000;
const ANNONCE_NIVEAU_MS = 2500;

const configPour = (niveau: NiveauImage, telephone: boolean) => ({ niveau, telephone });

export function PlateauGodot({ etat, evenementsEnAttente, abonnerEvenements, confirmerJoues, visible, onNote, onDisponibiliteChange, onChargement, telephone = false, miniJeu = null, maintenant = Date.now, onSceneMiniJeu, onJoue }: PropsPlateauGodot) {
  const refIframe = useRef<HTMLIFrameElement>(null);
  const refRelais = useRef<RelaisPlateau | null>(null);
  const refEtat = useRef(etat);
  const refAttente = useRef(evenementsEnAttente);
  const refConfirmer = useRef(confirmerJoues);
  const refChargement = useRef(onChargement);
  const refSceneMiniJeu = useRef(onSceneMiniJeu);
  const refJoue = useRef(onJoue);
  const refMiniJeu = useRef<MiniJeuPlateau | null>(null);
  const refPont = useRef<PontPlateau | null>(null);
  const refVisible = useRef(visible);
  const [pret, setPret] = useState(false);
  const [panne, setPanne] = useState<CodePanne | null>(controlerAppareil);
  const [annonce, setAnnonce] = useState(true);
  /** La carte graphique a lâché : la page prend le relais jusqu’au prochain `pret`. `longue` : elle tarde à revenir, le serveur ne l’attend plus. */
  const [reprise, setReprise] = useState<"courte" | "longue" | null>(null);
  const [niveauInitial] = useState<NiveauImage>(niveauChoisi);
  const refNiveau = useRef(niveauInitial);
  const refTelephone = useRef(telephone);
  const [niveauAnnonce, setNiveauAnnonce] = useState<NiveauImage | null>(null);

  useEffect(() => {
    refConfirmer.current = confirmerJoues;
  }, [confirmerJoues]);

  useEffect(() => {
    refChargement.current = onChargement;
  }, [onChargement]);

  useEffect(() => {
    refSceneMiniJeu.current = onSceneMiniJeu;
  }, [onSceneMiniJeu]);

  useEffect(() => {
    refJoue.current = onJoue;
  }, [onJoue]);

  useEffect(() => {
    onDisponibiliteChange(pret, panne ? texteDePanne(panne).titre : reprise === "longue" ? TEXTE_REPRISE.titre : null);
  }, [pret, panne, reprise, onDisponibiliteChange]);

  useEffect(() => {
    onNote(panne ? (annonce ? texteDePanne(panne) : null) : reprise === "courte" ? { ...TEXTE_REPRISE, conseil: "" } : reprise && TEXTE_REPRISE);
  }, [panne, annonce, reprise, onNote]);

  useEffect(() => {
    if (!panne) return;
    const t = setTimeout(() => setAnnonce(false), ANNONCE_PANNE_MS);
    return () => clearTimeout(t);
  }, [panne]);

  useEffect(() => {
    const iframe = refIframe.current;
    if (!iframe) return;
    const diag = { pret: false, lots: 0, evenements: 0, finis: [] as string[], erreurs: [] as string[], envoyesA: {} as Record<string, number> };
    window.__plateauTele = diag;
    const pont = creerPontPlateau(iframe);
    refPont.current = pont;
    const relais = creerRelaisPlateau({
      pont,
      config: configPour(refNiveau.current, refTelephone.current),
      confirmer: (ids) => {
        diag.finis.push(...ids);
        refConfirmer.current(ids);
      },
    });
    refRelais.current = relais;
    const arretPret = pont.surPret(() => {
      diag.pret = true;
      setPret(true);
      setReprise(null);
      signalerVisible(iframe, refVisible.current); // un plateau relancé se croit visible
    });
    const arretChargement = pont.surChargement((p) => refChargement.current?.(p));
    const arretErreur = pont.surErreur((m) => diag.erreurs.push(m));
    const arretMiniJeu = pont.surMiniJeuPret((id) => refSceneMiniJeu.current?.(id));
    const arretJoue = pont.surJoue((ids) => refJoue.current?.(ids));
    const arretFond = abonnerFond((baisse) => pont.envoyerVoix(baisse));
    // Le shell HTML de l’export signale une panne avec un `code` (le plateau est perdu), ou sa relance après une perte de la
    // carte graphique. Une `erreur` sans code vient du jeu : un événement mal animé, le plateau continue.
    const surShell = (e: MessageEvent) => {
      if (e.source !== iframe.contentWindow || e.origin !== window.location.origin) return;
      const m = e.data as { type?: unknown; version?: unknown; donnees?: { code?: unknown; longue?: unknown } | null } | null;
      if (m?.version !== VERSION_PONT) return;
      if (m.type === "erreur" && m.donnees?.code !== undefined) setPanne(lireCodePanne(m.donnees.code));
      else if (m.type === "reprise") {
        diag.pret = false;
        setPret(false);
        setReprise(m.donnees?.longue === true ? "longue" : "courte");
        refSceneMiniJeu.current?.(null); // la vue de secours prend le relais jusqu’au retour de la scène
      }
    };
    window.addEventListener("message", surShell);
    // L’état d’abord, puis les événements déjà reçus, puis ceux qui arrivent.
    relais.majEtat(refEtat.current);
    pont.envoyerMiniJeu(refMiniJeu.current);
    const compter = (lot: Evenement[]) => {
      diag.lots += 1;
      diag.evenements += lot.length;
      for (const e of lot) diag.envoyesA[e.id] = Date.now();
      relais.recevoir(lot);
    };
    if (refAttente.current.length > 0) compter(refAttente.current);
    const arretLots = abonnerEvenements(compter);
    return () => {
      arretLots();
      arretPret();
      arretChargement();
      arretErreur();
      arretMiniJeu();
      arretJoue();
      arretFond();
      window.removeEventListener("message", surShell);
      relais.detruire();
      pont.detruire();
      refRelais.current = null;
      refPont.current = null;
    };
  }, [abonnerEvenements]);

  useEffect(() => {
    refEtat.current = etat;
    if (window.__plateauTele) window.__plateauTele.etat = etat;
    refRelais.current?.majEtat(etat);
  }, [etat]);

  // Le mini-jeu, à chaque vue, au début et à la fin d’une pause. Après un rechargement de l’iframe, le pont le renvoie.
  const { id: idMiniJeu = null, vue: vueMiniJeu = null, pause = false } = miniJeu ?? {};
  useEffect(() => {
    refMiniJeu.current = idMiniJeu === null ? null : { id: idMiniJeu, vue: vueMiniJeu, pause, maintenant };
    refPont.current?.envoyerMiniJeu(refMiniJeu.current);
  }, [idMiniJeu, vueMiniJeu, pause, maintenant]);

  useEffect(() => {
    refVisible.current = visible;
    refRelais.current?.majVisible(visible);
    const t = setTimeout(() => signalerVisible(refIframe.current, visible), visible ? 0 : FONDU_MS);
    return () => clearTimeout(t);
  }, [visible]);

  useEffect(() => {
    if (refTelephone.current === telephone) return;
    refTelephone.current = telephone;
    refPont.current?.envoyerConfig(configPour(refNiveau.current, telephone));
  }, [telephone]);

  // Touche Q : qualité d’image automatique, haute, moyenne, basse. Le choix est retenu sur cet appareil.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const surTouche = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "q" || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const n = niveauSuivant(refNiveau.current);
      refNiveau.current = n;
      retenirNiveau(n);
      refPont.current?.envoyerConfig(configPour(n, refTelephone.current));
      setNiveauAnnonce(n);
      clearTimeout(t);
      t = setTimeout(() => setNiveauAnnonce(null), ANNONCE_NIVEAU_MS);
    };
    window.addEventListener("keydown", surTouche);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", surTouche);
    };
  }, []);

  return (
    <>
      <div className={`plateau-godot ${visible ? "plateau-godot--visible" : ""}`} data-sol={idMiniJeu ? trouverMiniJeu(idMiniJeu)?.sol : undefined} style={{ pointerEvents: "none" }} aria-hidden={!visible}>
        {panne === null && (
          <iframe
            ref={refIframe}
            src={`/plateau/index.html?qualite=${niveauInitial}`}
            title="Plateau de Blink Party"
            tabIndex={-1}
            allow="autoplay"
            className="plateau-godot__cadre"
          />
        )}
      </div>
      {niveauAnnonce && <div className="niveau-image"><Annonce titre={`Image\u00a0: ${NOM_NIVEAU[niveauAnnonce]}`} /></div>}
    </>
  );
}

function signalerVisible(iframe: HTMLIFrameElement | null, visible: boolean): void {
  iframe?.contentWindow?.postMessage({ type: "visible", version: VERSION_PONT, donnees: { visible } }, window.location.origin);
}

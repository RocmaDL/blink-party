import type { EtatPublic, Evenement, IdCase, IdJoueur } from "@blink/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { DUREES_MS } from "../constantes-3d.js";
import type {
  AnimationBlinkVole,
  AnimationDeplacementPion,
  EtatAnimationsPlateau,
  PopupPiecesPion,
} from "../types.js";

type EtapeAnimation =
  | { type: "deplacement"; evenements: Extract<Evenement, { type: "deplacement" }>[] }
  | { type: "pieces"; evenements: Extract<Evenement, { type: "pieces" }>[] }
  | { type: "blink_achete"; evenement: Extract<Evenement, { type: "blink_achete" }> }
  | { type: "blink_deplace"; evenement: Extract<Evenement, { type: "blink_deplace" }> }
  | { type: "blink_vole"; evenement: Extract<Evenement, { type: "blink_vole" }> };

interface LotEnCours {
  ids: string[];
  etapes: EtapeAnimation[];
  indexEtape: number;
  debutEtapeMs: number | null;
  dureeEtapeMs: number;
}

/** Construit les étapes séquentielles en regroupant déplacements simultanés et gains de pièces. */
function construireEtapes(evenements: readonly Evenement[]): EtapeAnimation[] {
  const etapes: EtapeAnimation[] = [];

  for (const evt of evenements) {
    if (!evt || typeof evt !== "object" || typeof evt.type !== "string") {
      continue;
    }

    switch (evt.type) {
      case "deplacement": {
        const derniere = etapes[etapes.length - 1];
        if (derniere && derniere.type === "deplacement") {
          derniere.evenements.push(evt);
        } else {
          etapes.push({ type: "deplacement", evenements: [evt] });
        }
        break;
      }
      case "pieces": {
        const derniere = etapes[etapes.length - 1];
        if (derniere && derniere.type === "pieces") {
          derniere.evenements.push(evt);
        } else {
          etapes.push({ type: "pieces", evenements: [evt] });
        }
        break;
      }
      case "blink_achete": {
        etapes.push({ type: "blink_achete", evenement: evt });
        break;
      }
      case "blink_deplace": {
        etapes.push({ type: "blink_deplace", evenement: evt });
        break;
      }
      case "blink_vole": {
        etapes.push({ type: "blink_vole", evenement: evt });
        break;
      }
      default: {
        // Types inconnus ou sans animation sur le plateau : ignorés sans erreur.
        break;
      }
    }
  }

  return etapes;
}

function creerEtatVide(): EtatAnimationsPlateau {
  return {
    horlogeMs: 0,
    deplacements: {},
    positionsOverride: {},
    caseBlinkOverride: null,
    popupsPieces: {},
    blinkPrincipal: null,
    blinksVoles: [],
    pulsesCases: {},
  };
}

/** Applique directement l’état final d’une suite d’étapes sans animation intermédiaire. */
function appliquerEtatFinalEtapes(
  anim: EtatAnimationsPlateau,
  etapes: readonly EtapeAnimation[]
): void {
  for (const etape of etapes) {
    switch (etape.type) {
      case "deplacement": {
        for (const evt of etape.evenements) {
          const derniereCase = evt.chemin[evt.chemin.length - 1];
          if (derniereCase) {
            anim.positionsOverride[evt.joueurId] = derniereCase;
          }
        }
        break;
      }
      case "blink_deplace": {
        anim.caseBlinkOverride = etape.evenement.vers;
        break;
      }
      case "pieces":
      case "blink_achete":
      case "blink_vole": {
        break;
      }
    }
  }
  anim.deplacements = {};
  anim.popupsPieces = {};
  anim.blinkPrincipal = null;
  anim.blinksVoles = [];
  anim.pulsesCases = {};
}

export interface ResultatFileEvenements {
  etatAnimRef: React.MutableRefObject<EtatAnimationsPlateau>;
  popupsActifs: PopupPiecesPion[];
  blinksVolesActifs: AnimationBlinkVole[];
  caseBlinkOverride: IdCase | null;
  /** Positions forcées (overrides terminés ou cibles en cours de déplacement) pour calculer la rosace. */
  positionsEffectives: Record<IdJoueur, IdCase>;
  avancerAnimations: (deltaSecondes: number) => void;
}

/**
 * Orchestre la file d’événements à animer sur le plateau 3D sans provoquer de re-rendu à chaque frame.
 * Garantit une notification unique de `onEvenementsJoues` et l’application immédiate de l’état final sous `prefers-reduced-motion`.
 */
export function useFileEvenements(
  etat: EtatPublic,
  evenements: readonly Evenement[] | undefined,
  onEvenementsJoues: ((ids: string[]) => void) | undefined,
  reducedMotion: boolean
): ResultatFileEvenements {
  const etatAnimRef = useRef<EtatAnimationsPlateau>(creerEtatVide());
  const lotRef = useRef<LotEnCours | null>(null);
  const idsTraitesRef = useRef<Set<string>>(new Set());

  const etatRef = useRef(etat);
  etatRef.current = etat;
  const callbackRef = useRef(onEvenementsJoues);
  callbackRef.current = onEvenementsJoues;
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  const [popupsActifs, setPopupsActifs] = useState<PopupPiecesPion[]>([]);
  const [blinksVolesActifs, setBlinksVolesActifs] = useState<AnimationBlinkVole[]>([]);
  const [caseBlinkOverride, setCaseBlinkOverride] = useState<IdCase | null>(null);
  const [positionsEffectives, setPositionsEffectives] = useState<Record<IdJoueur, IdCase>>({});

  // Réinitialise les overrides dès que les événements courants sont retirés de la prop
  useEffect(() => {
    if (!evenements || evenements.length === 0) {
      if (lotRef.current === null) {
        etatAnimRef.current.positionsOverride = {};
        etatAnimRef.current.caseBlinkOverride = null;
        idsTraitesRef.current.clear();
        setCaseBlinkOverride(null);
        setPositionsEffectives({});
      }
      return;
    }
    const idsPresents = new Set(evenements.map((e) => e.id));
    const idsDansLot = lotRef.current ? new Set(lotRef.current.ids) : null;
    for (const id of Array.from(idsTraitesRef.current)) {
      if (!idsPresents.has(id) && (!idsDansLot || !idsDansLot.has(id))) {
        idsTraitesRef.current.delete(id);
      }
    }
  }, [evenements]);

  // Enregistre les nouveaux événements ou termine immédiatement sous prefers-reduced-motion
  useEffect(() => {
    const anim = etatAnimRef.current;

    if (reducedMotion) {
      const idsANotifier: string[] = [];

      // Finaliser immédiatement tout lot qui était en cours lors du passage en mode réduit
      if (lotRef.current !== null) {
        const lotActif = lotRef.current;
        lotRef.current = null;
        appliquerEtatFinalEtapes(anim, lotActif.etapes.slice(lotActif.indexEtape));
        idsANotifier.push(...lotActif.ids);
      }

      if (evenements && evenements.length > 0) {
        const nouveaux = evenements.filter((e) => !idsTraitesRef.current.has(e.id));
        if (nouveaux.length > 0) {
          const etapes = construireEtapes(nouveaux);
          appliquerEtatFinalEtapes(anim, etapes);
          for (const evt of nouveaux) {
            idsTraitesRef.current.add(evt.id);
            idsANotifier.push(evt.id);
          }
        }
      }

      if (idsANotifier.length > 0) {
        setPopupsActifs([]);
        setBlinksVolesActifs([]);
        setCaseBlinkOverride(anim.caseBlinkOverride);
        setPositionsEffectives({ ...anim.positionsOverride });
        callbackRef.current?.(idsANotifier);
      }
      return;
    }

    if (!evenements || evenements.length === 0) {
      return;
    }

    const nouveaux = evenements.filter((e) => !idsTraitesRef.current.has(e.id));
    if (nouveaux.length === 0) {
      return;
    }

    const idsLot = nouveaux.map((e) => e.id);
    for (const id of idsLot) {
      idsTraitesRef.current.add(id);
    }

    const etapes = construireEtapes(nouveaux);
    if (etapes.length === 0) {
      // Événements sans étape animée : si un lot tourne déjà, les rattacher pour notifier dans l’ordre ;
      // sinon notifier de façon synchrone sans timer annulable.
      if (lotRef.current) {
        lotRef.current.ids.push(...idsLot);
      } else {
        callbackRef.current?.(idsLot);
      }
      return;
    }

    if (lotRef.current) {
      lotRef.current.ids.push(...idsLot);
      lotRef.current.etapes.push(...etapes);
    } else {
      lotRef.current = {
        ids: idsLot,
        etapes,
        indexEtape: 0,
        debutEtapeMs: null,
        dureeEtapeMs: 0,
      };
    }
  }, [evenements, reducedMotion]);

  const demarrerEtape = useCallback((lot: LotEnCours, etape: EtapeAnimation, maintenantMs: number) => {
    const anim = etatAnimRef.current;
    lot.debutEtapeMs = maintenantMs;

    switch (etape.type) {
      case "deplacement": {
        const deplacements: Record<IdJoueur, AnimationDeplacementPion> = {};
        const joueurs = etatRef.current.joueurs;

        // 1. Positions de départ effectives et rosace avant le déplacement
        const posDepart = new Map<IdJoueur, IdCase>();
        const groupesDepart = new Map<IdCase, IdJoueur[]>();
        for (const j of joueurs) {
          const idCase = anim.positionsOverride[j.id] ?? j.position;
          if (!idCase) continue;
          posDepart.set(j.id, idCase);
          const liste = groupesDepart.get(idCase) ?? [];
          liste.push(j.id);
          groupesDepart.set(idCase, liste);
        }

        // 2. Positions de destination pour ce lot simultané
        const cheminsParJoueur = new Map<IdJoueur, IdCase[]>();
        const posArrivee = new Map<IdJoueur, IdCase>(posDepart);
        let maxPas = 0;

        for (const evt of etape.evenements) {
          const posActuelle = posDepart.get(evt.joueurId) ?? null;
          let cheminEffectif: IdCase[] = [...evt.chemin];
          if (cheminEffectif.length === 1 && posActuelle && posActuelle !== cheminEffectif[0]) {
            cheminEffectif = [posActuelle, cheminEffectif[0]!];
          }
          if (cheminEffectif.length > 0) {
            cheminsParJoueur.set(evt.joueurId, cheminEffectif);
            posArrivee.set(evt.joueurId, cheminEffectif[cheminEffectif.length - 1]!);
            const nbPas = Math.max(0, cheminEffectif.length - 1);
            if (nbPas > maxPas) maxPas = nbPas;
          }
        }

        // 3. Rosace de destination : occupants déjà présents d’abord, puis arrivants dans l’ordre
        const groupesDestination = new Map<IdCase, IdJoueur[]>();
        for (const j of joueurs) {
          if (cheminsParJoueur.has(j.id)) continue;
          const idCase = posArrivee.get(j.id);
          if (!idCase) continue;
          const liste = groupesDestination.get(idCase) ?? [];
          liste.push(j.id);
          groupesDestination.set(idCase, liste);
        }
        for (const evt of etape.evenements) {
          if (!cheminsParJoueur.has(evt.joueurId)) continue;
          const idCase = posArrivee.get(evt.joueurId);
          if (!idCase) continue;
          const liste = groupesDestination.get(idCase) ?? [];
          if (!liste.includes(evt.joueurId)) {
            liste.push(evt.joueurId);
            groupesDestination.set(idCase, liste);
          }
        }

        for (const [joueurId, cheminEffectif] of cheminsParJoueur.entries()) {
          const idDep = cheminEffectif[0]!;
          const idArr = cheminEffectif[cheminEffectif.length - 1]!;
          const gDep = groupesDepart.get(idDep) ?? [joueurId];
          const gArr = groupesDestination.get(idArr) ?? [joueurId];
          deplacements[joueurId] = {
            joueurId,
            chemin: cheminEffectif,
            debutMs: maintenantMs,
            dureePasMs: DUREES_MS.pasPion,
            indexDepart: Math.max(0, gDep.indexOf(joueurId)),
            totalDepart: gDep.length,
            indexArrivee: Math.max(0, gArr.indexOf(joueurId)),
            totalArrivee: gArr.length,
          };
        }

        anim.deplacements = deplacements;
        lot.dureeEtapeMs = Math.max(DUREES_MS.pasPion, maxPas * DUREES_MS.pasPion);

        // Permet aux pions stationnaires de glisser vers leur nouvelle rosace avant l’atterrissage
        const ciblesObj: Record<IdJoueur, IdCase> = { ...anim.positionsOverride };
        for (const [jId, cId] of posArrivee.entries()) {
          ciblesObj[jId] = cId;
        }
        setPositionsEffectives(ciblesObj);
        break;
      }

      case "pieces": {
        const popups: Record<IdJoueur, PopupPiecesPion> = {};
        const liste: PopupPiecesPion[] = [];
        for (const evt of etape.evenements) {
          const p: PopupPiecesPion = {
            id: evt.id,
            joueurId: evt.joueurId,
            delta: evt.delta,
            debutMs: maintenantMs,
            dureeMs: DUREES_MS.pieces,
          };
          popups[evt.joueurId] = p;
          liste.push(p);
        }
        anim.popupsPieces = popups;
        setPopupsActifs(liste);
        lot.dureeEtapeMs = DUREES_MS.pieces;
        break;
      }

      case "blink_achete": {
        const caseBlink = anim.caseBlinkOverride ?? etatRef.current.plateau.caseBlink;
        anim.blinkPrincipal = {
          mode: "achete",
          deCase: caseBlink,
          versJoueurId: etape.evenement.joueurId,
          debutMs: maintenantMs,
          dureeMs: DUREES_MS.blinkAcheteTotal,
        };
        lot.dureeEtapeMs = DUREES_MS.blinkAcheteTotal;
        break;
      }

      case "blink_deplace": {
        anim.blinkPrincipal = {
          mode: "deplace",
          deCase: etape.evenement.de,
          versCase: etape.evenement.vers,
          debutMs: maintenantMs,
          dureeMs: DUREES_MS.blinkDeplaceTotal,
        };
        lot.dureeEtapeMs = DUREES_MS.blinkDeplaceTotal;
        break;
      }

      case "blink_vole": {
        const vol: AnimationBlinkVole = {
          id: etape.evenement.id,
          voleurId: etape.evenement.voleurId,
          victimeId: etape.evenement.victimeId,
          debutMs: maintenantMs,
          dureeMs: DUREES_MS.blinkVoleTotal,
        };
        anim.blinksVoles = [vol];
        setBlinksVolesActifs([vol]);
        lot.dureeEtapeMs = DUREES_MS.blinkVoleTotal;
        break;
      }
    }
  }, []);

  const terminerEtape = useCallback((etape: EtapeAnimation) => {
    const anim = etatAnimRef.current;

    switch (etape.type) {
      case "deplacement": {
        for (const evt of etape.evenements) {
          const d = anim.deplacements[evt.joueurId];
          const derniereCase = d?.chemin[d.chemin.length - 1] ?? evt.chemin[evt.chemin.length - 1];
          if (derniereCase) {
            anim.positionsOverride[evt.joueurId] = derniereCase;
            anim.pulsesCases[derniereCase] = anim.horlogeMs;
          }
        }
        anim.deplacements = {};
        setPositionsEffectives({ ...anim.positionsOverride });
        break;
      }
      case "pieces": {
        anim.popupsPieces = {};
        setPopupsActifs([]);
        break;
      }
      case "blink_achete": {
        anim.blinkPrincipal = null;
        break;
      }
      case "blink_deplace": {
        anim.caseBlinkOverride = etape.evenement.vers;
        anim.blinkPrincipal = null;
        setCaseBlinkOverride(etape.evenement.vers);
        break;
      }
      case "blink_vole": {
        anim.blinksVoles = [];
        setBlinksVolesActifs([]);
        break;
      }
    }
  }, []);

  const avancerAnimations = useCallback(
    (deltaSecondes: number) => {
      if (reducedMotionRef.current) return;

      const deltaMs = Math.min(deltaSecondes * 1000, 100);
      const anim = etatAnimRef.current;
      anim.horlogeMs += deltaMs;

      const lot = lotRef.current;
      if (!lot) return;

      const etapeCourante = lot.etapes[lot.indexEtape];
      if (!etapeCourante) {
        const idsFinis = lot.ids;
        lotRef.current = null;
        callbackRef.current?.(idsFinis);
        return;
      }

      if (lot.debutEtapeMs === null) {
        demarrerEtape(lot, etapeCourante, anim.horlogeMs);
        return;
      }

      // Enregistre le passage sur chaque case traversée pour un léger rebond de la case
      if (etapeCourante.type === "deplacement") {
        for (const joueurId in anim.deplacements) {
          const dep = anim.deplacements[joueurId];
          if (!dep) continue;
          const ecoule = Math.max(0, anim.horlogeMs - dep.debutMs);
          const indexCase = Math.min(dep.chemin.length - 1, Math.floor(ecoule / dep.dureePasMs));
          const caseTouchee = dep.chemin[indexCase];
          if (caseTouchee && anim.pulsesCases[caseTouchee] === undefined) {
            anim.pulsesCases[caseTouchee] = anim.horlogeMs;
          } else if (caseTouchee) {
            const dernierPulse = anim.pulsesCases[caseTouchee] ?? 0;
            if (anim.horlogeMs - dernierPulse > dep.dureePasMs * 1.5 && indexCase > 0) {
              anim.pulsesCases[caseTouchee] = anim.horlogeMs;
            }
          }
        }
      }

      const ecouleEtape = anim.horlogeMs - lot.debutEtapeMs;
      if (ecouleEtape >= lot.dureeEtapeMs) {
        terminerEtape(etapeCourante);
        lot.indexEtape += 1;
        lot.debutEtapeMs = null;

        const suivante = lot.etapes[lot.indexEtape];
        if (suivante) {
          demarrerEtape(lot, suivante, anim.horlogeMs);
        } else {
          const idsFinis = lot.ids;
          lotRef.current = null;
          callbackRef.current?.(idsFinis);
        }
      }
    },
    [demarrerEtape, terminerEtape]
  );

  return {
    etatAnimRef,
    popupsActifs,
    blinksVolesActifs,
    caseBlinkOverride,
    positionsEffectives,
    avancerAnimations,
  };
}

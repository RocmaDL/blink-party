import { COULEURS, type CasePlateau, type IdJoueur, type JoueurPublic } from "@blink/shared";
import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { COULEURS_DA, versPositionMonde } from "../constantes-3d.js";
import type { PopupPiecesPion } from "../types.js";
import { useAutoDispose } from "../utils/ressources.js";

interface PropsEtiquette {
  joueur: JoueurPublic;
  estCapitaine: boolean;
  /** Décalage vertical (en px) dans la pile des pseudos de cases partagées. */
  decalageVerticalPx: number;
  decalageVerticalMaxPx?: number;
  decalageX?: number;
  decalageY: number;
  decalageZ?: number;
  /** Masque la pastille individuelle lorsque la case accueille 4 à 8 pions (panneau groupé). */
  masquerPseudo?: boolean;
  popupPieces?: PopupPiecesPion;
  reducedMotion: boolean;
}

function useOverlayElement(zIndex: number, active = true, decalageVerticalMaxPx = 0) {
  const { camera, gl, size } = useThree();
  const ancreRef = useRef<THREE.Group>(null);
  const elementRef = useRef<HTMLDivElement>(null);
  const positionProjete = useMemo(() => new THREE.Vector3(), []);

  useLayoutEffect(() => {
    if (!active) return;
    const conteneur = gl.domElement.parentElement;
    if (!conteneur) return;

    const element = document.createElement("div");
    element.style.cssText =
      "position:absolute;left:0;top:0;pointer-events:none;user-select:none;white-space:nowrap;transform-origin:center bottom;";
    element.style.zIndex = String(zIndex);
    elementRef.current = element;
    conteneur.appendChild(element);

    return () => {
      if (element.parentNode === conteneur) conteneur.removeChild(element);
      if (elementRef.current === element) elementRef.current = null;
    };
  }, [active, gl, zIndex]);

  useFrame(() => {
    const ancre = ancreRef.current;
    const element = elementRef.current;
    if (!ancre || !element) return;

    ancre.getWorldPosition(positionProjete).project(camera);
    const visible =
      positionProjete.z >= -1 &&
      positionProjete.z <= 1 &&
      positionProjete.x >= -1.2 &&
      positionProjete.x <= 1.2 &&
      positionProjete.y >= -1.2 &&
      positionProjete.y <= 1.2;
    element.style.display = visible ? "block" : "none";
    if (visible) {
      const xProjete = ((positionProjete.x + 1) / 2) * size.width;
      const yProjete = ((1 - positionProjete.y) / 2) * size.height;
      const x = THREE.MathUtils.clamp(
        xProjete,
        element.offsetWidth / 2 + 8,
        size.width - element.offsetWidth / 2 - 8
      );
      const yMin = element.offsetHeight + decalageVerticalMaxPx + 8;
      const yMax = size.height - 8;
      const y = THREE.MathUtils.clamp(yProjete, yMin, yMax);
      element.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-100%)`;
    }
  });

  return { ancreRef, elementRef };
}

function ajouterBadgeCapitaine(parent: HTMLElement): void {
  const ns = "http://www.w3.org/2000/svg";
  const badge = document.createElementNS(ns, "svg");
  badge.setAttribute("width", "26");
  badge.setAttribute("height", "20");
  badge.setAttribute("viewBox", "0 0 20 14");
  const calotte = document.createElementNS(ns, "path");
  calotte.setAttribute("d", "M2 10 C2 4 6 2 10 2 C14 2 17 4 17 10 Z");
  calotte.setAttribute("fill", COULEURS_DA.nuit);
  const visiere = document.createElementNS(ns, "path");
  visiere.setAttribute("d", "M1 10 H19 L17 13 H1 Z");
  visiere.setAttribute("fill", COULEURS_DA.nuit);
  badge.append(calotte, visiere);
  badge.style.flexShrink = "0";
  parent.appendChild(badge);
}

function ajouterPastillePseudo(
  parent: HTMLElement,
  joueur: JoueurPublic,
  estCapitaine: boolean,
  afficherMentionOrbite = true,
): void {
  const groupe = document.createElement("div");
  groupe.style.cssText =
    `display:flex;flex-direction:column;align-items:center;gap:4px;opacity:${joueur.connecte ? 1 : 0.75};`;

  const pastille = document.createElement("div");
  pastille.style.cssText =
    `display:inline-flex;align-items:center;gap:8px;padding:4px 18px;border-radius:999px;background:${COULEURS[joueur.couleur]};color:${COULEURS_DA.nuit};border:4px solid ${joueur.aAgi ? COULEURS_DA.lampe : COULEURS_DA.nuit};font:700 36px/1.15 'Atkinson Hyperlegible Next',system-ui,sans-serif;white-space:nowrap;letter-spacing:.01em;`;
  if (estCapitaine) ajouterBadgeCapitaine(pastille);
  const pseudo = document.createElement("span");
  pseudo.textContent = joueur.pseudo.slice(0, 12);
  pastille.appendChild(pseudo);
  groupe.appendChild(pastille);

  if (afficherMentionOrbite && !joueur.connecte) {
    const mention = document.createElement("div");
    mention.textContent = "en orbite";
    mention.style.cssText =
      `padding:2px 14px;border-radius:999px;background:${COULEURS_DA.nuit};color:${COULEURS_DA.brume};font:700 36px/1.15 'Atkinson Hyperlegible Next',system-ui,sans-serif;white-space:nowrap;`;
    groupe.appendChild(mention);
  }
  parent.appendChild(groupe);
}

function ajouterIconePiece(parent: HTMLElement): void {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("width", "28");
  svg.setAttribute("height", "28");
  svg.setAttribute("viewBox", "0 0 48 48");
  svg.setAttribute("aria-hidden", "true");
  svg.style.flexShrink = "0";
  for (const [rayon, remplissage, contour, epaisseur] of [
    [20, COULEURS_DA.argent, COULEURS_DA.nuit, 4],
    [13.2, "none", "#8C97D6", 2.6],
    [4.5, "#8C97D6", "none", 0],
  ] as const) {
    const cercle = document.createElementNS(ns, "circle");
    cercle.setAttribute("cx", "24");
    cercle.setAttribute("cy", "24");
    cercle.setAttribute("r", String(rayon));
    cercle.setAttribute("fill", remplissage);
    cercle.setAttribute("stroke", contour);
    cercle.setAttribute("stroke-width", String(epaisseur));
    svg.appendChild(cercle);
  }
  parent.appendChild(svg);
}

/**
 * Étiquette HTML superposée au-dessus d’un pion, projetée depuis le groupe 3D :
 * pastille de pseudo à 36 px (référence télé 1920×1080), mention « en orbite » si déconnecté,
 * et pastille animée de gain/perte de pièces (+3 / −3) à 44 px.
 */
export function Etiquette({
  joueur,
  estCapitaine,
  decalageVerticalPx,
  decalageVerticalMaxPx = 0,
  decalageX = 0,
  decalageY,
  decalageZ = 0,
  masquerPseudo = false,
  popupPieces,
  reducedMotion,
}: PropsEtiquette) {
  const { ancreRef, elementRef } = useOverlayElement(20, !masquerPseudo || !!popupPieces, decalageVerticalMaxPx);

  const estGain = popupPieces ? popupPieces.delta >= 0 : true;
  const texteDelta = popupPieces
    ? estGain
      ? `+${popupPieces.delta}`
      : `\u2212${Math.abs(popupPieces.delta)}`
    : "";

  useLayoutEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    if (masquerPseudo && !popupPieces) {
      element.replaceChildren();
      return;
    }
    element.replaceChildren();

    const contenu = document.createElement("div");
    contenu.style.cssText =
      `position:relative;display:flex;flex-direction:column;align-items:center;transform:translateY(${decalageVerticalPx}px);font-family:'Atkinson Hyperlegible Next',system-ui,sans-serif;`;

    if (popupPieces) {
      const popup = document.createElement("div");
      popup.style.cssText =
        `position:absolute;left:50%;bottom:100%;margin-bottom:8px;display:inline-flex;align-items:center;gap:8px;padding:4px 18px;border-radius:999px;background:${COULEURS_DA.nuit};border:3px solid ${estGain ? COULEURS_DA.argent : COULEURS_DA.store};color:${estGain ? COULEURS_DA.lampe : COULEURS_DA.store};font:800 44px/1.1 'Unbounded','Atkinson Hyperlegible Next',system-ui,sans-serif;font-variant-numeric:tabular-nums;white-space:nowrap;animation:${reducedMotion ? "none" : `blink-plateau-pieces-monte ${popupPieces.dureeMs}ms cubic-bezier(0.22,1,0.36,1) forwards`};transform:${reducedMotion ? "translate(-50%,-14px)" : "translateX(-50%)"};`;
      ajouterIconePiece(popup);
      const delta = document.createElement("span");
      delta.textContent = texteDelta;
      popup.appendChild(delta);
      contenu.appendChild(popup);
    }

    if (!masquerPseudo) {
      ajouterPastillePseudo(contenu, joueur, estCapitaine);
    }
    element.appendChild(contenu);
  }, [
    decalageVerticalPx,
    decalageVerticalMaxPx,
    elementRef,
    estCapitaine,
    estGain,
    joueur,
    masquerPseudo,
    popupPieces,
    reducedMotion,
    texteDelta,
  ]);

  if (masquerPseudo && !popupPieces) {
    return null;
  }

  return (
    <group ref={ancreRef} position={[decalageX, decalageY, decalageZ]} />
  );
}

interface PropsPanneauCasePartagee {
  donneesCase: CasePlateau;
  occupants: JoueurPublic[];
  capitaineId: IdJoueur | null;
}

/**
 * Panneau nuit (94 % d’opacité) affichant la liste verticale des pseudos pour les cases
 * partagées par 4 à 8 pions, posé vers l’intérieur du plateau et relié par un trait lampe.
 */
export function PanneauCasePartagee({
  donneesCase,
  occupants,
  capitaineId,
}: PropsPanneauCasePartagee) {
  const { ancreRef, elementRef } = useOverlayElement(24);
  const { posPanel, posTrait, angleTraitY, longueurTrait, geomTrait, matTrait } = useMemo(() => {
    const pCase = versPositionMonde(donneesCase.x, donneesCase.y, 0.14);

    // Direction vers l’intérieur du plateau (centre 0.5, 0.5)
    let vx = 0.5 - donneesCase.x;
    let vy = 0.5 - donneesCase.y;
    const dist = Math.hypot(vx, vy);
    if (dist < 0.05) {
      vx = 0;
      vy = 1;
    } else {
      vx /= dist;
      vy /= dist;
    }

    const distanceMonde = 2.45;
    const pPanel = new THREE.Vector3(
      pCase.x + vx * distanceMonde,
      0.7,
      pCase.z + vy * distanceMonde
    );
    const diff = pPanel.clone().sub(pCase);
    const len = Math.hypot(diff.x, diff.z);
    const milieu = pCase.clone().addScaledVector(diff, 0.5);
    milieu.y = 0.35;
    const angleY = Math.atan2(diff.x, diff.z);

    const gTrait = new THREE.BoxGeometry(0.065, 0.02, 1);
    const mTrait = new THREE.MeshBasicMaterial({
      color: COULEURS_DA.lampe,
      transparent: true,
      opacity: 0.7,
    });

    return {
      posPanel: pPanel,
      posTrait: milieu,
      angleTraitY: angleY,
      longueurTrait: len,
      geomTrait: gTrait,
      matTrait: mTrait,
    };
  }, [donneesCase.x, donneesCase.y]);

  const jetables = useMemo(() => [geomTrait, matTrait], [geomTrait, matTrait]);
  useAutoDispose(jetables);

  useLayoutEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    element.replaceChildren();

    const panneau = document.createElement("div");
    panneau.style.cssText =
      `display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:14px 16px;border-radius:26px;background:rgba(14,22,82,.94);border:3px solid ${COULEURS_DA.trait};`;
    for (const joueur of occupants) {
      const ligne = document.createElement("div");
      ligne.style.cssText = "display:flex;align-items:center;gap:8px;";
      ajouterPastillePseudo(ligne, joueur, joueur.id === capitaineId, false);
      if (!joueur.connecte) {
        const mention = document.createElement("span");
        mention.textContent = "en orbite";
        mention.style.cssText =
          `padding:2px 12px;border-radius:999px;background:${COULEURS_DA.rue};color:${COULEURS_DA.brume};font:700 36px/1.15 'Atkinson Hyperlegible Next',system-ui,sans-serif;white-space:nowrap;`;
        ligne.appendChild(mention);
      }
      panneau.appendChild(ligne);
    }
    element.appendChild(panneau);
  }, [capitaineId, elementRef, occupants]);

  return (
    <group name={`panneau-case-${donneesCase.id}`}>
      {/* Trait lampe reliant la case au panneau */}
      <mesh
        geometry={geomTrait}
        material={matTrait}
        position={[posTrait.x, posTrait.y, posTrait.z]}
        rotation={[0, angleTraitY, 0]}
        scale={[1, 1, longueurTrait]}
      />

      <group ref={ancreRef} position={[posPanel.x, posPanel.y, posPanel.z]} />
    </group>
  );
}

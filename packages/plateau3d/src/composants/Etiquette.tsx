import { COULEURS, type CasePlateau, type IdJoueur, type JoueurPublic } from "@blink/shared";
import { Html } from "@react-three/drei";
import { useInsertionEffect, useMemo } from "react";
import * as THREE from "three";
import { COULEURS_DA, versPositionMonde } from "../constantes-3d.js";
import type { PopupPiecesPion } from "../types.js";
import { useAutoDispose } from "../utils/ressources.js";

interface PropsEtiquette {
  joueur: JoueurPublic;
  estCapitaine: boolean;
  /** Décalage vertical (en px) pour éviter tout chevauchement à 2–3 pions (58 px par niveau). */
  decalageVerticalPx: number;
  /** Masque la pastille individuelle lorsque la case accueille 4 à 8 pions (panneau groupé). */
  masquerPseudo?: boolean;
  popupPieces?: PopupPiecesPion;
  reducedMotion: boolean;
}

const STYLE_ANIMATION_POPUP = `
@keyframes blink-plateau-pieces-monte {
  0% {
    opacity: 0;
    transform: translate(-50%, 6px) scale(0.85);
  }
  18% {
    opacity: 1;
    transform: translate(-50%, -6px) scale(1);
  }
  75% {
    opacity: 1;
    transform: translate(-50%, -26px) scale(1);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -38px) scale(0.95);
  }
}
`;

let styleInjecte = false;

function assurerStylePopup(): void {
  if (styleInjecte || typeof document === "undefined") return;
  const id = "blink-plateau3d-styles";
  if (!document.getElementById(id)) {
    const balise = document.createElement("style");
    balise.id = id;
    balise.textContent = STYLE_ANIMATION_POPUP;
    document.head.appendChild(balise);
  }
  styleInjecte = true;
}

/** Icône vectorielle de pièce d’argent lunaire fidèle à assets/piece.svg (#DCE3FF). */
function IconePieceArgent() {
  return (
    <svg width="28" height="28" viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx="24" cy="24" r="20" fill={COULEURS_DA.argent} stroke={COULEURS_DA.nuit} strokeWidth="4" />
      <circle cx="24" cy="24" r="13.2" fill="none" stroke="#8C97D6" strokeWidth="2.6" />
      <circle cx="24" cy="24" r="4.5" fill="#8C97D6" />
    </svg>
  );
}

/** Petite casquette nuit du Capitaine (sans émoji, conforme à DESIGN.md). */
function BadgeCapitaine() {
  return (
    <svg width="26" height="20" viewBox="0 0 20 14" aria-label="Capitaine" style={{ flexShrink: 0 }}>
      <path d="M2 10 C2 4 6 2 10 2 C14 2 17 4 17 10 Z" fill={COULEURS_DA.nuit} />
      <path d="M1 10 H19 L17 13 H1 Z" fill={COULEURS_DA.nuit} />
    </svg>
  );
}

/** Pastille de pseudo aux couleurs du joueur (texte nuit 36 px sur fond joueur). */
function PastillePseudo({
  joueur,
  estCapitaine,
  afficherMentionOrbite = true,
}: {
  joueur: JoueurPublic;
  estCapitaine: boolean;
  afficherMentionOrbite?: boolean;
}) {
  const couleurFond = COULEURS[joueur.couleur];
  const pseudoAffiche = joueur.pseudo.slice(0, 12);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "4px",
        opacity: joueur.connecte ? 1 : 0.75,
      }}
    >
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "8px",
          padding: "4px 18px",
          borderRadius: "999px",
          backgroundColor: couleurFond,
          color: COULEURS_DA.nuit,
          border: `4px solid ${joueur.aAgi ? COULEURS_DA.lampe : COULEURS_DA.nuit}`,
          fontFamily: "'Atkinson Hyperlegible Next', system-ui, sans-serif",
          fontWeight: 700,
          fontSize: "36px",
          lineHeight: 1.15,
          whiteSpace: "nowrap",
          letterSpacing: "0.01em",
        }}
      >
        {estCapitaine && <BadgeCapitaine />}
        <span>{pseudoAffiche}</span>
      </div>

      {afficherMentionOrbite && !joueur.connecte && (
        <div
          style={{
            padding: "2px 14px",
            borderRadius: "999px",
            backgroundColor: COULEURS_DA.nuit,
            color: COULEURS_DA.brume,
            fontFamily: "'Atkinson Hyperlegible Next', system-ui, sans-serif",
            fontSize: "36px",
            fontWeight: 700,
            lineHeight: 1.15,
            whiteSpace: "nowrap",
          }}
        >
          en orbite
        </div>
      )}
    </div>
  );
}

/**
 * Étiquette HTML superposée au-dessus d’un pion via <Html> de @react-three/drei :
 * pastille de pseudo à 36 px (référence télé 1920×1080), mention « en orbite » si déconnecté,
 * et pastille animée de gain/perte de pièces (+3 / −3) à 44 px.
 */
export function Etiquette({
  joueur,
  estCapitaine,
  decalageVerticalPx,
  masquerPseudo = false,
  popupPieces,
  reducedMotion,
}: PropsEtiquette) {
  useInsertionEffect(() => {
    assurerStylePopup();
  }, []);

  if (masquerPseudo && !popupPieces) {
    return null;
  }

  const estGain = popupPieces ? popupPieces.delta >= 0 : true;
  const texteDelta = popupPieces
    ? estGain
      ? `+${popupPieces.delta}`
      : `\u2212${Math.abs(popupPieces.delta)}`
    : "";

  return (
    <Html
      position={[0, 0.96, 0]}
      center
      zIndexRange={[20, 0]}
      style={{ pointerEvents: "none", userSelect: "none" }}
    >
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          transform: `translateY(${-decalageVerticalPx}px)`,
          fontFamily: "'Atkinson Hyperlegible Next', system-ui, sans-serif",
        }}
      >
        {/* Pastille flottante +3 / −3 lors d’un événement "pieces" */}
        {popupPieces && (
          <div
            key={popupPieces.id}
            style={{
              position: "absolute",
              left: "50%",
              bottom: "100%",
              marginBottom: "8px",
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "4px 18px",
              borderRadius: "999px",
              backgroundColor: COULEURS_DA.nuit,
              border: `3px solid ${estGain ? COULEURS_DA.argent : COULEURS_DA.store}`,
              color: estGain ? COULEURS_DA.lampe : COULEURS_DA.store,
              fontFamily: "'Unbounded', 'Atkinson Hyperlegible Next', system-ui, sans-serif",
              fontWeight: 800,
              fontSize: "44px",
              lineHeight: 1.1,
              fontVariantNumeric: "tabular-nums",
              whiteSpace: "nowrap",
              animation: reducedMotion
                ? "none"
                : `blink-plateau-pieces-monte ${popupPieces.dureeMs}ms cubic-bezier(0.22, 1, 0.36, 1) forwards`,
              transform: reducedMotion ? "translate(-50%, -14px)" : undefined,
            }}
          >
            <IconePieceArgent />
            <span>{texteDelta}</span>
          </div>
        )}

        {!masquerPseudo && <PastillePseudo joueur={joueur} estCapitaine={estCapitaine} />}
      </div>
    </Html>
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

      <Html
        position={[posPanel.x, posPanel.y, posPanel.z]}
        center
        zIndexRange={[24, 0]}
        style={{ pointerEvents: "none", userSelect: "none" }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            gap: "8px",
            padding: "14px 16px",
            borderRadius: "26px",
            backgroundColor: "rgba(14, 22, 82, 0.94)",
            border: `3px solid ${COULEURS_DA.trait}`,
          }}
        >
          {occupants.map((j) => (
            <div key={j.id} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <PastillePseudo
                joueur={j}
                estCapitaine={j.id === capitaineId}
                afficherMentionOrbite={false}
              />
              {!j.connecte && (
                <span
                  style={{
                    padding: "2px 12px",
                    borderRadius: "999px",
                    backgroundColor: COULEURS_DA.rue,
                    color: COULEURS_DA.brume,
                    fontFamily: "'Atkinson Hyperlegible Next', system-ui, sans-serif",
                    fontSize: "36px",
                    fontWeight: 700,
                    lineHeight: 1.15,
                    whiteSpace: "nowrap",
                  }}
                >
                  en orbite
                </span>
              )}
            </div>
          ))}
        </div>
      </Html>
    </group>
  );
}

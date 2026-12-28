// Dessins de « Tout pour ma pomme », au téléphone et sur la vue de secours de la télé : coffre, cloche, assiette, main à
// ressort, œil. Aplats et contour nuit, comme les pions. Aucun jaune : il est au Blink. Les pièces sont en chocolat, dans
// un papier cuivré frappé d’une pomme.
import type { ReactNode } from "react";
import type { ChoixPomme, PromessePomme } from "@blink/shared";
import "./dessins-pomme.css";

const NUIT = { stroke: "var(--c-nuit)", strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const FIN = { ...NUIT, strokeWidth: 3.5 } as const;

function Svg({ className = "", children }: { className?: string; children: ReactNode }) {
  return <svg className={`pom-dessin ${className}`} viewBox="0 0 120 120" width="1em" height="1em" aria-hidden="true">{children}</svg>;
}

/** Une pomme ronde, centrée sur zéro, et sa queue : le poinçon des pièces et la serrure du coffre. */
const POMME = "M0-5C-4-9-13-8-13 1C-13 9-7 13 0 12C7 13 13 9 13 1C13-8 4-9 0-5Z";
const QUEUE = "M0-5Q0-11-4-14";

function Piece({ x, y, r = 14 }: { x: number; y: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${r / 14})`}>
      <circle r="14" fill="var(--d-ambre)" {...FIN} />
      <path d={`${POMME}${QUEUE}`} transform="scale(0.58) translate(0 2)" fill="var(--d-terre)" stroke="var(--d-terre)" strokeWidth={4} strokeLinecap="round" />
    </g>
  );
}

/** Le coffre ouvert, plein de pièces en chocolat. */
export function DessinCoffre() {
  return (
    <Svg>
      <path d="M14 62 Q10 20 60 20 Q110 20 106 62 Z" fill="var(--d-terre)" {...NUIT} />
      <path d="M24 62 Q22 32 60 32 Q98 32 96 62 Z" fill="var(--c-rue)" />
      <Piece x={40} y={50} /><Piece x={80} y={50} /><Piece x={60} y={42} r={15} />
      <Piece x={28} y={60} r={13} /><Piece x={92} y={60} r={13} /><Piece x={50} y={61} /><Piece x={71} y={61} />
      <path d="M10 66 H110 V98 Q110 106 102 106 H18 Q10 106 10 98 Z" fill="var(--d-braise)" {...NUIT} />
      <path d="M12 82 H108" fill="none" {...FIN} />
      <path d="M22 66 H34 V106 H22 Z M86 66 H98 V106 H86 Z" fill="var(--c-argent)" {...FIN} />
      <path d="M60 80 Q62 68 76 70 Q74 80 60 80 Z" fill="var(--c-feuille)" {...FIN} />
      <path d={POMME} transform="translate(60 88) scale(1.05)" fill="var(--c-store)" {...FIN} />
      <path d={QUEUE} transform="translate(60 88) scale(1.05)" fill="none" {...NUIT} />
    </Svg>
  );
}

function Cloche({ children }: { children?: ReactNode }) {
  return (
    <>
      <circle cx="60" cy="24" r="9" fill="var(--c-argent)" {...NUIT} />
      <path d="M18 88 Q16 33 60 33 Q104 33 102 88 Z" fill="var(--c-argent)" {...NUIT} />
      {children ?? <path d="M31 76 Q31 50 50 45" fill="none" stroke="var(--c-lampe)" strokeWidth={7} strokeLinecap="round" />}
      <path d="M8 88 H112 Q110 102 96 102 H24 Q10 102 8 88 Z" fill="var(--c-argent-fonce)" {...NUIT} />
    </>
  );
}

/** Une cloche de cuisine fermée : le même dessin, quel que soit le choix qu’elle couvre. */
export function DessinCloche() {
  return <Svg><Cloche /></Svg>;
}

/** Partager : deux piles égales dans une assiette. */
function Assiette() {
  return (
    <>
      <ellipse cx="60" cy="82" rx="54" ry="24" fill="var(--c-lampe)" {...NUIT} />
      <ellipse cx="60" cy="79" rx="38" ry="14" fill="var(--c-brume)" />
      {[38, 82].map((x) => <g key={x}><Piece x={x} y={74} r={15} /><Piece x={x} y={57} r={15} /><Piece x={x} y={40} r={15} /></g>)}
    </>
  );
}

const DOIGTS = "M76 52 L58 34 M80 48 L74 20 M88 48 L96 20 M94 54 L112 36 M78 60 L58 64";
/** Rafler : une main à ressort jaillit de sa boîte. */
function MainRessort() {
  return (
    <>
      <path d="M30 92 L48 94 L38 78 L58 82 L50 66 L70 70" fill="none" stroke="var(--c-nuit)" strokeWidth={14} strokeLinejoin="round" strokeLinecap="round" />
      <path d="M30 92 L48 94 L38 78 L58 82 L50 66 L70 70" fill="none" stroke="var(--c-argent)" strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
      <path d="M6 78 L34 74 L40 104 L12 108 Z" fill="var(--d-braise)" {...NUIT} />
      <path d={DOIGTS} fill="none" stroke="var(--c-nuit)" strokeWidth={20} strokeLinecap="round" />
      <circle cx="86" cy="56" r="18" fill="var(--c-lampe)" {...NUIT} />
      <path d={DOIGTS} fill="none" stroke="var(--c-lampe)" strokeWidth={11} strokeLinecap="round" />
      <Piece x={87} y={57} r={12} />
    </>
  );
}

/** Le dessin d’un choix ou d’une promesse. Les deux choix ont la même taille et les mêmes teintes. */
export function DessinChoix({ quoi }: { quoi: ChoixPomme | PromessePomme }) {
  return (
    <Svg>
      {quoi === "partage" ? <Assiette /> : quoi === "rafle" ? <MainRessort /> : (
        <Cloche>
          <path d="M48 57 Q48 45 60 45 Q73 45 73 56 Q73 64 60 68" fill="none" {...NUIT} strokeWidth={8} />
          <circle cx="60" cy="79" r="4.6" fill="var(--c-nuit)" />
        </Cloche>
      )}
    </Svg>
  );
}

/** L’œil à maintenir, dans la couleur du texte : fermé au repos, ouvert sous le doigt. */
export function DessinOeil({ ouvert }: { ouvert: boolean }) {
  return (
    <Svg className="pom-dessin--trait">
      {ouvert ? (
        <>
          <path d="M8 60 Q60 8 112 60 Q60 112 8 60 Z" />
          <circle cx="60" cy="60" r="15" fill="currentColor" stroke="none" />
        </>
      ) : <path d="M10 50 Q60 98 110 50 M26 67 L14 82 M49 77 L44 95 M71 77 L76 95 M94 67 L106 82" />}
    </Svg>
  );
}

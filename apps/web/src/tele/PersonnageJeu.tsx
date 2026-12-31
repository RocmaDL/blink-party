// Un personnage par mini-jeu, pour la roue de la télé : aplats et contour nuit, mêmes yeux que les pions. Aucun jaune, il
// est au Blink. Les classes `pj-…` donnent à chacun son geste quand il est tiré (voir roue.css).
import type { ReactNode } from "react";

const NUIT = { stroke: "var(--c-nuit)", strokeWidth: 7, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const FIN = { ...NUIT, strokeWidth: 4.5 } as const;
const TRAIT = { ...NUIT, fill: "none" } as const;

/** Deux yeux ; `vers` : où ils regardent, en unités du dessin. */
function Yeux({ y, x = 100, demiEcart = 19, r = 15, vers = [0, 0] }: { y: number; x?: number; demiEcart?: number; r?: number; vers?: [number, number] }) {
  return (
    <g className="pj-yeux">
      {[-1, 1].map((cote) => <ellipse key={cote} cx={x + cote * demiEcart} cy={y} rx={r} ry={r * 1.2} fill="var(--c-lampe)" {...FIN} />)}
      <g className="pj-regard">
        {[-1, 1].map((cote) => <circle key={cote} cx={x + cote * demiEcart + vers[0]} cy={y + vers[1]} r={r * 0.52} fill="var(--c-nuit)" />)}
      </g>
    </g>
  );
}

/** « Ça va sauter » : elle voit sa mèche brûler. */
const BOMBE = (
  <g className="pj-tremble">
    <path d="M104 50C102 26 124 12 146 24" {...TRAIT} strokeWidth={17} />
    <path d="M104 50C102 26 124 12 146 24" {...TRAIT} stroke="var(--d-ambre)" strokeWidth={6} />
    <circle cx="100" cy="120" r="66" fill="var(--c-releve)" {...NUIT} />
    <path d="M50 118C52 96 62 82 76 76" {...TRAIT} stroke="var(--c-trait)" strokeWidth={9} />
    <rect x="80" y="42" width="44" height="22" rx="7" fill="var(--c-trait)" {...NUIT} />
    <path className="pj-meche" d="M150 0 156 13 170 8 165 22 179 29 165 35 169 49 156 43 149 56 143 43 129 48 135 34 122 27 136 21 131 7 145 13Z" fill="var(--j-mandarine)" {...FIN} />
    <path d="M62 88 82 80M138 88 118 80" {...TRAIT} />
    <Yeux y={112} vers={[5, -7]} r={17} demiEcart={21} />
    <path d="M74 150Q100 138 126 150Q124 170 100 169Q76 170 74 150Z" fill="var(--c-lampe)" {...FIN} />
    <path d="M77 159H123M91 146V168M109 146V168" {...FIN} fill="none" />
    <path d="M36 74C28 86 28 96 36 96S44 86 36 74Z" fill="var(--c-case-bleue)" {...FIN} />
  </g>
);

/** « Roulette à tartes » : elle n’attend que ça. */
const TARTE = (
  <g className="pj-elan">
    <path d="M100 38C98 22 108 12 122 10" {...TRAIT} />
    <circle cx="98" cy="44" r="15" fill="var(--j-tomate)" {...NUIT} />
    <path d="M30 122C14 104 34 82 52 90C44 64 76 50 90 66C104 46 142 54 142 82C164 74 186 100 170 122Z" fill="var(--c-lampe)" {...NUIT} />
    <path d="M56 104C60 98 66 96 72 97M138 102C144 98 150 100 154 104" {...TRAIT} stroke="var(--c-brume)" strokeWidth={6} />
    <path d="M36 128 54 176Q56 182 62 182H138Q144 182 146 176L164 128Z" fill="var(--d-terre)" {...NUIT} />
    <path d="M66 142 73 170M100 142V170M134 142 127 170" {...TRAIT} />
    <rect x="22" y="112" width="156" height="25" rx="12.5" fill="var(--d-ambre)" {...NUIT} />
    <path d="M58 76 84 84M142 76 116 84" {...TRAIT} />
    <Yeux y={96} vers={[2, 3]} r={14} />
  </g>
);

/** « Compte juste » : un bocal plein, qui recompte. */
const PIECES: [number, number][] = [[58, 160], [84, 164], [111, 162], [139, 160], [70, 139], [98, 141], [127, 139]];
const BOCAL = (
  <g className="pj-secoue">
    <circle className="pj-piece" cx="150" cy="24" r="15" fill="var(--c-lampe)" {...FIN} />
    <path d="M58 56H142V68Q168 76 168 104V156Q168 182 142 182H58Q32 182 32 156V104Q32 76 58 68Z" fill="var(--c-releve)" {...NUIT} />
    {PIECES.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="15" fill="var(--c-argent)" {...FIN} />)}
    <rect x="48" y="38" width="104" height="24" rx="8" fill="var(--c-store)" {...NUIT} />
    <path d="M46 108C46 96 50 90 58 86" {...TRAIT} stroke="var(--c-trait)" strokeWidth={8} />
    <Yeux y={98} vers={[4, 5]} r={16} />
  </g>
);

/** « Balade ministère » : le globe est parti marcher, son épingle sur la tête. */
const GLOBE = (
  <g className="pj-marche">
    <g className="pj-jambe-g"><path d="M80 138 72 172" {...TRAIT} strokeWidth={10} /><path d="M80 184H46Q44 168 62 168L74 166Q82 172 80 184Z" fill="var(--c-store)" {...FIN} /></g>
    <g className="pj-jambe-d"><path d="M120 138 126 172" {...TRAIT} strokeWidth={10} /><path d="M136 184H102Q100 168 118 168L130 166Q138 172 136 184Z" fill="var(--c-store)" {...FIN} /></g>
    <circle cx="100" cy="96" r="60" fill="var(--c-case-bleue)" {...NUIT} />
    <path d="M44 78C56 80 74 74 72 58 72 50 80 44 92 38 66 38 48 56 44 78ZM156 84C142 80 132 60 140 52 150 60 156 72 156 84ZM52 130C66 122 82 128 84 142 86 150 82 154 80 152 68 148 58 142 52 130ZM122 150C120 138 132 126 150 128 144 138 134 146 122 150Z" fill="var(--c-boutique)" {...FIN} />
    <path d="M104 44C92 24 86 16 90 6 96-8 120-6 122 8 123 18 114 28 104 44Z" fill="var(--j-tomate)" {...FIN} />
    <circle cx="106" cy="10" r="5.5" fill="var(--c-lampe)" />
    <Yeux y={92} vers={[-6, 1]} r={15} />
    <path d="M82 120Q98 134 114 120" {...TRAIT} />
  </g>
);

/** « Blind test » : casque sur les oreilles, bandeau sur les yeux, et il triche. */
const DISQUE = (
  <g className="pj-hoche">
    <circle cx="100" cy="108" r="74" fill="var(--c-releve)" {...NUIT} />
    <path d="M100 44A64 64 0 0 1 164 108M100 172A64 64 0 0 1 36 108M100 60A48 48 0 0 1 148 108M100 156A48 48 0 0 1 52 108" {...TRAIT} stroke="var(--c-trait)" strokeWidth={5} />
    <circle cx="100" cy="116" r="17" fill="var(--c-store)" {...FIN} />
    <circle cx="100" cy="116" r="3.5" fill="var(--c-nuit)" />
    <path d="M74 146Q100 166 126 146" {...TRAIT} stroke="var(--c-lampe)" />
    <Yeux y={90} vers={[6, 1]} r={16} demiEcart={25} />
    <path d="M27 76Q66 72 98 64L156 34 170 58 106 92Q66 112 27 110Z" fill="var(--c-lampe)" {...FIN} />
    <path d="M22 96C22 0 178 0 178 96" {...TRAIT} strokeWidth={18} />
    <path d="M22 96C22 0 178 0 178 96" {...TRAIT} stroke="var(--c-store)" strokeWidth={8} />
    <rect x="6" y="84" width="30" height="50" rx="13" fill="var(--c-store)" {...NUIT} />
    <rect x="164" y="84" width="30" height="50" rx="13" fill="var(--c-store)" {...NUIT} />
  </g>
);

/** « Mème pas peur » : un chat, sa légende, et la photo de trop. */
const MEME = (
  <g className="pj-rit">
    <rect x="28" y="14" width="144" height="172" rx="14" fill="var(--c-lampe)" {...NUIT} />
    <rect x="42" y="28" width="116" height="118" rx="6" fill="var(--c-releve)" {...FIN} />
    <path d="M54 143C52 118 56 104 56 92L52 54 78 70Q100 62 122 70L148 54 144 92C144 104 148 118 146 143Z" fill="var(--c-argent)" {...FIN} />
    <path d="M92 74V84M108 74V84M100 72V86" {...TRAIT} stroke="var(--c-argent-fonce)" strokeWidth={5} />
    <path d="M50 116 66 118M49 128 66 126M150 116 134 118M151 128 134 126" {...FIN} fill="none" />
    <Yeux y={98} r={17} demiEcart={22} vers={[0, 3]} />
    <path d="M94 116H106L100 122Z" fill="var(--j-rose)" {...FIN} />
    <path d="M86 126Q93 132 100 124 107 132 114 126Q112 142 100 142T86 126Z" fill="var(--j-tomate)" {...FIN} />
    <path d="M50 160H150M66 173H134" {...TRAIT} strokeWidth={8} />
  </g>
);

/** « Tout pour ma pomme » : déjà croquée, et l’air de rien. */
const POMME = (
  <g className="pj-balance">
    <path d="M98 62C96 46 90 34 80 26" {...TRAIT} strokeWidth={9} />
    <path d="M100 50C104 26 126 16 150 22 146 44 124 56 100 50Z" fill="var(--c-feuille)" {...NUIT} />
    <path d="M100 66C82 50 32 50 30 108 28 156 64 190 100 176 134 188 164 162 170 128 154 132 142 122 146 108 130 108 124 90 138 80 134 70 142 60 150 60 134 50 114 54 100 66Z" fill="var(--c-store)" {...NUIT} />
    <path d="M44 106C44 90 52 80 62 76" {...TRAIT} stroke="var(--c-lampe)" strokeWidth={8} />
    <path d="M62 86 86 92M124 90 104 92" {...TRAIT} />
    <Yeux y={110} x={92} demiEcart={18} vers={[7, 1]} r={14.5} />
    <path d="M70 146Q94 158 116 140" {...TRAIT} />
  </g>
);

/** « Trait pour trait » : la langue sortie, appliqué. */
const CRAYON = (
  <g>
    <path d="M22 176C40 156 50 190 68 174S90 160 97 176" {...TRAIT} strokeWidth={9} />
    <g className="pj-dessine">
      <g transform="translate(98 177) rotate(23)">
        <path d="M-27-46 0 0 27-46Z" fill="var(--d-ambre)" {...NUIT} />
        <path d="M-10-17 0 0 10-17Z" fill="var(--c-nuit)" />
        <path d="M-27-46V-138H27V-46Q18-56 9-46 0-56-9-46-18-56-27-46Z" fill="var(--c-case-bleue)" {...NUIT} />
        <path d="M-14-60V-74M14-60V-74" {...TRAIT} stroke="var(--c-nuit)" strokeWidth={5} />
        <rect x="-29" y="-154" width="58" height="18" rx="4" fill="var(--c-argent)" {...NUIT} />
        <path d="M-25-154V-168Q-25-182-11-182H11Q25-182 25-168V-154Z" fill="var(--j-rose)" {...NUIT} />
        <Yeux x={0} y={-112} demiEcart={15} r={13} vers={[2, 6]} />
        <path d="M-12-86Q0-78 12-86" {...FIN} fill="none" />
        <path d="M0-82V-74Q5-66 11-74V-85Z" fill="var(--j-tomate)" {...FIN} />
      </g>
    </g>
  </g>
);

/** « Grand quiz » : le gros bouton rouge, coiffé de sa question, et les quatre réponses à ses pieds. */
const REPONSES = ["var(--c-case-bleue)", "var(--j-mandarine)", "var(--j-rose)", "var(--j-lagon)"];
const BUZZER = (
  <g className="pj-rit">
    <path d="M80 12C80-10 120-10 120 10 120 24 100 22 100 44" {...TRAIT} strokeWidth={20} />
    <path d="M80 12C80-10 120-10 120 10 120 24 100 22 100 44" {...TRAIT} stroke="var(--c-lampe)" strokeWidth={8} />
    <path d="M26 140H174L184 174Q186 184 176 184H24Q14 184 16 174Z" fill="var(--c-argent)" {...NUIT} />
    <path d="M42 130C42 74 66 48 100 48S158 74 158 130Z" fill="var(--j-tomate)" {...NUIT} />
    <path d="M59 98C62 84 69 75 78 70" {...TRAIT} stroke="var(--c-lampe)" strokeWidth={8} />
    <rect x="30" y="122" width="140" height="24" rx="12" fill="var(--c-trait)" {...NUIT} />
    {REPONSES.map((teinte, i) => <circle key={teinte} cx={49 + i * 34} cy="166" r="9.5" fill={teinte} {...FIN} />)}
    <Yeux y={90} vers={[0, -6]} r={15} />
    <path d="M88 112Q100 120 112 112" {...FIN} fill="none" />
  </g>
);

/** « Passager clandestin » : il voyage dans la valise, et vérifie que personne ne l’a vu. */
const VALISE = (
  <g className="pj-balance">
    <path d="M78 32V14Q78 4 88 4H114Q124 4 124 14V32" {...TRAIT} strokeWidth={13} />
    <path d="M30 112V70L168 58V112Z" fill="var(--c-nuit)" {...NUIT} />
    <Yeux y={90} vers={[7, 1]} r={16} />
    <path d="M22 66 26 44Q28 34 38 33L160 22Q171 21 173 31L178 52Z" fill="var(--c-store)" {...NUIT} />
    <rect x="22" y="108" width="156" height="76" rx="14" fill="var(--c-store)" {...NUIT} />
    <path d="M52 108V184M148 108V184" {...TRAIT} strokeWidth={17} />
    <path d="M52 110V182M148 110V182" {...TRAIT} stroke="var(--d-ambre)" strokeWidth={5} />
    <path d="M57 116Q50 98 62 98T71 116ZM129 116Q126 98 137 98T146 116Z" fill="var(--j-lagon)" {...FIN} />
    <circle cx="100" cy="148" r="17" fill="var(--c-lampe)" {...FIN} />
    <path d="M91 155 109 141M98 141H109V152" {...FIN} fill="none" />
  </g>
);

/** Un jeu que la roue ne connaît pas encore : une boîte qui ne dit rien. */
const BOITE = (
  <g className="pj-secoue">
    <path d="M34 84H166V170Q166 180 156 180H44Q34 180 34 170Z" fill="var(--c-case-bleue)" {...NUIT} />
    <rect x="22" y="56" width="156" height="32" rx="9" fill="var(--c-trait)" {...NUIT} />
    <path d="M100 56C84 20 48 30 58 48 64 58 84 58 100 56 116 58 136 58 142 48 152 30 116 20 100 56Z" fill="var(--c-store)" {...NUIT} />
    <Yeux y={122} />
    <path d="M84 152H116" {...TRAIT} />
  </g>
);

/** Couleur du quartier et personnage de chaque jeu : deux jeux n’ont jamais la même. */
const JEUX: Record<string, { teinte: string; dessin: ReactNode }> = {
  "ca-va-sauter": { teinte: "var(--j-tomate)", dessin: BOMBE },
  "roulette-a-tartes": { teinte: "var(--j-rose)", dessin: TARTE },
  "compte-juste": { teinte: "var(--c-argent)", dessin: BOCAL },
  "balade-mystere": { teinte: "var(--j-ciel)", dessin: GLOBE },
  "blind-test": { teinte: "var(--j-lagon)", dessin: DISQUE },
  "meme-pas-peur": { teinte: "var(--j-mandarine)", dessin: MEME },
  "tout-pour-ma-pomme": { teinte: "var(--j-pomme)", dessin: POMME },
  "trait-pour-trait": { teinte: "var(--j-lune)", dessin: CRAYON },
  "passager-clandestin": { teinte: "var(--c-case-bleue)", dessin: VALISE },
  "grand-quiz": { teinte: "var(--c-boutique)", dessin: BUZZER },
};

/** Les jeux qui ont leur personnage. Le plateau 3D en reçoit une copie : `npm run personnages` après chaque retouche. */
export const JEUX_DESSINES: readonly string[] = Object.keys(JEUX);

/** Couleur du quartier. */
export const teinteJeu = (id: string): string => JEUX[id]?.teinte ?? "var(--c-lampe)";

export function PersonnageJeu({ id }: { id: string }) {
  return <svg className="pj" viewBox="-6 -14 212 212" aria-hidden="true">{JEUX[id]?.dessin ?? BOITE}</svg>;
}

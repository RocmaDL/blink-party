// Trois images à mème dessinées pour le film : aucune n’imite un mème existant. Chacune tient dans un cadre de 600 × 450.
import type { ReactNode } from "react";
import { C, G, paupiere, T } from "./dessins";
import { borne } from "./temps";

export const ML = 600;
export const MH = 450;
export type IdMeme = "chat" | "hibou" | "escargot";
const N = { stroke: C.nuit, strokeWidth: 8, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** Un chat, un vase en morceaux, et un regard qui fuit. */
function Chat({ t }: { t: number }) {
  const r = Math.sin(t * 1.9) > -0.35 ? -13 : 9, queue = 14 * Math.sin(t * 3.1);
  return (
    <>
      <rect width={ML} height={MH} fill="#F2B8A0" /><rect y={196} width={ML} height={254} fill="#B86B4B" /><path d="M0 196H600" {...N} />
      <path d="M400 34h140v104H400z" fill="#9AD0F5" {...N} /><path d="M470 34v104M400 86h140" {...N} strokeWidth={6} />
      {/* Le vase cassé, l’eau et la fleur. */}
      <g transform="translate(8 -130) scale(1.02)">
      <path d="M350 392Q380 362 470 368 566 366 580 394 560 422 460 418 360 422 350 392Z" fill="#8FC7F2" />
      <path d="M392 382l14-66 30 22 20-30 18 36 34-12 6 50z" fill="#3E9C8F" {...N} /><path d="M528 350l34 8-12 34-32-10z" fill="#3E9C8F" {...N} />
      <path d="M430 398Q490 372 548 402" fill="none" stroke="#2C7A4B" strokeWidth={9} strokeLinecap="round" /><G x={556} y={404}>{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx={0} cy={-18} rx={11} ry={15} fill={C.rose} {...N} strokeWidth={5} transform={`rotate(${a})`} />)}<circle r={9} fill={C.lampe} {...N} strokeWidth={5} /></G></g>
      <path d={`M306 372Q${362 + queue} 360 ${338 + queue} 236`} fill="none" stroke={C.nuit} strokeWidth={42} strokeLinecap="round" /><path d={`M306 372Q${362 + queue} 360 ${338 + queue} 236`} fill="none" stroke="#8C97D6" strokeWidth={27} strokeLinecap="round" />
      <path d="M130 402Q112 250 206 232 312 246 300 402Z" fill="#8C97D6" {...N} /><path d="M172 402v-52M252 402v-52" {...N} strokeWidth={6} />
      <path d="M116 108L110 20 172 64H252L314 20 308 108Q332 236 212 242 92 236 116 108Z" fill="#8C97D6" {...N} />
      {[[166, 128], [258, 128]].map(([x, y]) => <g key={x}><circle cx={x} cy={y} r={34} fill={C.lampe} {...N} strokeWidth={7} /><circle cx={x! + r} cy={y! - 4} r={15} fill={C.nuit} /></g>)}
      <path d="M200 176h24l-12 13z" fill={C.rose} {...N} strokeWidth={5} /><path d="M192 208Q212 196 232 208" fill="none" {...N} strokeWidth={6} /><path d="M96 168l-46-8M98 190l-46 8M328 168l46-8M326 190l46 8" {...N} strokeWidth={5} />
    </>
  );
}
/** Un hibou qui a bu trop de café : il vibre. */
function Hibou({ t }: { t: number }) {
  const v = 2.6 * Math.sin(t * 41), w = 2.2 * Math.sin(t * 37 + 1);
  return (
    <>
      <rect width={ML} height={MH} fill="#3F7F78" /><rect y={352} width={ML} height={98} fill="#C98A56" /><path d="M0 352H600" {...N} />
      <G x={300 + v} y={214 + w}>
        <path d="M-134 150Q-158-70-116-116L-128-176-52-138H52L128-176 116-116Q158-70 134 150Z" fill="#A9633F" {...N} /><path d="M-70 150Q-80 60 0 52 80 60 70 150Z" fill="#E7B48A" {...N} strokeWidth={6} />
        {[-60, 60].map((x) => <g key={x}><circle cx={x} cy={-52} r={62} fill={C.lampe} {...N} /><circle cx={x + v} cy={-52 + w} r={13} fill={C.nuit} />{[-2.5, -1.9, 0.3, 0.9, 2.2].map((a) => <path key={a} d={`M${x + 58 * Math.cos(a)} ${-52 + 58 * Math.sin(a)}L${x + 38 * Math.cos(a + 0.12)} ${-52 + 38 * Math.sin(a + 0.12)}`} stroke={C.store} strokeWidth={4} strokeLinecap="round" />)}</g>)}
        <path d="M-17-18H17L0 18Z" fill={C.mandarine} {...N} strokeWidth={6} />
      </G>
      {[70, 462].map((x, i) => <G key={x} x={x} y={318 - (i ? 0 : 6)}><path d="M0 0H76V70Q76 82 64 82H12Q0 82 0 70Z" fill={C.lampe} {...N} strokeWidth={7} /><path d="M76 18q30 0 26 24-4 20-26 18" fill="none" {...N} strokeWidth={7} /><path d={`M22-14q-12-14 0-28M50-14q-12-14 0-28`} fill="none" stroke={C.lampe} strokeWidth={6} strokeLinecap="round" transform={`translate(${3 * Math.sin(t * 5 + i)} 0)`} /></G>)}
    </>
  );
}
/** Un escargot de course, à fond (à sa façon). */
function Escargot({ t }: { t: number }) {
  const x = ((t * 9) % 60) - 10, d = (t * 260) % 200;
  return (
    <>
      <rect width={ML} height={MH} fill="#9AD0F5" /><path d="M0 170Q160 110 320 160T600 134V270H0Z" fill="#4FA66A" {...N} /><rect y={236} width={ML} height={214} fill="#5B6072" /><path d="M0 236H600" {...N} />
      <path d="M-40 392H640" stroke={C.lampe} strokeWidth={10} strokeDasharray="60 44" />
      {[90, 136, 182].map((y, i) => <path key={y} d={`M${20 + ((i * 60 + 200 - d) % 120)} ${y}h${70 - i * 12}`} stroke={C.lampe} strokeWidth={9} strokeLinecap="round" />)}
      <G x={x + 40} y={-86}>
        <path d="M108 352Q100 318 160 316H352Q376 236 420 226 470 224 462 276 452 352 384 352Z" fill="#E7B48A" {...N} />
        <circle cx={242} cy={244} r={92} fill={C.lilas} {...N} /><path d="M242 244q0-26 26-24 34 6 28 44-10 44-60 40-56-10-50-68 12-54 70-54" fill="none" {...N} />
        <path d="M420 230l-10-62M446 230l18-60" {...N} strokeWidth={15} /><path d="M420 230l-10-62M446 230l18-60" stroke="#E7B48A" strokeWidth={6} />{[[410, 160], [464, 162]].map(([a, b]) => <g key={a}><circle cx={a} cy={b} r={19} fill={C.lampe} {...N} strokeWidth={6} /><circle cx={a! + 6} cy={b} r={7} fill={C.nuit} /></g>)}
        <path d="M400 262Q430 200 474 262L488 272H396Z" fill={C.store} {...N} strokeWidth={7} /><path d="M424 312q18 12 32-4" fill="none" {...N} strokeWidth={6} />
      </G>
    </>
  );
}
const IMAGES = { chat: Chat, hibou: Hibou, escargot: Escargot };

/** L’image au haut en arc et son texte en bas, écrit comme dans le jeu : clair, bordé de nuit. `lignes` : une ou deux, hautes de `corps`. `cadre` : le papier autour. */
export function Meme({ id, cle, t, l, x = 0, y = 0, rot = 0, e = 1, lignes = [], corps = 84, op = 1, cadre = C.papier, trace = 12, children }: { id: IdMeme; cle: string; t: number; l: number; x?: number; y?: number; rot?: number; e?: number; lignes?: readonly string[]; corps?: number; op?: number; cadre?: string; trace?: number; children?: ReactNode }) {
  const Dessin = IMAGES[id];
  return (
    <G x={x} y={y} e={(l / ML) * e} rot={rot} op={op}>
      <path d={paupiere(ML + trace * 2, MH + trace * 2, 46, 20 + trace)} transform={`translate(${-ML / 2 - trace} ${-MH / 2 - trace})`} fill={cadre} />
      <clipPath id={`meme-${cle}`}><path d={paupiere(ML, MH, 44, 20)} /></clipPath>
      <G x={-ML / 2} y={-MH / 2}><g clipPath={`url(#meme-${cle})`}><Dessin t={t} /></g></G>
      {children}
      {lignes.map((s, i) => s && <T key={i} y={MH / 2 - 34 - (lignes.length - 1 - i) * corps} taille={corps} police="texte" couleur={C.lampe} contour={corps * 0.14} teinteContour={C.nuit} max={ML - 44}>{s}</T>)}
    </G>
  );
}
/** La place du texte, bordée deux fois pour se voir sur toute image : en pointillés tant qu’elle attend, d’un trait plein à la couleur de qui y écrit. */
export const Zone = ({ op = 1, couleur }: { op?: number; couleur?: string }) => <g opacity={borne(op)}>{([[C.nuit, 13], [couleur ?? C.lampe, 7]] as const).map(([s, l], i) => <rect key={i} x={-278} y={30} width={556} height={182} rx={22} fill="none" stroke={s} strokeWidth={l} strokeDasharray={i && !couleur ? "26 17" : undefined} />)}</g>;

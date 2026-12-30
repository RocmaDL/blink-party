// « Ça va sauter ». Une patate chaude à l’échelle de la fin du monde : la bombe passe, s’échauffe, tout se fige, une boule de feu avale
// l’écran, et la bête de fumée du jeu en sort, la gueule ouverte. Rien de réel, tout de dessiné : les joueurs s’en amusent.
import type { ComponentProps, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Goulot, Trefle } from "../../../apps/web/src/mini-jeux/ca-va-sauter/bombe";
import { bouffees, TeleBrasier, TeleEnfer } from "../../../apps/web/src/mini-jeux/ca-va-sauter/explosion";
import { tailleDesLettres } from "../../../apps/web/src/mini-jeux/ca-va-sauter/logique";
import type { Definition, Montage } from "../moteur/temps";
import { alea, av, borne, COURBES, flotte, mele, ressort, sauts } from "../moteur/temps";
import { Bloc, C, Ciel, cligne, Clin, Colline, Confettis, Eclats, G, H, jeton, Main, melange, Onde, type Perso, Pion, SOL, T, TEINTE, Telephone, Titre, TROUPE, vers } from "../moteur/dessins";
import { Bombe, Coeur, type Palier } from "../moteur/accessoires";
import { Clavier, doigtFrappe, Ecran, frappe, MotBombe, surTelephone } from "../moteur/ecrans";

// Ni la rouge ni l’orange de la troupe : elles se perdraient sur ce sol, qui finit rouge.
const [HERO, , SAMIR, , CAILLOU, , TOM, FUSEE] = TROUPE;
const RONDE = [TOM, SAMIR, FUSEE, CAILLOU, HERO];
const LETTRES = "CHA", MOT = "CHAPEAU", ORANGE = jeton("--c-cueillette");

/** Les calques de l’explosion du jeu, du fond vers l’avant, dans leur repère de 1920 × 1080. */
const calques = (n: ReactNode): string[] => [...renderToStaticMarkup(n).matchAll(/<svg[^>]*>([\s\S]*?)<\/svg>/g)].map((c) => c[1]!);
const [FEU, COLONNE, BETE, FLAMMES, BRAISES, FUMEE] = calques(<TeleEnfer />), BOULES = calques(<TeleBrasier />);

function instants(m: Montage) {
  const chute = m.mot(1, "bombe") - 0.45, passe = m.mot(1, "passe") - 0.1, ecran = m.v(2).a - 0.25;
  const ecris = m.mot(2, "écris") - 0.05, lettres = m.mot(2, "lettres"), envoi = m.mot(2, "elle passe") - 0.1;
  const vie = m.v(3).a - 0.2, vite = m.mot(3, "Et plus") - 0.05, fige = m.v(3).b + 0.2, souffle = fige + 0.42, fin = m.v(4).a - 0.3;
  return { chute, passe, ecran, ecris, lettres, envoi, vie, vite, fige, souffle, fin };
}

/** Les deux collines du jeu. `chaleur`, de 0 à 1 : derrière, le corail monte, puis le rouge prend tout. `sol` : le sommet de celle de devant, qui cache le pied de `children`. */
function Decor({ t, sol = 560, chaleur = 0, children }: { t: number; sol?: number; chaleur?: number; children?: ReactNode }) {
  return (
    <>
      <Ciel />
      <Colline t={t} y={sol - 220} courbe={120} fond={melange(SOL.pale, SOL.vif, 0.45)} />
      {([[C.store, 0.06], [C.tomate, 0.48]] as const).map(([fond, de]) => chaleur > de && <Colline key={fond} t={t} y={sol + 80 - 880 * borne((chaleur - de) / 0.42)} courbe={120} fond={fond} />)}
      {children}
      <Colline t={t} y={sol} />
    </>
  );
}
/** La bombe, ses lettres à la taille du jeu. */
const LaBombe = ({ lettres, ...p }: ComponentProps<typeof Bombe> & { lettres: string }) => <Bombe {...p} lettres={lettres} corps={tailleDesLettres(lettres)} />;
/** Le haut d’une tête : la bombe s’y pose, à `ASSISE` fois sa taille au-dessus. */
const HAUT: Partial<Record<Perso["astre"], number>> = { comete: 18, croissant: 14, nuage: 29, caillou: 20, fusee: 10 }, ASSISE = 0.45;
const tete = (p: Perso, pied: number, taille: number): number => pied - ((102 - HAUT[p.astre]!) * taille) / 120;

function Passe({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), xs = [190, 415, 640, 865, 1090], ordre = [2, 3, 4, 1, 0, 3], pas = (k.ecran - k.passe) / 4.6;
  const points = ordre.map((i, j) => ({ t: j && k.passe + j * pas, x: xs[i]!, y: tete(RONDE[i]!, 668, 204) }));
  const s = sauts(t, points, pas * 0.72, 90), tombe = av(t, k.chute, 0.6, "sol"), chez = points.findLast((p) => t >= p.t - 0.05)!.x;
  const touche = points.findLast((p) => t >= p.t)?.t ?? 0, recu = t > k.chute + 0.3 ? 0.13 * Math.exp(-8 * Math.max(0, t - Math.max(touche, k.chute + 0.3))) : 0;
  const by = mele(-260, s.y - ASSISE * 290, tombe) - s.haut + recu * 90;
  return (
    <>
      <Decor t={t} />
      <Eclats t={t} a={k.chute + 0.24} x={640} y={490} r={230} n={12} />
      {RONDE.map((p, i) => { const x = xs[i]!, moi = Math.abs(chez - x) < 5 && t > k.chute + 0.2; return <Pion key={i} {...p} x={x} y={668} taille={204} ecrase={(moi ? 1 - recu * 2.2 : 1) + (t < k.chute ? 0 : 0.02 * Math.sin(t * 9 + i))} regard={vers(x, 590, s.x, by)} humeur={moi ? "surpris" : undefined} clin={cligne(t, i)} />; })}
      {t > k.chute - 0.05 && <LaBombe x={s.x} y={by} taille={290} t={t} lettres={["TRI", "OIR", "LON", "MEN", "GEU"][points.filter((p) => p.t <= t).length % 5]!} angle={s.sens > 0 ? 90 : 270} rot={(s.haut / 90) * 10 * s.sens} ey={1 - recu} ex={1 + recu * 0.7} />}
      {/* Devant la bombe : elle tombe derrière le titre, qui reste lisible. */}
      <Titre t={t} a={0.3} tenue={2.5} y={122} taille={120}>Ça va sauter</Titre>
    </>
  );
}

const TEL = { x: 1010, y: 364, h: 700, rot: 0 }, MOI = 500, SUIVANT = 172;
function ChezMoi({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), arrive = av(t, k.ecran + 0.05, 0.5, "rebond"), f = frappe(t, MOT, k.ecris + 0.35, k.envoi - 0.45, k.envoi);
  const part = av(t, k.envoi + 0.3, 0.55, "recul"), monte = av(t, k.ecran + 0.15, 0.55, "rebond"), brille = Math.exp(-3 * Math.abs(t - k.lettres - 0.25));
  const tel = { ...TEL, y: mele(1300, TEL.y, monte) }, d = surTelephone(doigtFrappe(f), tel), main = av(t, k.ecris - 0.25, 0.45, "sortie");
  const bx = mele(mele(760, MOI, arrive), SUIVANT, part), by = mele(tete(HERO, 590, 224) - ASSISE * 360, tete(TOM, 642, 184) - ASSISE * 262, part) - 60 * Math.sin(Math.PI * arrive) - 150 * Math.sin(Math.PI * borne(part)), recu = t > k.envoi + 0.8 ? Math.exp(-6 * (t - k.envoi - 0.8)) : 0;
  const ouf = t > k.envoi + 0.55, trouve = f.ecrit.includes(LETTRES), passe = part > 0.75, curseur = Math.sin(t * 6) > -0.3;
  return (
    <>
      <Decor t={t} />
      <Pion {...TOM} x={SUIVANT} y={642} taille={184} ecrase={1 - 0.22 * recu} regard={vers(SUIVANT, 600, bx, by)} humeur={t > k.envoi + 0.3 ? "surpris" : undefined} clin={cligne(t, 8)} />
      <Pion {...HERO} x={MOI} y={590} taille={224} ecrase={1 - 0.16 * Math.exp(-7 * Math.abs(t - k.ecran - 0.5)) + (ouf ? 0.05 * Math.sin((t - k.envoi) * 6) : 0)} regard={ouf ? [-1, -0.2] : t < k.ecris ? [0, -1] : [1, -0.3]} humeur={t > k.envoi + 1.2 ? "malin" : undefined} clin={ouf ? 0.75 * av(t, k.envoi + 0.55, 0.2) * (1 - av(t, k.envoi + 1, 0.2)) : cligne(t, 4)} />
      <LaBombe x={bx} y={by} taille={mele(360, 262, part)} t={t} angle={part > 0 && part < 0.98 ? 270 : 180} lettres={passe ? "TRI" : LETTRES} rouge={0.12} rot={-16 * Math.sin(Math.PI * borne(part))} ex={1 + 0.06 * brille} ey={1 + 0.06 * brille} />
      {/* Le mot s’écrit aussi à la télé, sur sa carte blanche. Accepté, il gonfle, et la carte se ferme comme un œil. */}
      <Bloc x={MOI} y={626} l={452} h={100} arc={13} e={1 + 0.1 * av(t, k.envoi, 0.12)} ey={1 - av(t, k.envoi + 0.12, 0.2, "entree")}>
        {f.ecrit ? <MotBombe x={0} y={27} taille={74} mot={f.ecrit} lettres={LETTRES} max={410} fond={TEINTE[HERO.couleur]} /> : curseur && <rect x={-3} y={-22} width={6} height={50} rx={3} fill={C.encre} />}
      </Bloc>
      <Telephone id="sauter" {...tel}>
        {/* La feuille est la bombe : tant qu’elle est ici, sa mèche brûle en haut de l’arc. Partie, le clavier s’éteint. */}
        <Ecran perso={HERO} titre={passe ? "" : undefined} haut={70} pion={false} derriere={
          <>
            {passe ? <Bloc x={134} y={30} l={244} h={60} arc={8} coin={20} fond={TEINTE[TOM.couleur]}><Pion {...TOM} x={-86} y={20} taille={54} ombre={false} regard={[1, 0.4]} /><T x={-48} y={-6} taille={17} police="texte" ancre="g">Au tour de</T><T x={-48} y={19} taille={25} ancre="g">Tom</T></Bloc>
              : <g className={`bombe-0-${Math.round(Math.sin(t * 13) * 80)}`}><svg x={169} y={13} width={57} height={66} viewBox="150 -44 120 140" strokeLinecap="round" strokeLinejoin="round"><Goulot /></svg></g>}
            <Pion {...HERO} x={300} y={74} taille={72} ombre={false} regard={passe ? [-1, 0] : [-0.2, 0.9]} humeur={trouve ? "malin" : undefined} clin={cligne(t, 4)} />
          </>
        }>
          {!passe && <path d="M0 104A195 34 0 0 1 390 104A195 30 0 0 0 0 104Z" fill={C.encre} />}
          <G x={195} y={196} e={1 + 0.1 * brille}><T y={47} taille={132}>{passe ? "TRI" : LETTRES}</T></G>
          {passe ? <T x={195} y={392} taille={28}>CHAPEAU passe.</T>
            : f.ecrit ? <MotBombe x={195} y={362} taille={54} mot={f.ecrit} lettres={LETTRES} fond={TEINTE[HERO.couleur]} />
            : <>{curseur && <rect x={116} y={329} width={4} height={28} rx={2} fill={C.encre} />}<T x={203} y={350} taille={26} police="texte4">Tape ton mot</T></>}
          <G op={passe ? 0.35 : 1}><Clavier perso={HERO} appui={f.appui} pret={!passe && f.ecrit.length === MOT.length} /></G>
        </Ecran>
      </Telephone>
      <Onde t={t} a={k.envoi} x={surTelephone([195, 802], tel)[0]} y={surTelephone([195, 802], tel)[1]} r={150} />
      {main > 0 && <Main x={d[0]} y={d[1] + (1 - main) * 420 + av(t, k.envoi + 0.35, 0.4, "entree") * 420} appui={f.pose} e={0.86} />}
    </>
  );
}

const PLACES = [240, 507, 773, 1040], TABLE = [HERO, TOM, SAMIR, CAILLOU];
/** Les passages avant l’explosion, de plus en plus vite. `porteur` : celui chez qui elle saute, jamais l’héroïne. */
function ronde(m: Montage) {
  const k = instants(m), ou = (i: number) => ({ x: PLACES[i]!, y: tete(TABLE[i]!, 552, 200) }), points = [{ t: 0, ...ou(1) }], chez = [1], ordre = [2, 3, 1, 0, 2, 1, 3, 0, 1, 3, 2, 0, 1, 2, 3, 1, 2, 0, 3, 1, 2];
  let p = 0.66, u = k.vie + 0.85;
  for (const i of ordre) { if (u + p > k.fige - 0.05) break; points.push({ t: u + p, ...ou(i) }); chez.push(i); u += p; p = Math.max(0.17, p * (u > k.vite ? 0.84 : 1)); }
  if (chez[chez.length - 1] === 0) { points.pop(); chez.pop(); }
  return { points, porteur: chez[chez.length - 1]! };
}
/** Un missile du jeu, posé sur sa flamme. `feu` : elle s’allume. */
const Missile = ({ t, feu }: { t: number; feu: boolean }) => (
  <g strokeWidth={13} strokeLinejoin="round" stroke={C.nuit}>
    {feu && <path d="M-30-150Q-44-60 0 20 44-60 30-150Z" fill={ORANGE} transform={`translate(0 -150) scale(1 ${(1.1 + 0.2 * Math.sin(t * 17)).toFixed(2)}) translate(0 150)`} />}
    <path d="M0-520C34-484 44-446 44-404V-200L74-140H-74L-44-200V-404C-44-446-34-484 0-520Z" fill={C.lampe} />
    <Trefle y={-316} taille={0.8} />
  </g>
);
function Panique({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), xs = PLACES, { points } = ronde(m), tt = Math.min(t, k.fige), fige = t >= k.fige;
  const suite = points.find((q) => q.t > t), pas = suite ? Math.min(0.42, (suite.t - (points.findLast((q) => q.t <= t)?.t ?? 0)) * 0.85) : 0.3;
  const s = sauts(tt, points, Math.max(0.12, pas), 70), chaleur = av(tt, k.vite, k.fige - k.vite, "lin"), palier: Palier = chaleur < 0.08 ? "calme" : chaleur < 0.35 ? "inquiet" : chaleur < 0.7 ? "alerte" : "panique";
  const chez = points.findLast((q) => tt >= q.t - 0.04)!.x, gros = 1 + 0.2 * chaleur + 0.03 * Math.sin(tt * 14), bx = s.x, by = s.y - ASSISE * 300 * gros - s.haut;
  const lettres = ["TRI", "OIR", "LON", "GEU", "MEN"][points.filter((q) => q.t <= tt).length % 5]!, coeurs = 1 - av(tt, k.vite + 0.4, 0.4);
  return (
    // L’image figée : une seule fois, en négatif, sans rien qui clignote.
    <g filter={fige ? "url(#negatif)" : undefined}>
      {fige && <filter id="negatif" colorInterpolationFilters="sRGB"><feColorMatrix values="-1 0 0 0 1 0 -1 0 0 1 0 0 -1 0 1 0 0 0 1 0" /></filter>}
      <G x={2 * chaleur * Math.sin(tt * 61)} y={1.5 * chaleur * Math.cos(tt * 53)} e={1.01}>
        <Decor t={tt} sol={466} chaleur={chaleur}>
          {/* Rouge sur rouge, elle se perdrait : une ombre la suit, comme dans le jeu. */}
          <circle cx={bx} cy={by} r={280 * COURBES.douce(borne((chaleur - 0.35) / 0.35))} fill={C.encre} opacity={0.18} />
          {[373, 906].map((x, i) => { const a = k.vite + 0.35 + i * 0.36, v = borne((tt - a - 0.9) / 1.6); return tt > a && <G key={x} x={x} y={mele(800, 610, av(tt, a, 0.8, "sortie")) - COURBES.entree(v) * 1300} e={0.44}><Missile t={tt} feu={v > 0} /></G>; })}
        </Decor>
      </G>
      {TABLE.map((q, i) => { const x = xs[i]!, moi = Math.abs(chez - x) < 5; return (
        <G key={i}>
          <Pion {...q} x={x} y={552} taille={200} ecrase={1 + (moi ? -0.12 : 0) + 0.02 * chaleur * Math.sin(tt * 14 + i)} regard={vers(x, 500, bx, by)} humeur={moi || chaleur > 0.45 ? "surpris" : undefined} clin={chaleur > 0.3 ? 0 : cligne(tt, i)} />
          {/* Une vie, une seule. */}
          <G x={x} y={626} e={av(tt, k.vie + 0.1 + i * 0.09, 0.5, "rebond")} op={coeurs}><Bloc l={150} h={104} arc={12}><Coeur y={5} taille={78 * (1 + 0.24 * Math.exp(-5 * Math.abs(tt - m.mot(3, "seule") - 0.1)))} rot={flotte(tt, i) * 4} /></Bloc></G>
        </G>
      ); })}
      <LaBombe x={bx} y={by} taille={300 * gros} t={tt} angle={s.sens > 0 ? 90 : 270} palier={palier} rouge={chaleur} lettres={lettres} rot={(s.haut / 70) * 9 * s.sens + Math.sin(tt * 19) * 2.5 * chaleur} />
    </g>
  );
}

/** Un calque du jeu, étiré de (ex, ey) autour d’un point de son repère. */
const Calque = ({ svg, x = 960, y = 540, dy = 0, ex = 1, ey = ex, op = 1 }: { svg: string; x?: number; y?: number; dy?: number; ex?: number; ey?: number; op?: number }) => <g transform={`translate(${x} ${(y + dy).toFixed(1)}) scale(${ex.toFixed(3)} ${ey.toFixed(3)}) translate(${-x} ${-y})`} opacity={op} dangerouslySetInnerHTML={{ __html: svg }} />;
/** La bête, ses yeux et sa gueule plus ou moins ouverts. */
const bete = (yeux: number, gueule: number): string => BETE!
  .replace('class="cvs-tele-bete__yeux"', `transform="translate(960 286) scale(1 ${yeux.toFixed(3)}) translate(-960 -286)"`)
  .replace('class="cvs-tele-bete__gueule"', `transform="translate(960 560) scale(${mele(0.8, 1, gueule).toFixed(3)} ${gueule.toFixed(3)}) translate(-960 -560)"`);

/** Celle du jeu, dans le même ordre, en plus court : un blanc, la boule de feu, la fumée noire, puis la bête dans les flammes. Du blanc
 *  au noir, la lumière ne fait que descendre : un seul éclair. */
function Explosion({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), u = t - k.souffle, parti = av(t, k.fin - 0.25, 0.9, "douce"), { porteur } = ronde(m), foyer = PLACES[porteur]!;
  // Il part sur le côté, toujours : jamais devant le mot.
  const surgit = av(t, k.souffle + 0.2, 0.5), rugit = ressort(t, k.souffle + 0.5, 6, 1.5), secoue = 20 * Math.exp(-2 * u), flambe = (v: number, graine: number) => 1.15 + 0.22 * Math.sin(u * v + graine);
  const q = u * 0.95, sens = foyer < 640 ? -1 : 1, lui = { x: mele(foyer, 640 + sens * 480, COURBES.sortie(borne(q / 0.8))), y: 690 - 1080 * q + 620 * q * q, rot: q * 560 * sens };
  return (
    <G x={secoue * Math.sin(u * 20)} y={secoue * 0.7 * Math.cos(u * 17)}>
      <G e={2 / 3}>
        <Calque svg={FEU!} /><Calque svg={COLONNE!} y={1080} ex={1.1} ey={1} />
        {/* Des gravats de papier, derrière la bête : jamais sur sa tête, ni sur le mot. */}
        {Array.from({ length: 14 }, (_, i) => { const v = u - 0.3, sens = i % 2 ? 1 : -1, x = 960 + sens * (300 + (700 + 500 * alea(i, 5)) * v), y = 900 - (900 + 500 * alea(i, 3)) * v + 900 * v * v, r = 24 + 22 * alea(i, 7); return v < 0 || y > 1140 ? null : <path key={i} d={`M${-r} ${-r * 0.3}L${-r * 0.2} ${-r}L${r} ${-r * 0.5}L${r * 0.7} ${r * 0.8}L${-r * 0.6} ${r * 0.9}Z`} fill={i % 3 ? C.rue : ORANGE} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(v * 400 * (alea(i, 8) - 0.5)).toFixed(1)})`} />; })}
        <Calque svg={bete(av(t, k.souffle + 0.43, 0.16), rugit * (1 + 0.04 * Math.sin(u * 15)))} dy={mele(420, 10, surgit) + 160 * parti} ex={mele(0.62, 1, surgit) + 0.05 * borne(u - 0.8)} />
        <Calque svg={FLAMMES!} y={1004} ex={1} ey={flambe(7.3, 0)} /><Calque svg={BRAISES!} y={1004} ex={1} ey={flambe(10.8, 2)} />
        <Calque svg={FUMEE!} dy={-50} />
      </G>
      {rugit > 0.05 && <G x={640} y={390} e={rugit}><T y={52} taille={148} contour={12} teinteContour={C.lampe}>{"Boum !"}</T></G>}
      {/* Elle saute chez un seul joueur : il s’envole, les autres se baissent, puis bondissent de joie. */}
      {TABLE.map((p, i) => {
        if (i === porteur) return lui.y > H + 120 ? null : <Pion key={i} {...p} x={lui.x} y={lui.y} taille={200} rot={lui.rot} ombre={false} humeur="surpris" regard={[Math.sin(u * 9), Math.cos(u * 9)]} />;
        const x = PLACES[i]! + (PLACES[i]! < 640 ? -40 : 40) * av(t, k.souffle, 0.5), peur = Math.exp(-1.1 * u), joie = av(t, k.souffle + 0.7, 0.2);
        return <Pion key={i} {...p} x={x} y={694} taille={200} ecrase={1 - 0.3 * peur} rot={(x < 640 ? -20 : 20) * peur} haut={70 * joie * Math.abs(Math.sin(u * 7 + i))} ombre={false} regard={vers(x, 600, lui.x, lui.y - 90)} humeur={joie > 0.5 ? undefined : "surpris"} />;
      })}
      <G e={2 / 3} op={1 - av(t, k.souffle + 0.4, 0.2, "lin")}>
        <rect x={-320} y={-320} width={2560} height={1720} fill={C.lampe} opacity={(1 - av(t, k.souffle + 0.14, 0.2, "lin")).toFixed(2)} />
        {BOULES.map((svg, i) => { const q = av(t, k.souffle + 0.02 + i * 0.05, 0.28); return q > 0 && <G key={i} x={mele(foyer * 1.5 - 960, 0, q)} y={mele(-120, 0, q)}><Calque svg={svg} ex={1.65 * q} /></G>; })}
      </G>
    </G>
  );
}

/** Un par un, les autres tombent : la bombe revient chez chacun. Elle, debout. */
function chutes(m: Montage) { const k = instants(m), a1 = k.fin + 0.62, a2 = a1 + 0.55; return { a1, a2, gagne: Math.max(m.mot(4, "gagne"), a2 + 0.3) }; }
const NUAGE = bouffees(0, 0, 118, 84, 9, 4);
/** Couché, un pion repose sur son flanc : à quelle hauteur, selon sa largeur. */
const COUCHE: Partial<Record<Perso["astre"], number>> = { croissant: 656, nuage: 612, caillou: 632 };
function Debout({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), { a1, a2, gagne } = chutes(m), { porteur } = ronde(m), hop = t > gagne ? Math.abs(Math.sin((t - gagne) * 6)) * 70 : 0, entre = av(t, k.fin, 0.35, "sortie");
  const autres = [porteur, ...[1, 2, 3].filter((i) => i !== porteur)], places = [92, 340, 1040], tombe = [k.fin - 1, a1, a2], cible = t < a1 ? 1 : 2, saute = av(t, a1 + 0.12, 0.3, "douce");
  const bx = t < a1 + 0.1 ? places[1]! : mele(places[1]!, places[2]!, saute), by = tete(TABLE[autres[cible]!]!, 690, 200) - ASSISE * 250 - (t < a1 + 0.1 ? 0 : 150 * Math.sin(Math.PI * saute)) + 4 * Math.sin(t * 15);
  return (
    // Une colline monte et recouvre le feu : pas de fondu, donc pas d’image en double.
    <g clipPath={entre < 1 ? "url(#monte)" : undefined}>
      {entre < 1 && <clipPath id="monte"><path d={`M-20 ${mele(860, 60, entre)}Q640 ${mele(620, -180, entre)} 1300 ${mele(860, 60, entre)}V740H-20Z`} /></clipPath>}
      <Decor t={t} />
      <Confettis t={t} a={gagne - 0.1} n={60} duree={1.8} />
      {autres.map((q, i) => { const x = places[i]!, c = av(t, tombe[i]!, 0.35, "sol"), saute = t > tombe[i]!, v = (t - tombe[i]!) / 0.6; return (
        <G key={i}>
          <Pion {...TABLE[q]!} x={x} y={mele(690, COUCHE[TABLE[q]!.astre]!, c)} taille={mele(200, 184, c)} rot={82 * c} suie={saute} ombre={c < 0.5} humeur="surpris" regard={c > 0.5 ? [0.5, -0.8] : vers(x, 600, bx, by)} />
          {/* Une bouffée de fumée, sans éclair, puis un filet qui monte. */}
          {saute && v < 1 && <path d={NUAGE} fill={C.encre} opacity={(1 - v * v).toFixed(2)} transform={`translate(${x} ${(590 - 40 * v).toFixed(1)}) scale(${(0.7 + 0.5 * COURBES.sortie(v)).toFixed(2)})`} />}
          {c > 0.9 && [0, 1, 2].map((j) => { const v = (t * 0.7 + j / 3 + i * 0.2) % 1; return <circle key={j} cx={x + Math.sin(v * 5 + i) * 14} cy={600 - v * 120} r={9 + 14 * v} fill={C.encre} opacity={(0.3 * (1 - v)).toFixed(2)} />; })}
        </G>
      ); })}
      {t < a2 && <LaBombe x={bx} y={by} taille={250} t={t} angle={180} palier="panique" rouge={0.7} lettres={cible === 1 ? "MEN" : "TRI"} />}
      <Pion {...HERO} x={690} y={680} taille={mele(200, 420, av(t, a2, 0.45, "rebond"))} haut={hop} ecrase={1 + hop / 480 - (hop < 4 && t > gagne ? 0.08 : 0)} regard={t < a2 ? vers(690, 580, bx, by) : t < gagne - 0.1 ? [-1, 0] : [0, -0.8]} humeur={t < a2 ? "surpris" : t > gagne ? "clin" : undefined} clin={cligne(t, 3)} />
    </g>
  );
}

export const caVaSauter: Definition = {
  id: "ca-va-sauter",
  sol: "peche",
  voix: [1, 2, 3, 4].map((n) => `film.ca-va-sauter.${n}`),
  pauses: { 1: 0.5, 2: 0.7, 3: 2.35 },
  queue: 1.5,
  musique: { fichier: "couche_tension.ogg", gain: -11 },
  scene: (t, m) => {
    const k = instants(m);
    return (
      <>
        {t < k.ecran ? <Passe t={t} m={m} /> : t < k.vie ? <ChezMoi t={t} m={m} /> : t < k.souffle ? <Panique t={t} m={m} /> : <Explosion t={t} m={m} />}
        {t >= k.fin && <Debout t={t} m={m} />}
        <Clin t={t} a={k.ecran} /><Clin t={t} a={k.vie} />
      </>
    );
  },
  sons: (m) => {
    const k = instants(m), pas = (k.ecran - k.passe) / 4.6, f = frappe(0, MOT, k.ecris + 0.35, k.envoi - 0.45, k.envoi), tics: { t: number; son: string; gain: number }[] = [];
    let u = k.vie + 0.85, p = 0.66;
    while (u + p < k.fige - 0.05) { u += p; tics.push({ t: u, son: tics.length % 2 ? "bombe_tac" : "bombe_tic", gain: -5 }); p = Math.max(0.17, p * (u > k.vite ? 0.84 : 1)); }
    return [
      { t: k.chute + 0.2, son: "fumee_pouf", gain: -7 }, ...[1, 2, 3, 4].map((i) => ({ t: k.passe + i * pas, son: `saut_case_${i}`, gain: -5 })),
      { t: k.ecran - 0.12, son: "transition", gain: -6 }, ...f.instants.slice(0, -1).map((t, i) => ({ t, son: "clic", gain: -5, vitesse: 1 + (i % 3) * 0.06 })), { t: k.envoi, son: "pret", gain: -4 }, { t: k.envoi + 0.3, son: "saut_case", gain: -5 },
      { t: k.vie - 0.12, son: "transition", gain: -6 }, ...tics, { t: k.vite + 0.2, son: "bombe_geiger", gain: -12, duree: k.fige - k.vite - 0.2 }, { t: (k.vite + k.fige) / 2, son: "bombe_alarme", gain: -13, duree: (k.fige - k.vite) / 2 },
      { t: k.souffle - 0.02, son: "bombe_explosion", gain: -5, duree: 2.6 }, { t: chutes(m).a1, son: "fumee_pouf", gain: -5 }, { t: chutes(m).a2, son: "fumee_pouf", gain: -5 }, { t: chutes(m).gagne, son: "victoire_manche", gain: -8 },
    ];
  },
};

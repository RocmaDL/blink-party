// « La roulette à tartes ». Un canon qui hésite, une cible qui sue, et de la crème partout.
import { renderToStaticMarkup } from "react-dom/server";
import { Flaque } from "../../../apps/web/src/mini-jeux/roulette-a-tartes/dessins";
import type { Definition, Montage } from "../moteur/temps";
import { alea, av, borne, COURBES, flotte, mele, ressort, secousse, trajet } from "../moteur/temps";
import { Bloc, C, Ciel, cligne, Clin, Colline, Confettis, Eclats, G, Main, melange, Onde, type Perso, Pion, SOL, T, TEINTE, Telephone, Titre, TROUPE, vers } from "../moteur/dessins";
import { bouche, CanonVise, Coeur, Creme, Tarte } from "../moteur/accessoires";
import { Bouton, Ecran, surTelephone } from "../moteur/ecrans";

// Ni la rouge ni l’orange de la troupe : elles se perdraient sur ce sol.
const [HERO, , SAMIR, , LEA, , TOM] = TROUPE;
const CIBLES = [{ p: TOM, nom: "Tom" }, { p: SAMIR, nom: "Samir" }, { p: LEA, nom: "Léa" }];
/** Un chargement : trois tartes, deux confettis. */
const CHARGE = ["tarte", "confettis", "tarte", "confettis", "tarte"] as const;

function instants(m: Montage) {
  const canon = m.mot(1, "canon") - 0.1, tartes = m.mot(1, "des tartes") + 0.05, confettis = m.mot(1, "confettis") - 0.2, tour = m.v(2).a - 0.25;
  const vise1 = m.mot(2, "vise") + 0.15, vise2 = m.mot(2, "vise", 1) + 0.1, tir1 = m.mot(2, "coûte") - 0.05, vie = Math.max(m.mot(2, "vie."), m.mot(2, "coûte") + 0.4), retour = m.mot(2, "Des confettis") - 0.25, tir2 = m.mot(2, "sur toi") + 0.05, rejoue = m.mot(2, "rejoues") - 0.15;
  const compte = m.v(3).a - 0.25, reste = m.mot(3, "restent") - 0.1, propre = m.mot(3, "Le dernier") - 0.2;
  return { canon, tartes, confettis, tour, vise1, vise2, tir1, vie, retour, tir2, rejoue, compte, reste, propre };
}
/** Les deux collines du jeu. `sol` : le sommet de celle de devant. */
const Decor = ({ t, sol = 560 }: { t: number; sol?: number }) => <><Ciel /><Colline t={t} y={sol - 220} courbe={120} fond={melange(SOL.pale, SOL.vif, 0.45)} /><Colline t={t} y={sol} /></>;
const FLAQUE = renderToStaticMarkup(<Flaque tartes={1} />).replace(/<\/?svg[^>]*>/g, "");
/** Un pion et la crème qu’il a reçue : sur lui, et à ses pieds. */
function Entarte({ tartes, taille = 180, x = 0, y = 0, haut = 0, recent = 1, ecrase = 1, flaque = 1, ...p }: Perso & Omit<Parameters<typeof Pion>[0], "astre" | "couleur"> & { tartes: number; recent?: number; flaque?: number }) {
  return (
    <>
      {tartes > 0 && flaque > 0 && <G x={x} y={y} e={(taille / 200) * (0.8 + 0.08 * tartes) * flaque}><g transform="translate(-120 -34)" dangerouslySetInnerHTML={{ __html: FLAQUE }} /></G>}
      <Pion {...p} x={x} y={y} haut={haut} taille={taille} ecrase={ecrase} />
      {tartes > 0 && <G x={x} y={y - haut} ey={ecrase} ex={1 / Math.sqrt(ecrase)} rot={p.rot ?? 0}><Creme y={-taille * 0.35} tartes={tartes} taille={taille * recent} /></G>}
    </>
  );
}
/** Un jet de confettis, de la bouche du canon. */
function Jet({ t, a, de, sens }: { t: number; a: number; de: readonly [number, number]; sens: number }) {
  const u = t - a, teintes = [C.lagon, C.pomme, C.rose, C.papier, C.lilas, C.ciel];
  if (u < 0 || u > 1.7) return null;
  return <>{Array.from({ length: 38 }, (_, i) => { const g = sens + (alea(i, 4) - 0.35) * 1.5, v = 420 + 900 * alea(i, 6), f = (1 - Math.exp(-3.2 * u)) / 3.2, x = de[0] + Math.cos(g) * v * f, y = de[1] + Math.sin(g) * v * f + 150 * u * u; return <rect key={i} x={-16} y={-10} width={32} height={20} rx={4} fill={teintes[i % 6]} stroke={C.encre} strokeWidth={3} opacity={(1 - borne((u - 1.2) / 0.5)).toFixed(2)} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((alea(i, 9) - 0.5) * 900 * u).toFixed(1)}) scale(1 ${Math.cos(u * 9 + i).toFixed(2)})`} />; })}</>;
}
/** La crème gicle, en gouttes, vers le haut. */
function Gicle({ t, a, x, y }: { t: number; a: number; x: number; y: number }) {
  const u = (t - a) / 0.7;
  if (u < 0 || u >= 1) return null;
  return <>{Array.from({ length: 13 }, (_, i) => { const g = Math.PI * (1 + (i + alea(i, 3)) / 13), d = (150 + 130 * alea(i, 5)) * COURBES.sortie(u); return <circle key={i} cx={(x + Math.cos(g) * d).toFixed(1)} cy={(y + Math.sin(g) * d + 130 * u * u).toFixed(1)} r={((13 + 15 * alea(i, 8)) * (1 - u ** 3)).toFixed(1)} fill={C.lampe} stroke={C.encre} strokeWidth={6} />; })}</>;
}
/** L’ombre du canon, comme celle des pions. */
const Ombre = ({ x, y, l }: { x: number; y: number; l: number }) => <ellipse cx={x} cy={y} rx={l} ry={l * 0.14} fill={C.encre} opacity={0.16} />;
/** `n` vies sur deux, autour de x. */
const Vies = ({ n, x = 0, y = 0, taille, couleur }: { n: number; x?: number; y?: number; taille: number; couleur?: string }) => <>{[0, 1].map((i) => <Coeur key={i} x={x + (i - 0.5) * taille * 1.12} y={y} taille={taille} couleur={couleur} vide={i >= n} />)}</>;

function Charge({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), arrive = av(t, k.canon - 0.35, 0.6, "rebond"), cx = mele(-260, 640, arrive), cy = 578, taille = 400;
  // Chaque projectile saute dans la bouche au moment où la voix le nomme.
  const saute = [k.tartes, k.confettis, k.tartes + 0.17, k.confettis + 0.17, k.tartes + 0.34], avale = saute.reduce((s, a) => s + (t > a + 0.5 ? Math.exp(-9 * (t - a - 0.5)) : 0), 0);
  // Presque droit, comme dans le jeu ; jamais au-delà, il se retournerait.
  const angle = -80 + 5 * Math.sin(t * 7) * avale, b = bouche(cx, cy, taille, angle), nid = [[262, 330], [968, 262], [124, 424], [1112, 356], [416, 262]] as const;
  return (
    <>
      <Decor t={t} />
      <Titre t={t} a={0.3} tenue={2.4} y={122} taille={114} max={1160}>La roulette à tartes</Titre>
      {[HERO, TOM, SAMIR, LEA].map((p, i) => { const x = [130, 346, 934, 1150][i]!; return <Pion key={i} {...p} x={x} y={684} taille={204} regard={vers(x, 600, t < k.tartes ? cx : 640, t < k.tartes ? 480 : 240)} humeur={t > k.tartes && t < k.confettis + 0.5 ? "surpris" : undefined} clin={cligne(t, i)} />; })}
      {CHARGE.map((q, i) => { const a = saute[i]!, u = (t - a) / 0.5, [x0, y0] = nid[i]!, vu = ressort(t, a - 0.5); if (u > 1 || t < a - 0.5) return null; const v = borne(u), e = vu * (1 - 1.12 * Math.max(0, v - 0.6)); return <Tarte key={i} quoi={q} x={mele(x0, b[0], v)} y={mele(y0, b[1], v) - (y0 - 186) * Math.sin(Math.PI * v) * (1 - v * 0.4)} taille={158} rot={v * (x0 < 640 ? 200 : -200)} ex={e} ey={e} />; })}
      <Ombre x={cx} y={688} l={112} />
      <CanonVise x={cx} y={cy} taille={taille} angle={angle} gonfle={avale} recul={avale * 0.4} />
    </>
  );
}

const TEL = { x: 1050, y: 364, h: 700, rot: 0 }, CAN = { x: 448, y: 506, taille: 310 }, SOL_Y = 566, OU = { hero: 140, tom: 756 };
function MonTour({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), monte = av(t, k.tour + 0.05, 0.5, "rebond"), tel = { ...TEL, y: mele(1200, TEL.y, monte) };
  // Le canon est posé : il se retourne par le haut.
  const versTom = -13, versHero = -168;
  const angle = trajet(t, [[0, -42], [k.vise1 + 0.05, versTom, 0.4, "rebond"], [k.vise2 + 0.05, versHero, 0.45, "rebond"], [k.tir1 - 0.62, versTom, 0.38, "rebond"], [k.retour, versHero, 0.42, "rebond"], [k.rejoue, -42, 0.6, "douce"]]) + flotte(t, 2, 3) * 1.5;
  const petit = trajet(t, [[0, -52], [k.vise1 + 0.05, -83, 0.4, "rebond"], [k.vise2 + 0.05, -40, 0.45, "rebond"], [k.tir1 - 0.62, -83, 0.38, "rebond"], [k.retour, -40, 0.42, "rebond"], [k.rejoue, -52, 0.6, "douce"]]);
  const recul = (a: number) => (t > a ? Math.exp(-6 * (t - a)) : 0), b1 = bouche(CAN.x, CAN.y, CAN.taille, versTom), b2 = bouche(CAN.x, CAN.y, CAN.taille, versHero);
  const vol = borne((t - k.tir1) / 0.2), splatch = k.tir1 + 0.2, sale = t > splatch, moi = t > k.vise2 && t < k.tir1 - 0.4, choisi = t < k.vise1 ? -1 : t < k.vise2 ? 0 : t < k.tir1 - 0.62 ? 3 : t < k.retour ? 0 : t < k.rejoue ? 3 : -1;
  const but: [number, number][] = [[240, 1000], [112, 396], [290, 712], [240, 800]], teinte = TEINTE[HERO.couleur], fete = t > k.tir2 + 0.3, perdu = (t - k.vie) / 0.6;
  const d = surTelephone([trajet(t, [[0, but[0]![0]], [k.vise1 - 0.4, but[1]![0], 0.36], [k.vise2 - 0.36, but[2]![0], 0.32], [k.tir1 - 1, but[3]![0], 0.4]]), trajet(t, [[0, but[0]![1]], [k.vise1 - 0.4, but[1]![1], 0.36], [k.vise2 - 0.36, but[2]![1], 0.32], [k.tir1 - 1, 1100, 0.5]])], tel);
  const appui = (a: number) => av(t, a - 0.08, 0.08) * (1 - av(t, a + 0.12, 0.1)), carte = av(t, k.tir1 - 0.5, 0.25) * (1 - av(t, k.retour, 0.3));
  /** Une cible touchée porte sa coche sur l’épaule. */
  const coche = (x: number, y: number) => <G x={x} y={y}><circle r={15} fill={C.encre} /><path d="M-6.5 0.5L-2 5.5 7-5" fill="none" stroke={C.papier} strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" /></G>;
  return (
    <>
      <Decor t={t} sol={468} />
      <Titre t={t} a={splatch} tenue={k.retour - splatch - 0.35} x={448} y={178} taille={140} max={760}>{"Splatch\u00a0!"}</Titre>
      <Titre t={t} a={k.tir2} tenue={k.compte - k.tir2} x={448} y={178} taille={130} max={770}>{"Des confettis\u00a0!"}</Titre>
      <Eclats t={t} a={k.tir1} x={b1[0]} y={b1[1]} n={9} r={150} />
      <Gicle t={t} a={splatch} x={OU.tom} y={SOL_Y - 98} />
      <Jet t={t} a={k.tir2} de={b2} sens={Math.PI * (versHero / 180)} />
      <Entarte {...TOM} x={OU.tom + (sale ? secousse(t, splatch, 16, 6) : 0)} y={SOL_Y} taille={250} tartes={sale ? 1 : 0} flaque={0.86 * ressort(t, splatch)} recent={1 + 0.2 * Math.exp(-9 * Math.max(0, t - splatch))} ecrase={sale ? 1 - 0.3 * Math.exp(-6 * (t - splatch)) : 1} regard={sale ? [Math.sin(t * 3), 0.3] : vers(OU.tom, SOL_Y - 98, CAN.x, CAN.y)} humeur={sale ? "decu" : choisi === 0 ? "surpris" : undefined} clin={t > k.tir1 - 0.1 && t < splatch + 0.35 ? 1 : cligne(t, 4)} />
      <Pion {...HERO} x={OU.hero} y={SOL_Y} taille={250} haut={fete ? Math.abs(Math.sin((t - k.tir2 - 0.3) * 6)) * 56 : 0} regard={fete ? [0.3, -0.8] : vers(OU.hero, SOL_Y - 98, t > k.tir1 - 0.2 && t < k.retour ? OU.tom : CAN.x, 390)} humeur={fete ? "malin" : moi || (t > k.retour && t < k.tir2 + 0.2) ? "surpris" : undefined} clin={t > k.tir2 - 0.35 && t < k.tir2 + 0.25 ? 1 : cligne(t, 2)} />
      <Ombre x={CAN.x} y={SOL_Y + 6} l={104} />
      <CanonVise {...CAN} angle={angle} recul={recul(k.tir1) + recul(k.tir2)} gonfle={Math.max(0, Math.sin(Math.PI * borne((t - k.tir1 + 0.25) / 0.25)), Math.sin(Math.PI * borne((t - k.tir2 + 0.25) / 0.25)))} />
      {vol > 0 && vol < 1 && <Tarte quoi="tarte" x={mele(b1[0], OU.tom, vol)} y={mele(b1[1], SOL_Y - 118, vol)} taille={170} rot={vol * 260} />}
      {/* Les vies de Tom : une tarte, une de moins. */}
      {carte > 0 && <Bloc x={OU.tom} y={SOL_Y + 62} l={196} h={96} arc={12} e={carte}><Vies n={t > k.vie ? 1 : 2} y={5} taille={70} />{perdu > 0 && perdu < 1 && <Coeur x={39} y={5 + 230 * perdu * perdu - 90 * perdu} taille={70} rot={70 * perdu} op={1 - perdu ** 3} />}</Bloc>}
      {t > k.tir2 + 0.3 && <Bloc x={OU.hero + 6} y={SOL_Y + 62} l={196} h={96} arc={12} e={ressort(t, k.tir2 + 0.3)}><T y={24} taille={62}>+100</T></Bloc>}
      <Telephone id="tartes" {...tel} h={tel.h * (1 + 0.03 * Math.sin(Math.PI * borne((t - k.rejoue) / 0.4)))}>
        <Ecran perso={HERO} haut={60} pion={false} derriere={<T x={152} y={38} taille={22} ancre="g">{"Qui vises-tu\u00a0?"}</T>}>
          {/* À quatre, deux rangées de deux : chacun derrière son nom, moi comme les autres. */}
          {CIBLES.map(({ p, nom }, i) => { const c = choisi === i, x = i % 2 ? 287 : 103, y = i < 2 ? 392 : 714, touche = i === 0 && sale; return (
            <G key={nom}>
              <Entarte {...p} x={x} y={y - 25} taille={204} ombre={false} tartes={touche ? 1 : 0} flaque={0} rot={c ? 2 * Math.sin(t * 18) : 0} regard={c ? [0, 1] : [0, 0.7]} humeur={touche ? "decu" : c ? "surpris" : undefined} clin={cligne(t, i + 5)} />
              <Bloc x={x} y={y} l={176} h={60} arc={8} coin={18} fond={c ? teinte : C.creux} />
              <T x={x} y={y - 3} taille={25}>{nom}</T><Vies n={i === 0 && t > k.vie ? 1 : 2} x={x} y={y + 15} taille={21} couleur={c ? C.encre : undefined} />
              {c && coche(x + 78, y - 32)}
            </G>
          ); })}
          <Pion {...HERO} x={287} y={655} taille={204} ombre={false} regard={[0, choisi === 3 ? 1 : 0.7]} humeur={choisi === 3 ? "surpris" : undefined} clin={cligne(t, 2)} />
          <Bloc x={287} y={696} l={176} h={96} arc={8} coin={18} fond={choisi === 3 ? teinte : C.creux} />
          <T x={228} y={682} taille={30} ancre="g">Moi</T><Vies n={2} x={318} y={673} taille={24} couleur={choisi === 3 ? C.encre : undefined} />
          <T x={287} y={707} taille={22} max={164}>+100 si confettis</T><T x={287} y={732} taille={21} police="texte4">et tu rejoues</T>
          {choisi === 3 && coche(365, 644)}
          <CanonVise x={42} y={806} taille={88} angle={petit} />
          <Bouton x={237} y={798} l={274} texte={choisi === 0 ? "Viser Tom" : choisi === 3 ? "Je me vise" : "Choisis une cible"} couleur={teinte} actif={choisi >= 0} />
        </Ecran>
      </Telephone>
      {[k.vise1, k.vise2].map((a, i) => <Onde key={i} t={t} a={a} x={surTelephone(but[i + 1]!, tel)[0]} y={surTelephone(but[i + 1]!, tel)[1]} r={120} />)}
      <Main x={d[0]} y={d[1] + 8 + (1 - monte) * 200} appui={Math.max(appui(k.vise1), appui(k.vise2))} e={0.86} />
    </>
  );
}

function Compter({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), part = av(t, k.propre, 0.4, "recul"), fini = (i: number) => (i === 0 ? k.compte + 0.75 : i === 4 ? k.compte + 1.05 : 1e9), rang = ["tarte", "tarte", "tarte", "confettis", "confettis"] as const, gagne = m.mot(3, "gagne") - 0.05;
  const vient = av(t, k.propre, 0.5, "douce"), hop = t > gagne ? Math.abs(Math.sin((t - gagne) * 6)) * 60 : 0, net = av(t, k.propre + 0.1, 0.4), hx = mele(136, 610, vient);
  const salis = [{ p: TOM, x: mele(372, 196, vient) }, { p: SAMIR, x: 896 }, { p: LEA, x: 1124 }];
  return (
    <>
      <Decor t={t} />
      <Confettis t={t} a={gagne} n={60} duree={1.4} />
      <Bloc x={640} y={212 - part * 480} l={1090} h={276} arc={28} coin={48}>
        {rang.map((q, i) => { const tire = av(t, fini(i), 0.3), reste = i === 1 || i === 2, saut = reste ? Math.max(0, Math.sin(Math.PI * borne((t - k.reste + 0.35 - (i - 1) * 0.2) / 0.4))) : 0, trait = (de: number, sens: number) => { const v = borne(tire * 2 - de); return v > 0 && `M${-62 * sens}-56L${mele(-62, 62, v) * sens} ${mele(-56, 56, v)}`; }; return (
          <G key={i} x={(i - 2) * 204} y={12 - saut * 40} e={ressort(t, k.compte + 0.12 + i * 0.07) * (1 + saut * 0.16)}>
            <Tarte quoi={q} taille={196} op={1 - 0.7 * tire} />
            {/* Déjà tirée : rayée. */}
            {[0, 1].map((j) => { const fil = trait(j, j ? -1 : 1); return fil && <path key={j} d={fil} stroke={C.encre} strokeWidth={18} strokeLinecap="round" />; })}
          </G>
        ); })}
      </Bloc>
      {salis.map(({ p, x }, i) => <Entarte key={i} {...p} x={x} y={690} taille={214} tartes={2} flaque={0.86} ecrase={0.94 + 0.02 * Math.sin(t * 4 + i)} regard={t < k.propre ? [0, -0.9] : vers(x, 600, hx, 480)} humeur={t < k.propre ? undefined : "decu"} clin={cligne(t, i + 3)} />)}
      {/* Des bulles de savon : elle est propre. */}
      {net > 0.9 && [[-196, 0.1], [190, 0.45], [-128, 0.7], [150, 0.95]].map(([x, q], i) => { const u = (t * 0.55 + q!) % 1, r = 18 + 9 * (i % 3); return <g key={i} transform={`translate(${(hx + x! + 12 * Math.sin(u * 7 + i)).toFixed(1)} ${(640 - 430 * u).toFixed(1)})`} opacity={Math.min(1, 5 * u, 5 * (1 - u)).toFixed(2)}><circle r={r} fill={C.papier} fillOpacity={0.55} stroke={C.encre} strokeWidth={5} /><path d={`M${-r * 0.5} ${-r * 0.2}Q${-r * 0.4} ${-r * 0.55} 0 ${-r * 0.55}`} fill="none" stroke={C.papier} strokeWidth={5} strokeLinecap="round" /></g>; })}
      <Pion {...HERO} x={hx} y={690} taille={mele(214, 410, vient)} haut={hop + 90 * Math.sin(Math.PI * av(t, k.propre, 0.5, "lin"))} ecrase={1 + hop / 460} regard={t < k.propre ? [0.7 + 0.3 * Math.sin(t * 5), -0.8] : [0, -0.5]} humeur={t > gagne ? "clin" : undefined} clin={cligne(t, 7)} />
    </>
  );
}

export const rouletteATartes: Definition = {
  id: "roulette-a-tartes",
  sol: "peche",
  voix: [1, 2, 3].map((n) => `film.roulette-a-tartes.${n}`),
  pauses: { 1: 0.85, 2: 0.75 },
  queue: 1,
  musique: { fichier: "couche_port.ogg", gain: -10 },
  scene: (t, m) => {
    const k = instants(m);
    return <>{t < k.tour ? <Charge t={t} m={m} /> : t < k.compte ? <MonTour t={t} m={m} /> : <Compter t={t} m={m} />}<Clin t={t} a={k.tour} /><Clin t={t} a={k.compte} /></>;
  },
  sons: (m) => {
    const k = instants(m);
    return [
      { t: k.canon, son: "saut_case", gain: -4 }, ...[k.tartes, k.tartes + 0.17, k.tartes + 0.34, k.confettis, k.confettis + 0.17].map((t, i) => ({ t: t + 0.5, son: `saut_case_${1 + (i % 4)}`, gain: -4 })),
      { t: k.tour - 0.12, son: "transition", gain: -6 }, { t: k.vise1, son: "clic", gain: -2 }, { t: k.vise1 + 0.08, son: "roulette_tic", gain: -8, duree: 0.35 }, { t: k.vise2, son: "clic", gain: -2 }, { t: k.vise2 + 0.08, son: "roulette_tic", gain: -8, duree: 0.4 },
      { t: k.tir1 - 0.02, son: "catapulte", gain: -3 }, { t: k.tir1 + 0.2, son: "fumee_pouf", gain: -3 }, { t: k.vie, son: "verdict_mauvais", gain: -10 }, { t: k.retour + 0.05, son: "roulette_tic", gain: -8, duree: 0.4 },
      { t: k.tir2, son: "catapulte", gain: -5 }, { t: k.tir2 + 0.06, son: "pret", gain: -3 }, { t: k.rejoue, son: "a_toi", gain: -7 },
      { t: k.compte - 0.12, son: "transition", gain: -6 }, { t: k.compte + 0.75, son: "clic_retour", gain: -3 }, { t: k.compte + 1.05, son: "clic_retour", gain: -3 }, { t: m.mot(3, "gagne") - 0.05, son: "victoire_manche", gain: -8 },
    ];
  },
};

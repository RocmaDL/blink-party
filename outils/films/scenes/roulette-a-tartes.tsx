// « La roulette à tartes ». Un canon qui hésite, une cible qui sue, et de la crème partout.
import type { Definition, Montage } from "../moteur/temps";
import { alea, av, borne, flotte, mele, ressort, secousse, trajet } from "../moteur/temps";
import { C, Ciel, cligne, Clin, Confettis, Eclats, G, H, Main, Onde, type Perso, Pion, T, Telephone, Titre, TROUPE, vers } from "../moteur/dessins";
import { bouche, CanonVise, Coeur, Creme, Tarte } from "../moteur/accessoires";
import { Ecran, surTelephone } from "../moteur/ecrans";

const [HERO, TOM, SAMIR, LEA] = TROUPE;
const NOMS = ["Inès", "Tom", "Samir", "Léa"];
/** Un chargement : trois tartes, deux confettis. */
const CHARGE = ["tarte", "confettis", "tarte", "confettis", "tarte"] as const;

function instants(m: Montage) {
  const canon = m.mot(1, "canon") - 0.1, tartes = m.mot(1, "des tartes") + 0.05, confettis = m.mot(1, "confettis") - 0.2, tour = m.v(2).a - 0.25;
  const vise1 = m.mot(2, "vise") + 0.15, vise2 = m.mot(2, "vise", 1) + 0.1, tir1 = m.mot(2, "coûte") - 0.05, vie = Math.max(m.mot(2, "vie."), m.mot(2, "coûte") + 0.4), retour = m.mot(2, "Des confettis") - 0.25, tir2 = m.mot(2, "sur toi") + 0.05, rejoue = m.mot(2, "rejoues") - 0.15;
  const compte = m.v(3).a - 0.25, reste = m.mot(3, "restent") - 0.1, propre = m.mot(3, "Le dernier") - 0.2;
  return { canon, tartes, confettis, tour, vise1, vise2, tir1, vie, retour, tir2, rejoue, compte, reste, propre };
}
const Piste = ({ t, graine = 1 }: { t: number; graine?: number }) => (
  <>
    <Ciel t={t} graine={graine} />
    <path d={`M-20 610Q640 560 1300 610V${H + 20}H-20Z`} fill={C.releve} stroke={C.nuit} strokeWidth={6} />
    <ellipse cx={640} cy={668} rx={560} ry={74} fill={C.allee} stroke={C.nuit} strokeWidth={6} />
  </>
);
/** Un pion et la crème qu’il a reçue. */
function Entarte({ tartes, taille = 180, x = 0, y = 0, haut = 0, recent = 1, ...p }: Perso & Omit<Parameters<typeof Pion>[0], "astre" | "couleur"> & { tartes: number; recent?: number }) {
  return <><Pion {...p} x={x} y={y} haut={haut} taille={taille} />{tartes > 0 && <G x={x} y={y - haut - taille * 0.35} rot={p.rot ?? 0}><Creme tartes={tartes} taille={taille * recent} /></G>}</>;
}
/** Un jet de confettis, de la bouche du canon. */
function Jet({ t, a, de, sens }: { t: number; a: number; de: readonly [number, number]; sens: number }) {
  const u = t - a, teintes = [C.lagon, C.pomme, C.rose, C.store, C.lampe, C.ciel];
  if (u < 0 || u > 1.7) return null;
  return <>{Array.from({ length: 34 }, (_, i) => { const g = sens + (alea(i, 4) - 0.5) * 1.1, v = 380 + 620 * alea(i, 6), f = (1 - Math.exp(-3.2 * u)) / 3.2, x = de[0] + Math.cos(g) * v * f, y = de[1] + Math.sin(g) * v * f + 150 * u * u; return <rect key={i} x={-11} y={-7} width={22} height={14} rx={3} fill={teintes[i % 6]} stroke={C.nuit} strokeWidth={2.5} opacity={(1 - borne((u - 1.2) / 0.5)).toFixed(2)} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((alea(i, 9) - 0.5) * 900 * u).toFixed(1)}) scale(1 ${Math.cos(u * 9 + i).toFixed(2)})`} />; })}</>;
}

function Charge({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), arrive = av(t, k.canon - 0.35, 0.6, "rebond"), cx = mele(-260, 640, arrive), cy = 510, taille = 400;
  // Chaque projectile saute dans la bouche au moment où la voix le nomme.
  const saute = [k.tartes, k.confettis, k.tartes + 0.17, k.confettis + 0.17, k.tartes + 0.34], avale = saute.reduce((s, a) => s + (t > a + 0.5 ? Math.exp(-9 * (t - a - 0.5)) : 0), 0);
  const angle = -56 + 5 * Math.sin(t * 7) * avale, b = bouche(cx, cy, taille, angle);
  return (
    <>
      <Piste t={t} /><Titre t={t} a={0.3} tenue={2.4} y={118} taille={86} max={1120}>La roulette à tartes</Titre>
      {[HERO, TOM, SAMIR, LEA].map((p, i) => { const x = [120, 330, 950, 1160][i]!; return <Pion key={i} {...p} x={x} y={690} taille={190} regard={vers(x, 600, t < k.tartes ? cx : 640, t < k.tartes ? 480 : 240)} sourcils={-0.5 * av(t, k.tartes, 0.3)} clin={cligne(t, i)} />; })}
      {CHARGE.map((q, i) => { const a = saute[i]!, u = (t - a) / 0.5, x0 = [250, 1030, 130, 1150, 380][i]!, vu = ressort(t, a - 0.5); if (u > 1 || t < a - 0.5) return null; const v = borne(u); return <Tarte key={i} quoi={q} x={mele(x0, b[0], v)} y={mele(372, b[1], v) - 150 * Math.sin(Math.PI * v) * (1 - v * 0.4)} taille={150} rot={v * (x0 < 640 ? 200 : -200)} ex={vu * (1 - 0.45 * Math.max(0, v - 0.6) * 2.5)} ey={vu * (1 - 0.45 * Math.max(0, v - 0.6) * 2.5)} />; })}
      <CanonVise x={cx} y={cy} taille={taille} pied={150} angle={angle} gonfle={avale} recul={avale * 0.4} />
    </>
  );
}

const TEL = { x: 1050, y: 372, h: 690, rot: 3 }, CAN = { x: 420, y: 452, taille: 330 }, CIBLE = { hero: [130, 520] as const, tom: [715, 520] as const };
function MonTour({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), monte = av(t, k.tour + 0.05, 0.5, "rebond"), tel = { ...TEL, y: mele(1200, TEL.y, monte) };
  const versTom = 26, versHero = 154;
  const angle = trajet(t, [[0, -42], [k.vise1 + 0.05, versTom, 0.4, "rebond"], [k.vise2 + 0.05, versHero, 0.45, "rebond"], [k.tir1 - 0.62, versTom, 0.38, "rebond"], [k.retour, versHero, 0.42, "rebond"], [k.rejoue, versHero - 190, 0.6, "douce"]]) + flotte(t, 2, 3) * 1.5;
  const recul = (a: number) => (t > a ? Math.exp(-6 * (t - a)) : 0), b1 = bouche(CAN.x, CAN.y, CAN.taille, versTom), b2 = bouche(CAN.x, CAN.y, CAN.taille, versHero);
  const vol = borne((t - k.tir1) / 0.2), splatch = k.tir1 + 0.2, sale = t > splatch, moi = t > k.vise2 && t < k.tir1 - 0.4, choisi = t < k.vise1 ? -1 : t < k.vise2 ? 0 : t < k.tir1 - 0.62 ? 3 : t < k.retour ? 0 : t < k.rejoue ? 3 : -1;
  const cartes = [[1, 20, 150], [2, 201, 150], [3, 20, 274]] as const, but: [number, number][] = [[200, 700], [116, 214], [220, 456], [200, 760]];
  const d = surTelephone([trajet(t, [[0, but[0]![0]], [k.vise1 - 0.4, but[1]![0], 0.36], [k.vise2 - 0.36, but[2]![0], 0.32], [k.tir1 - 1, but[3]![0], 0.4]]), trajet(t, [[0, but[0]![1]], [k.vise1 - 0.4, but[1]![1], 0.36], [k.vise2 - 0.36, but[2]![1], 0.32], [k.tir1 - 1, 1100, 0.5]])], tel);
  const appui = (a: number) => av(t, a - 0.08, 0.08) * (1 - av(t, a + 0.12, 0.1)), vies = (n: number, x: number, y: number, taille: number) => [0, 1].map((i) => <Coeur key={i} x={x + i * taille * 1.25} y={y} taille={taille} vide={i >= n} />);
  return (
    <>
      <Piste t={t} graine={4} />
      <Entarte {...TOM} x={CIBLE.tom[0] + (sale ? secousse(t, splatch, 16, 6) : 0)} y={694} taille={220} tartes={sale ? 1 : 0} recent={1 + 0.5 * Math.exp(-9 * Math.max(0, t - splatch))} ecrase={sale ? 1 - 0.3 * Math.exp(-6 * (t - splatch)) : 1} regard={sale ? [Math.sin(t * 3), 0.3] : vers(CIBLE.tom[0], 600, CAN.x, CAN.y)} sourcils={choisi === 0 || sale ? -1 : 0} clin={t > k.tir1 - 0.1 && t < splatch + 0.35 ? 1 : cligne(t, 4)} />
      <Pion {...HERO} x={CIBLE.hero[0]} y={694} taille={220} haut={t > k.tir2 + 0.3 ? Math.abs(Math.sin((t - k.tir2 - 0.3) * 6)) * 56 : 0} regard={vers(CIBLE.hero[0], 600, t > k.tir1 - 0.2 && t < k.retour ? CIBLE.tom[0] : CAN.x, 420)} sourcils={moi || (t > k.retour && t < k.tir2 + 0.2) ? -1 : 0} clin={t > k.tir2 - 0.35 && t < k.tir2 + 0.25 ? 1 : cligne(t, 2)} />
      <CanonVise {...CAN} pied={210} angle={angle} recul={recul(k.tir1) + recul(k.tir2)} gonfle={Math.max(0, Math.sin(Math.PI * borne((t - k.tir1 + 0.25) / 0.25)), Math.sin(Math.PI * borne((t - k.tir2 + 0.25) / 0.25)))} />
      {vol > 0 && vol < 1 && <Tarte quoi="tarte" x={mele(b1[0], CIBLE.tom[0], vol)} y={mele(b1[1], 600, vol)} taille={150} rot={vol * 260} />}
      <Eclats t={t} a={k.tir1} x={b1[0]} y={b1[1]} n={9} r={130} couleurs={[C.lampe]} /><Eclats t={t} a={splatch} x={CIBLE.tom[0]} y={600} n={18} r={250} couleurs={[C.lampe, C.store]} trait={18} />
      <Jet t={t} a={k.tir2} de={b2} sens={Math.PI * (versHero / 180)} />
      {/* Les vies de Tom : une tarte, une de moins. */}
      <G x={CIBLE.tom[0] - 62} y={440} op={av(t, k.tir1 - 0.5, 0.25) * (1 - av(t, k.retour, 0.3))}>{vies(t > k.vie ? 1 : 2, 0, 0, 100)}</G>
      <Eclats t={t} a={k.vie} x={CIBLE.tom[0] + 63} y={440} n={10} r={110} couleurs={[C.store]} />
      <G e={1}><Telephone id="tartes" {...tel} h={tel.h * (1 + 0.07 * Math.sin(Math.PI * borne((t - k.rejoue) / 0.4)))}>
        <Ecran perso={HERO} titre="À TOI !" suite="Qui vises-tu ?">
          {cartes.map(([j, x, y], i) => { const p = [HERO, TOM, SAMIR, LEA][j]!, c = choisi === i; return <G key={j} x={x + 84} y={y + 54} e={c ? 0.96 : 1}><rect x={-84} y={-52} width={169} height={112} rx={18} fill={c ? C.pomme : C.releve} /><Entarte {...p} x={-50} y={26} taille={66} ombre={false} tartes={j === 1 && sale ? 1 : 0} /><T x={-12} y={0} taille={25} police="texte" ancre="g" couleur={c ? C.nuit : C.lampe}>{NOMS[j]!}</T>{vies(j === 1 && t > k.vie ? 1 : 2, 0, 26, 25)}</G>; })}
          <G x={195} y={456} e={choisi === 3 ? 0.96 : 1}><rect x={-175} y={-52} width={350} height={104} rx={18} fill={C.pomme} stroke={choisi === 3 ? C.lampe : C.pomme} strokeWidth={8} /><T x={-100} y={2} taille={34} couleur={C.nuit}>Moi</T><Coeur x={-116} y={26} taille={24} couleur={C.nuit} /><Coeur x={-86} y={26} taille={24} couleur={C.nuit} /><T x={-44} y={-4} taille={21} police="texte" ancre="g" couleur={C.nuit}>+100 si confettis</T><T x={-44} y={24} taille={21} police="texte4" ancre="g" couleur={C.nuit}>et tu rejoues</T></G>
          <G x={195} y={786}><rect x={-175} y={-32} width={350} height={64} rx={20} fill={choisi >= 0 ? C.pomme : C.releve} /><T y={10} taille={27} couleur={choisi >= 0 ? C.nuit : C.brume}>{choisi === 0 ? "Viser Tom" : choisi === 3 ? "Je me vise" : "Choisis une cible"}</T></G>
        </Ecran>
      </Telephone></G>
      <Onde t={t} a={k.vise1} x={surTelephone(but[1]!, tel)[0]} y={surTelephone(but[1]!, tel)[1]} r={120} couleur={C.pomme} /><Onde t={t} a={k.vise2} x={surTelephone(but[2]!, tel)[0]} y={surTelephone(but[2]!, tel)[1]} r={120} />
      <Main x={d[0]} y={d[1] + 8 + (1 - monte) * 200} appui={Math.max(appui(k.vise1), appui(k.vise2))} e={0.9} />
    </>
  );
}

function Compter({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), part = av(t, k.propre, 0.4, "recul"), fini = (i: number) => (i === 0 ? k.compte + 0.75 : i === 4 ? k.compte + 1.05 : 1e9), rang = ["tarte", "tarte", "tarte", "confettis", "confettis"] as const, gagne = m.mot(3, "gagne") - 0.05;
  const salis = [{ p: TOM, x: 330, n: 2 }, { p: SAMIR, x: 930, n: 2 }, { p: LEA, x: 1140, n: 2 }], hop = t > gagne ? Math.abs(Math.sin((t - gagne) * 6)) * 60 : 0, net = av(t, k.propre + 0.1, 0.4);
  return (
    <>
      <Piste t={t} graine={8} />
      {net > 0 && Array.from({ length: 12 }, (_, i) => <path key={i} d="M-22 0L-74-900H74L22 0Z" fill={C.lampe} opacity={0.1 * net} transform={`translate(640 520) rotate(${i * 30 + t * 12})`} />)}
      <G y={-part * 420}>
        <rect x={150} y={84} width={980} height={226} rx={44} fill={C.nuit} stroke={C.trait} strokeWidth={8} />
        {rang.map((q, i) => { const a = fini(i), tire = av(t, a, 0.3), x = 260 + i * 190, reste = i === 1 || i === 2, saut = reste ? Math.max(0, Math.sin(Math.PI * borne((t - k.reste + 0.35 - (i - 1) * 0.2) / 0.4))) : 0; return (
          <G key={i} x={x} y={197 - saut * 34} e={ressort(t, k.compte + 0.12 + i * 0.07) * (1 + saut * 0.14)}>
            <Tarte quoi={q} taille={168} op={1 - 0.72 * tire} />
            {tire > 0 && <path d={`M-62-62L${mele(-62, 62, tire)} ${mele(-62, 62, tire)}`} stroke={C.store} strokeWidth={18} strokeLinecap="round" />}
          </G>
        ); })}
      </G>
      {salis.map(({ p, x, n }, i) => <Entarte key={i} {...p} x={x} y={694} taille={196} tartes={n} ecrase={0.94 + 0.02 * Math.sin(t * 4 + i)} regard={t < k.propre ? [0, -0.9] : vers(x, 600, 640, 500)} sourcils={-0.7} clin={cligne(t, i + 3)} />)}
      <Pion {...HERO} x={mele(130, 640, av(t, k.propre, 0.5, "douce"))} y={696} taille={mele(196, 290, av(t, k.propre, 0.5, "douce"))} haut={hop + 90 * Math.sin(Math.PI * av(t, k.propre, 0.5, "lin"))} ecrase={1 + hop / 460} regard={t < k.propre ? [0.7 + 0.3 * Math.sin(t * 5), -0.8] : [0, -0.5]} clin={cligne(t, 7)} />
      {/* Des bulles de savon : elle est propre. */}
      {net > 0.9 && [[-128, 0.1], [136, 0.45], [-70, 0.7], [92, 0.95]].map(([x, d], i) => { const u = (t * 0.55 + d!) % 1, r = 13 + 7 * (i % 3); return <g key={i} transform={`translate(${(640 + x! + 10 * Math.sin(u * 7 + i)).toFixed(1)} ${(640 - 330 * u).toFixed(1)})`} opacity={Math.min(1, 5 * u, 5 * (1 - u)).toFixed(2)}><circle r={r} fill={C.releve} fillOpacity={0.4} stroke={C.lampe} strokeWidth={5} /><path d={`M${-r * 0.45} ${-r * 0.2}Q${-r * 0.35} ${-r * 0.55} 0 ${-r * 0.5}`} fill="none" stroke={C.lampe} strokeWidth={4} strokeLinecap="round" /></g>; })}
      <Confettis t={t} a={gagne} n={46} duree={1.4} />
    </>
  );
}

export const rouletteATartes: Definition = {
  id: "roulette-a-tartes",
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

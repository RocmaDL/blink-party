// « Balade ministère ». On flotte sur un canal, quelque part ; puis la carte se déplie, et chaque épingle dit combien elle s’est trompée.
import { distanceKm } from "@serveur/mini-jeux/balade-mystere-indices";
import { pointsPour } from "@serveur/mini-jeux/balade-mystere";
import type { ReactNode } from "react";
import type { Definition, Montage } from "../moteur/temps";
import { alea, av, borne, flotte, mele, ressort, trajet } from "../moteur/temps";
import { Carte, centre, surCarte, type Vue } from "../moteur/carte";
import { Bloc, C, Ciel, cligne, Clin, Colline, Eclats, G, H, type Humeur, L, largeur, Main, Onde, type Perso, Pion, T, Tele, Telephone, TEINTE, Titre, TROUPE, vers } from "../moteur/dessins";
import { Ecran, surTelephone } from "../moteur/ecrans";

const [HERO, TOM, SAMIR, LEA] = TROUPE;
/** Venise est l’un des lieux du jeu. */
const VENISE = { lat: 45.4375, lon: 12.3358 }, ROME = { lat: 41.9028, lon: 12.4964 };
const EPINGLES = [{ p: HERO, ...VENISE }, { p: TOM, lat: 48.8566, lon: 2.3522 }, { p: SAMIR, lat: 40.4168, lon: -3.7038 }, { p: LEA, lat: 30.0444, lon: 31.2357 }].map((e) => { const km = distanceKm(e, VENISE); return { ...e, km, points: pointsPour(km) }; });

function instants(m: Montage) {
  const recule = m.mot(1, "Mais") - 0.35, ecran = m.v(2).a - 0.25, zoom = m.mot(2, "Zoome") + 0.15, pose = m.mot(2, "épingle") - 0.1, deplace = m.mot(2, "déplacer") + 0.1, fin = m.v(3).a - 0.25;
  const revele = m.mot(3, "près") - 0.55, points = m.mot(3, "marques") - 0.1;
  return { recule, ecran, zoom, pose, deplace, fin, revele, points };
}

// ---------- La vidéo : un canal dessiné, qui avance vers nous ----------
const FACADES = ["#FF9A66", "#FFBE73", "#F4715C", "#FFE2B5", "#E9835A", "#FFCB9A"], VOLETS = ["#17906F", "#2F7CC4", "#B23A3A"], EAU = "#2DBDB0";
function Canal({ t, id }: { t: number; id: string }) {
  const X = 640 + flotte(t, 1, 0.8) * 14, Y = 318 + flotte(t, 5, 0.9) * 9, N = 9, avance = t * 0.62, quart = 1.15, F = 250;
  const p = (x: number, y: number, z: number) => `${(X + (x * F) / z).toFixed(1)} ${(Y + (y * F) / z).toFixed(1)}`;
  const quad = (x: number, y0: number, y1: number, z0: number, z1: number) => `M${p(x, y0, z0)}L${p(x, y0, z1)}L${p(x, y1, z1)}L${p(x, y1, z0)}Z`;
  const maison = (cote: -1 | 1, i: number) => {
    const n = Math.floor(avance / quart) + i, z0 = Math.max(0.28, 0.2 + n * quart - avance), z1 = 0.2 + (n + 1) * quart - avance;
    if (z1 <= 0.32) return null;
    const g = n * 2 + (cote > 0 ? 1 : 0), x = cote * 1.12, haut = -(1.15 + alea(g, 3) * 0.95), pas = (z1 - z0) / 3;
    return (
      <g key={`${cote}${n}`}>
        <path d={quad(x, haut, 0.5, z0, z1)} fill={FACADES[Math.floor(alea(g, 1) * 6)]} stroke={C.nuit} strokeWidth={5} strokeLinejoin="round" />
        <path d={quad(x, haut - 0.09, haut + 0.04, z0, z1)} fill="#C2513A" stroke={C.nuit} strokeWidth={4} />
        <path d={quad(x, 0.36, 0.5, z0, z1)} fill={C.nuit} opacity={0.22} />
        {[0, 1, 2].flatMap((c) => [0, 1].map((r) => { const y = haut + 0.24 + r * 0.55, a = z0 + pas * (c + 0.28), b = z0 + pas * (c + 0.72); return y > 0 ? null : <g key={`${c}${r}`}><path d={quad(x, y, y + 0.34, a, b)} fill={VOLETS[Math.floor(alea(g, 7) * 3)]} stroke={C.nuit} strokeWidth={3} /><path d={quad(x, y + 0.06, y + 0.28, a + (b - a) * 0.25, a + (b - a) * 0.75)} fill="#FFF6DE" /></g>; }))}
        <path d={quad(x, 0.02, 0.42, z0 + pas * 1.2, z0 + pas * 1.8)} fill={VOLETS[Math.floor(alea(g, 9) * 3)]} stroke={C.nuit} strokeWidth={3} />
      </g>
    );
  };
  const rang = Array.from({ length: N }, (_, i) => N - 1 - i), pont = 5.4 - ((avance + 1.6) % 7.2), gz = 3.4 - ((t * 0.5) % 5) * 0.6;
  return (
    <>
      <clipPath id={`canal-${id}`}><rect width={L} height={H} /></clipPath>
      <g clipPath={`url(#canal-${id})`}>
        <rect width={L} height={H} fill="#BFEBFF" /><circle cx={X + 60} cy={Y - 150} r={54} fill="#FFF6DE" />
        {[[-220, -190, 1], [230, -230, 0.8]].map(([a, b, e], i) => <path key={i} transform={`translate(${X + a! + t * 6} ${Y + b!}) scale(${e})`} d="M-70 20C-100 20-100-16-66-14-60-46-10-46 0-20 24-40 64-24 56 2 84 2 80 20 60 20Z" fill="#FFFFFF" />)}
        <path d={`M-20 ${H + 20}L${X - 3} ${Y + 6}H${X + 3}L${L + 20} ${H + 20}Z`} fill={EAU} /><rect y={Y + 60} width={L} height={H} fill={EAU} />
        {Array.from({ length: 16 }, (_, i) => { const z = 0.45 + ((((i * 0.31 - avance) % 4.96) + 4.96) % 4.96), l = 0.12 + 0.2 * alea(i, 2), x = (alea(i, 4) - 0.5) * 1.7; return <path key={i} d={`M${p(x - l, 0.52, z)}L${p(x + l, 0.52, z)}`} stroke="#A9F2E4" strokeWidth={(7 / z).toFixed(1)} strokeLinecap="round" opacity={0.75} />; })}
        {rang.map((i) => { const n = Math.floor(avance / quart) + i, z = 0.2 + n * quart - avance; return (
          <g key={i}>
            {maison(-1, i)}{maison(1, i)}
            {pont > z && pont <= z + quart && pont > 0.42 && <g><path d={`M${p(-1.12, 0.1, pont)}Q${p(0, -0.72, pont)} ${p(1.12, 0.1, pont)}L${p(1.12, -0.2, pont)}Q${p(0, -1.02, pont)} ${p(-1.12, -0.2, pont)}Z`} fill="#FFE2B5" stroke={C.nuit} strokeWidth={6 / Math.sqrt(pont)} strokeLinejoin="round" />{Array.from({ length: 7 }, (_, j) => { const u = -0.84 + j * 0.28, y = -0.2 - 0.41 * (1 - (u / 1.12) ** 2); return <path key={j} d={`M${p(u, y, pont)}L${p(u, y - 0.16, pont)}`} stroke={C.nuit} strokeWidth={7 / pont} />; })}</g>}
          </g>
        ); })}
        {/* Une gondole nous croise. */}
        <G x={X + (0.52 * F) / gz} y={Y + (0.56 * F) / gz} e={1.5 / gz}>
          <path d="M-60-20h84v-24h-84z" fill="#F4715C" stroke={C.nuit} strokeWidth={6} strokeLinejoin="round" />
          <path d="M-190-70Q-150 10 0 14 150 10 200-96L176-60Q120-22 0-20-120-22-166-60Z" fill={C.nuit} stroke={C.nuit} strokeWidth={6} strokeLinejoin="round" /><path d="M200-96l14-20" stroke={C.papier} strokeWidth={9} strokeLinecap="round" />
          <path d="M-130-24V-70Q-130-92-108-92H-98Q-76-92-76-70V-24Z" fill={C.papier} stroke={C.nuit} strokeWidth={6} strokeLinejoin="round" /><path d="M-127-72H-79M-127-52H-79" stroke={C.bleue} strokeWidth={9} />
          <circle cx={-103} cy={-116} r={23} fill="#FFD9B0" stroke={C.nuit} strokeWidth={6} /><path d="M-124-128V-146H-82V-128Z" fill="#FFE2B5" stroke={C.nuit} strokeWidth={6} strokeLinejoin="round" /><path d="M-124-133H-82" stroke="#F4715C" strokeWidth={8} /><path d="M-138-126H-68" stroke={C.nuit} strokeWidth={10} strokeLinecap="round" />
          <path d={`M-96-74L${-150 + 20 * Math.sin(t * 2.4)} 60`} stroke={C.nuit} strokeWidth={10} strokeLinecap="round" />
        </G>
      </g>
    </>
  );
}

/** L’épingle du jeu : le pion de chacun au bout d’une tige, son pied sur le point. `dx` : la tête s’écarte pour laisser voir le drapeau. */
function PionCarte({ p, x, y, taille, dx = 0, ...tete }: { p: Perso; x: number; y: number; taille: number; dx?: number; regard?: readonly [number, number]; clin?: number; humeur?: Humeur; rot?: number }) {
  const teinte = TEINTE[p.couleur], tige = `M${x} ${y}L${x + dx} ${y - 0.6 * taille}`;
  return (
    <>
      <path d={tige} stroke={C.encre} strokeWidth={0.13 * taille} strokeLinecap="round" /><path d={tige} stroke={teinte} strokeWidth={0.05 * taille} strokeLinecap="round" />
      <circle cx={x} cy={y} r={0.09 * taille} fill={teinte} stroke={C.encre} strokeWidth={0.045 * taille} />
      <Pion {...p} x={x + dx} y={y - 0.45 * taille} taille={taille} ombre={false} {...tete} />
    </>
  );
}
/** La carte passe sous un arc, au téléphone comme à la télé. */
const SousArc = ({ id, y, l, arc, children }: { id: string; y: number; l: number; arc: number; children: ReactNode }) => <><clipPath id={id}><path d={`M0 ${y + arc}A${l / 2} ${arc} 0 0 1 ${l} ${y + arc}V${2 * H}H0Z`} /></clipPath><g clipPath={`url(#${id})`}>{children}</g></>;
const Drapeau = ({ x, y, taille, e }: { x: number; y: number; taille: number; e: number }) => <G x={x} y={y} e={(taille / 34) * e}>{[[C.papier, 8], [C.encre, 3.6]].map(([c, l], i) => <path key={i} d="M0 0V-34L27-26L0-17" fill={c as string} stroke={c as string} strokeWidth={l} strokeLinecap="round" strokeLinejoin="round" />)}</G>;

function Regarder({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), r = av(t, k.recule, 0.85, "douce"), ou = m.mot(1, "où") - 0.15, tenue = Math.max(1.6, k.recule - 0.7), lever = av(t, 0.3 + tenue + 0.1, 0.4, "entree");
  return (
    <>
      <Ciel /><Colline t={t} y={430} />
      <Tele id="balade" x={640} y={mele(350, 232, r)} l={mele(1500, 620, r)}><Canal t={t} id="a" /></Tele>
      {/* Le titre est écrit sur une paupière, qui s’ouvre sur la vidéo. */}
      {lever < 1 && <path d={`M-20-20H1300V${mele(176, -130, lever)}Q640 ${mele(290, -20, lever)} -20 ${mele(176, -130, lever)}Z`} fill={C.papier} />}
      <Titre t={t} a={0.3} tenue={tenue} y={166} taille={124}>Balade ministère</Titre>
      {[TOM, HERO, SAMIR, LEA].map((p, i) => { const x = [170, 424, 856, 1110][i]!, q = av(t, k.recule + 0.1 + i * 0.07, 0.55, "rebond"), a = ou + i * 0.09; return (
        <G key={i}>
          <Pion {...p} x={x} y={mele(960, 666, q)} taille={200} rot={t > ou ? 9 * Math.sin((t - ou) * 4 + i) : 0} regard={t < ou ? [vers(x, 600, 640, 260)[0], -0.9] : [Math.sin((t - ou) * 5 + i * 1.4), -0.5]} humeur={t > ou ? "surpris" : undefined} clin={cligne(t, i)} />
          <G x={x} y={[526, 518, 526, 492][i]!} e={ressort(t, a)} rot={flotte(t, i, 2) * 8}><T taille={92}>?</T></G>
        </G>
      ); })}
    </>
  );
}

/** La carte occupe tout le bas de l’écran, sous un arc cerné de papier. */
const TEL = { x: 940, y: 360, h: 650, rot: 0 }, CARTE = { y: 168, l: 390, h: 676 };
function Poser({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), monte = av(t, k.ecran + 0.05, 0.5, "rebond"), tel = { ...TEL, y: mele(1200, TEL.y, monte) };
  const large: Vue = { x: 540, y: 260, k: 1.3 }, serre = centre(42.6, 12.6, 10.5), z = av(t, k.zoom, 0.85, "douce");
  // On zoome sur l’Italie : l’agrandissement est géométrique, le centre suit.
  const fois = serre.k / large.k, vue: Vue = { k: large.k * fois ** z, x: 0, y: 0 }, g = z === 0 ? 0 : (1 - 1 / fois ** z) / (1 - 1 / fois);
  vue.x = mele(large.x, serre.x, g); vue.y = mele(large.y, serre.y, g);
  const pose = k.pose + 0.02, saut = av(t, k.deplace + 0.05, 0.4, "douce"), [rx, ry] = surCarte(ROME.lat, ROME.lon, vue, CARTE.l, CARTE.h), [vx, vy] = surCarte(VENISE.lat, VENISE.lon, vue, CARTE.l, CARTE.h);
  const ex = mele(rx, vx, saut), ey = mele(ry, vy, saut) - 60 * Math.sin(Math.PI * saut), tombe = av(t, pose, 0.35, "sol"), posee = t > pose + 0.2;
  const ecran = (x: number, y: number) => surTelephone([x, CARTE.y + y], tel), rome = ecran(rx, ry), venise = ecran(vx, vy), milieu = ecran(195, 290);
  const pince = av(t, k.zoom - 0.25, 0.2) * (1 - av(t, k.zoom + 0.9, 0.2)), ouvre = mele(34, 122, z);
  const mx = trajet(t, [[0, milieu[0] + 30], [k.zoom + 0.95, rome[0], 0.35], [pose + 0.5, tel.x + 178, 0.5], [k.deplace - 0.4, venise[0], 0.35]]), my = trajet(t, [[0, 820], [k.zoom + 0.95, rome[1], 0.35], [pose + 0.5, rome[1] + 130, 0.5], [k.deplace - 0.4, venise[1], 0.35], [k.deplace + 0.5, 900, 0.6, "entree"]]), appui = (a: number) => av(t, a - 0.08, 0.08) * (1 - av(t, a + 0.14, 0.12));
  const doute = t > pose + 0.55 && t < k.deplace - 0.5;
  return (
    <>
      <Ciel /><Colline t={t} y={440} />
      <Tele id="petite" x={334} y={270} l={580}><Canal t={t} id="b" /></Tele>
      <Pion {...HERO} x={436} y={690} taille={290} regard={t < k.zoom - 0.1 || doute ? [0, -1] : [1, -0.3]} clin={cligne(t, 2)} haut={14 * Math.max(0, Math.sin(Math.PI * borne((t - k.deplace - 0.4) / 0.35)))} humeur={doute ? "concentre" : undefined} />
      <Telephone id="balade" {...tel}>
        <Ecran perso={HERO} question={t > pose + 0.3 ? ["Ton épingle", "compte déjà."] : ["Pose ton épingle", "sur la carte"]} haut={161} regard={[0, 0.8]}>
          <SousArc id="arc-tel" y={CARTE.y} l={CARTE.l} arc={34}>
            <G y={CARTE.y}>
              <Carte l={CARTE.l} h={CARTE.h} vue={vue} id="tel" rayon={0}>
                <Onde t={t} a={pose} x={rx} y={ry} r={120} /><Onde t={t} a={k.deplace} x={vx} y={vy} r={120} />
                {t > pose && <PionCarte p={HERO} x={ex} y={mele(ey - 300, ey, tombe)} taille={116} regard={[0, 0.8]} />}
              </Carte>
            </G>
          </SousArc>
          <path d={`M0 ${CARTE.y + 34}A195 34 0 0 1 390 ${CARTE.y + 34}`} fill="none" stroke={C.papier} strokeWidth={4} />
          <Bloc x={344} y={679} l={68} h={134} arc={6} coin={18}>{["M-13 0H13M0-13V13", "M-13 0H13"].map((d, i) => <Bloc key={i} y={i * 66 - 36} l={58} h={51} arc={5} coin={15} fond={C.creux} tranche={7}><path d={d} stroke={C.encre} strokeWidth={5.5} strokeLinecap="round" /></Bloc>)}</Bloc>
          <Bloc x={195} y={793} l={366} h={78} arc={12} coin={22}><Bloc y={posee ? -2 : 1} l={356} h={posee ? 62 : 68} arc={11} coin={18} fond={posee ? TEINTE[HERO.couleur] : C.creux} tranche={posee ? 7 : 0}><T y={12} taille={30} couleur={posee ? C.encre : C.douce}>J’ai fini</T></Bloc></Bloc>
        </Ecran>
      </Telephone>
      {/* Deux doigts s’écartent : la carte grandit entre eux. */}
      {pince > 0 && <><Main x={milieu[0] + ouvre * 0.62} y={milieu[1] - ouvre * 0.7 + (1 - pince) * 260} appui={pince} e={0.64} rot={-44} /><Main x={milieu[0] - ouvre * 0.62} y={milieu[1] + ouvre * 0.7 + (1 - pince) * 260} appui={pince} e={0.64} rot={-44} miroir /></>}
      {t > k.zoom + 0.95 && <Main x={mx} y={my + 6} appui={Math.max(appui(pose), appui(k.deplace))} e={0.76} rot={-50} />}
    </>
  );
}

function Reveler({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), entre = av(t, k.fin, 1.3, "sortie"), vue = centre(45.8, 13, mele(5.2, 6, entre)), but = surCarte(VENISE.lat, VENISE.lon, vue, L, H), plante = ressort(t, k.revele);
  /** Où s’écrivent les points, depuis le pied de l’épingle, et de combien la tête s’écarte. */
  const cote = [[366, -46, -58], [-274, -92, -78], [-40, 82, -30], [172, -110, 0]] as const;
  return (
    <>
      <Ciel />
      <SousArc id="arc-tele" y={152} l={L} arc={40}><Carte l={L} h={H} vue={vue} id="fin" rayon={0} /></SousArc>
      <T x={64} y={118} taille={108} ancre="g" lettre={(i) => ({ e: ressort(t, k.revele + i * 0.03) })}>Venise</T>
      {[0, 0.5].map((d) => { const u = ((t - k.revele) * 0.9 + d) % 1; return t > k.revele ? <circle key={d} cx={but[0]} cy={but[1]} r={(12 + 74 * u).toFixed(1)} fill="none" stroke={C.encre} strokeWidth={6} opacity={(1 - u).toFixed(2)} /> : null; })}
      <Eclats t={t} a={k.points + 0.45} x={but[0]} y={but[1] - 60} r={190} n={14} />
      {/* Du plus loin au plus près : le trait dit l’erreur, le nombre dit les points. */}
      {[3, 2, 1].map((i) => { const e = EPINGLES[i]!, [x, y] = surCarte(e.lat, e.lon, vue, L, H), trait = av(t, k.revele + 0.05, 0.5, "douce"); return trait > 0 && <path key={i} d={`M${x.toFixed(1)} ${y.toFixed(1)}L${mele(x, but[0], trait).toFixed(1)} ${mele(y, but[1], trait).toFixed(1)}`} stroke={C.encre} strokeWidth={8} strokeDasharray="17 17" />; })}
      {t > k.revele && <Drapeau x={but[0]} y={but[1]} taille={124} e={plante} />}
      {[3, 2, 1, 0].map((i, rang) => {
        const e = EPINGLES[i]!, [x, y] = surCarte(e.lat, e.lon, vue, L, H), pose = k.fin + 0.12 + rang * 0.08, compte = av(t, k.points + rang * 0.14, 0.6, "sortie"), gros = i === 0, gagne = gros && t > k.points + 0.45;
        const [dx, dy, ecart] = cote[i]!, joie = gros && t > k.points + 0.9 ? Math.abs(Math.sin((t - k.points) * 6)) * 14 : 0, taille = gros ? 120 : 42 + 34 * (e.points / 1000), ecrit = (n: number) => `+${Math.round(n).toString().replace(/(\d)(\d{3})$/, "$1\u00a0$2")}`, l = largeur(ecrit(e.points), taille) + 0.62 * taille;
        return (
          <G key={i}>
            <G y={-joie}><PionCarte p={e.p} x={x} y={mele(y - 520, y, av(t, pose, 0.4, "sol"))} dx={ecart} taille={gros ? 196 : 140} regard={t > k.revele && !gagne ? vers(x, y, but[0], but[1]) : [0, 0]} clin={cligne(t, i)} humeur={gagne ? "clin" : i > 1 && t > k.revele + 0.4 ? "surpris" : undefined} /></G>
            {compte > 0 && <Bloc x={x + dx} y={y + dy} l={l} h={1.4 * taille} arc={0.1 * taille} coin={0.26 * taille} fond={TEINTE[e.p.couleur]} e={ressort(t, k.points + rang * 0.14)}><T y={0.4 * taille} taille={taille}>{ecrit(e.points * compte)}</T></Bloc>}
          </G>
        );
      })}
    </>
  );
}

export const baladeMystere: Definition = {
  id: "balade-mystere",
  sol: "ciel",
  voix: [1, 2, 3].map((n) => `film.balade-mystere.${n}`),
  pauses: { 1: 0.75, 2: 0.75 },
  minima: { 2: 5.6 },
  queue: 1.35,
  musique: { fichier: "couche_observatoire.ogg", gain: -10 },
  scene: (t, m) => {
    const k = instants(m);
    return <>{t < k.ecran ? <Regarder t={t} m={m} /> : t < k.fin ? <Poser t={t} m={m} /> : <Reveler t={t} m={m} />}<Clin t={t} a={k.ecran} /><Clin t={t} a={k.fin} /></>;
  },
  sons: (m) => {
    const k = instants(m), ou = m.mot(1, "où") - 0.15;
    return [
      { t: k.recule, son: "transition", gain: -8 }, ...[0, 1, 2, 3].map((i) => ({ t: ou + i * 0.09, son: `rejoindre_${i + 3}`, gain: -10 })),
      { t: k.ecran - 0.12, son: "transition", gain: -6 }, { t: k.zoom, son: "roulette_tic", gain: -12, duree: 0.7 }, { t: k.pose, son: "clic", gain: -2 }, { t: k.pose + 0.25, son: "saut_case_2", gain: -4 }, { t: k.deplace, son: "clic", gain: -2 }, { t: k.deplace + 0.4, son: "saut_case_4", gain: -4 },
      { t: k.fin - 0.12, son: "transition", gain: -6 }, ...[0, 1, 2, 3].map((i) => ({ t: k.fin + 0.4 + i * 0.08, son: `saut_case_${i + 1}`, gain: -7 })), { t: k.points, son: "jackpot_pieces", gain: -9, duree: 0.9 }, { t: k.points + 0.5, son: "verdict_bon", gain: -5 },
    ];
  },
};

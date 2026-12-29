// « Trait pour trait ». Un même trait relie tout : du doigt au téléphone, du téléphone à la télé, puis d’un joueur au suivant.
// Les dessins sont ceux des bots du jeu (trait-pour-trait-dessins.ts), tracés point après point.
import { DESSINS, type TraitModele } from "@serveur/mini-jeux/trait-pour-trait-dessins";
import type { Definition, Montage } from "../moteur/temps";
import { av, borne, flotte, mele, ressort } from "../moteur/temps";
import { C, Ciel, cligne, Clin, Confettis, Eclats, G, H, L, Main, Onde, Pion, T, Tele, Telephone, TEINTE, Titre, TROUPE, vers } from "../moteur/dessins";
import { Crayon } from "../moteur/accessoires";
import { Clavier, doigtFrappe, Ecran, frappe, surTelephone } from "../moteur/ecrans";

const [HERO, TOM, SAMIR, LEA] = TROUPE;
const MOT = "BATEAU";
const ENCRES = [C.nuit, C.tomate, C.mandarine, C.lilas, C.boutique, C.bleue, C.rose, C.braise], TAILLES = [9, 16, 30];
/** Points : 100 tout de suite, 50 à la fin du temps (90 s). */
const gain = (s: number) => Math.round(50 + 50 * Math.max(0, 1 - s / 90));

/** Longueurs cumulées d’un dessin, pour le tracer à vitesse constante. */
function mesurer(d: readonly TraitModele[]) {
  const traits = d.map(([, , p]) => { const c = [0]; for (let i = 2; i < p.length; i += 2) c.push(c[c.length - 1]! + Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!)); return c; });
  return { traits, total: traits.reduce((s, c) => s + c[c.length - 1]! + 60, 0) };
}
const MESURES = new Map<readonly TraitModele[], ReturnType<typeof mesurer>>();
/** Le dessin tracé à `q` (0 à 1), et la pointe du doigt. */
function etat(d: readonly TraitModele[], q: number) {
  const m = MESURES.get(d) ?? mesurer(d); MESURES.set(d, m);
  let reste = q * m.total, pointe: [number, number] = [d[0]![2][0]!, d[0]![2][1]!], encre = d[0]![0], leve = 0;
  const lignes = d.map(([c, taille, p], i) => {
    const cumul = m.traits[i]!, long = cumul[cumul.length - 1]!;
    if (reste <= 0) return null;
    const s = Math.min(reste, long); let k = 1;
    while (k < cumul.length - 1 && cumul[k]! < s) k++;
    const u = borne((s - cumul[k - 1]!) / Math.max(1e-6, cumul[k]! - cumul[k - 1]!)), fin: [number, number] = [mele(p[2 * k - 2]!, p[2 * k]!, u), mele(p[2 * k - 1]!, p[2 * k + 1]!, u)];
    pointe = fin; encre = c;
    if (reste > long && reste < long + 60 && d[i + 1]) { const v = (reste - long) / 60, n = d[i + 1]![2]; pointe = [mele(fin[0], n[0]!, v), mele(fin[1], n[1]!, v)]; leve = Math.sin(Math.PI * v); encre = d[i + 1]![0]; }
    reste -= long + 60;
    return `<${c},${TAILLES[taille]}>M${Array.from({ length: k }, (_, j) => `${p[2 * j]!.toFixed(1)} ${p[2 * j + 1]!.toFixed(1)}`).join("L")}L${fin[0].toFixed(1)} ${fin[1].toFixed(1)}`;
  });
  return { lignes, pointe, encre, leve };
}
/** Une feuille de papier de côté `l`, avec le dessin. */
function Feuille({ x, y, l, dessin, q, rot = 0, e = 1 }: { x: number; y: number; l: number; dessin: string; q: number; rot?: number; e?: number }) {
  const { lignes } = etat(DESSINS[dessin]!, q);
  return <G x={x} y={y} e={(l / 512) * e} rot={rot}><rect x={-256} y={-256} width={512} height={512} rx={22} fill={C.lampe} stroke={C.nuit} strokeWidth={10} />{lignes.map((s, i) => { if (!s) return null; const [, c, w, tr] = /^<(\d),(\d+)>(.*)$/.exec(s)!; return <path key={i} transform="translate(-256 -256)" d={tr} fill="none" stroke={ENCRES[+c!]} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />; })}</G>;
}
const Cases = ({ x, y, mot, ecrit, l, pas, juste = 0 }: { x: number; y: number; mot: string; ecrit: string; l: number; pas: number; juste?: number }) => <>{[...mot].map((_, i) => { const c = ecrit[i]; return <G key={i} x={x + (i - (mot.length - 1) / 2) * pas} y={y - 10 * Math.max(0, Math.sin(Math.PI * borne((juste - i * 0.06) / 0.3)))}><rect x={-l / 2} y={-l / 2} width={l} height={l} rx={l * 0.2} fill={juste > 0 ? C.pomme : c ? C.releve : C.nuit} stroke={c ? C.lampe : C.trait} strokeWidth={l * 0.07} />{c && <T y={l * 0.24} taille={l * 0.66} police="texte" couleur={juste > 0 ? C.nuit : C.lampe}>{c}</T>}</G>; })}</>;

function instants(m: Montage) {
  const trace = m.mot(1, "dessine") - 0.55, devine = m.mot(1, "Les") - 0.1, fin = m.v(2).a + 0.1;
  const clavier = m.v(2).a - 0.25, ecrit = m.mot(2, "Écris") + 0.15, envoi = m.mot(2, "savoir") + 0.42, points = m.mot(2, "Plus") - 0.05, gagnes = m.mot(2, "gagnes") + 0.1;
  const tour = m.v(3).a - 0.3;
  return { trace, devine, fin, clavier, ecrit, envoi, points, gagnes, tour };
}
const Terre = () => <path d={`M-20 650Q640 604 1300 650V${H + 20}H-20Z`} fill={C.releve} stroke={C.nuit} strokeWidth={6} />;
const Palette = ({ encre }: { encre: number }) => <>{ENCRES.map((c, i) => { const x = 55 + (i % 4) * 93, y = 690 + Math.floor(i / 4) * 78, la = i === encre; return <G key={i} x={x} y={y}><rect x={-40} y={-33} width={80} height={66} rx={12} fill={la ? C.lampe : C.releve} /><path d="M-13 30V-6L0-26 13-6V30Z" fill={la ? c : C.lampe} stroke={la ? c : C.lampe} strokeWidth={3} strokeLinejoin="round" /><path d="M-6.500-16L0-26 6.500-16Z" fill={c} stroke={c} strokeWidth={5} strokeLinejoin="round" /></G>; })}</>;

const TEL = { x: 262, y: 640, h: 1090, rot: 0 };
function Dessiner({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), entre = av(t, 0.35, 0.6, "rebond"), tel = { ...TEL, y: mele(1400, TEL.y, entre) }, q = av(t, k.trace, k.fin - k.trace, "lin") * 0.86, e = etat(DESSINS[MOT]!, q);
  const [px, py] = surTelephone([20 + (e.pointe[0] / 512) * 350, 178 + (e.pointe[1] / 512) * 350], tel), pose = av(t, k.trace - 0.3, 0.28);
  return (
    <>
      <Ciel t={t} /><Terre />
      <Tele id="t1" x={860} y={mele(-420, 334, av(t, 0.45, 0.6, "rebond"))} l={660}><rect width={L} height={H} fill={C.nuit} /><Feuille x={640} y={360} l={680} dessin={MOT} q={q} /></Tele>
      {[TOM, SAMIR, LEA].map((p, i) => { const x = [600, 860, 1120][i]!, a = k.devine + i * 0.16, doute = t > a; return (
        <G key={i}>
          <Pion {...p} x={x} y={712} taille={150} regard={vers(x, 620, 860, 300)} sourcils={doute ? 0.4 : 0} rot={doute ? 8 * Math.sin((t - a) * 5 + i) : 0} clin={cligne(t, i)} haut={18 * Math.max(0, Math.sin(Math.PI * borne((t - a) / 0.35)))} />
          <G x={x + 74} y={560} e={ressort(t, a)} rot={flotte(t, i, 2) * 8}><T y={26} taille={80} contour={9} couleur={TEINTE[p.couleur]}>?</T></G>
        </G>
      ); })}
      <Telephone id="t2" {...tel}><Ecran perso={HERO} titre="À TOI !"><T x={196} y={82} taille={19} police="texte" ancre="g" couleur={C.nuit}>Dessine</T><T x={196} y={110} taille={30} police="texte" ancre="g" couleur={C.nuit}>{MOT}</T><Feuille x={195} y={353} l={350} dessin={MOT} q={q} /><Palette encre={e.encre} /></Ecran></Telephone>
      <Main x={mele(420, px, pose)} y={mele(900, py - e.leve * 26, pose)} appui={pose * (1 - 0.7 * e.leve)} e={0.95} />
      <Titre t={t} a={0.25} tenue={2.3} x={860} y={78} taille={66} max={720}>Trait pour trait</Titre>
    </>
  );
}

function Deviner({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), f = frappe(t, MOT, k.ecrit, k.envoi - 0.35, k.envoi), tel = { x: 975, y: mele(1300, 376, av(t, k.clavier + 0.05, 0.5, "rebond")), h: 800, rot: 0 }, q = 0.86 + 0.14 * av(t, k.clavier, 1.4, "lin"), juste = t - k.envoi - 0.1;
  const [dx, dy] = surTelephone(f.vers === ">" && f.q > 0.5 ? [195, 440 + 268 + 0] : doigtFrappe(f, 440), { ...tel, y: 376 }), part = av(t, k.envoi + 0.3, 0.4, "entree"), classe = av(t, k.points - 0.05, 0.45, "douce");
  // Le premier à trouver gagne plus : chacun trouve à son tour.
  const files = [{ p: TOM, a: k.envoi + 0.15, s: 9 }, { p: LEA, a: k.points + 0.45, s: 38 }, { p: SAMIR, a: k.gagnes, s: 74 }];
  return (
    <>
      <Ciel t={t} graine={4} /><Terre />
      <Tele id="t3" x={mele(400, 640, classe)} y={mele(250, 214, classe)} l={mele(640, 560, classe)}><rect width={L} height={H} fill={C.nuit} /><Feuille x={640} y={360} l={680} dessin={MOT} q={q} /></Tele>
      {files.map(({ p, a, s }, i) => { const x = mele([400, 130, 670][i]!, [640, 250, 1030][i]!, classe), fait = t > a, pts = gain(s); return (
        <G key={i}>
          <Pion {...p} x={x} y={708} taille={mele(i === 0 ? 210 : 150, 210, classe)} regard={fait ? [0, -0.8] : vers(x, 600, 480, 280)} sourcils={!fait && t > k.points ? -0.6 : 0} clin={cligne(t, i + 2)} haut={fait ? Math.abs(Math.sin((t - a) * 6.4)) * 64 * Math.exp(-1.1 * (t - a)) : 0} />
          <Eclats t={t} a={a} x={x} y={560} n={12} r={190} couleurs={[TEINTE[p.couleur], C.lampe]} />
          {fait && <G x={mele(x + 150, x, classe)} y={mele(560, 474, classe)} e={ressort(t, a)}><T taille={mele(80, 58 + (pts - 50) * 1.05, classe)} contour={10} couleur={TEINTE[p.couleur]}>{`+${pts}`}</T></G>}
        </G>
      ); })}
      <G y={av(t, k.points - 0.15, 0.4, "entree") * 900}>
        <Telephone id="t4" {...tel} couleur={C.tomate}>
          <Ecran perso={TOM} titre="À TOI !" suite="Devine le dessin">
            <Feuille x={195} y={250} l={214} dessin={MOT} q={q} /><Cases x={195} y={398} mot={MOT} ecrit={f.ecrit} l={48} pas={58} juste={Math.max(0, juste)} />
            <Clavier perso={TOM} appui={f.appui} y0={440} pret={f.ecrit.length === MOT.length} />
          </Ecran>
        </Telephone>
        <Onde t={t} a={k.envoi} x={dx} y={dy} r={110} couleur={C.tomate} />
        <Main x={dx + 6} y={mele(mele(900, dy, av(t, k.ecrit - 0.5, 0.45)), 940, part)} appui={f.pose} couleur={C.tomate} e={0.82} />
      </G>
    </>
  );
}

/** D’un joueur au suivant : 0,4 s de vol, puis le dessin. */
const PAS = 0.78;
/** Le crayon passe de main en main, et chacun fait son dessin. */
function Tourner({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), qui = [{ p: HERO, d: MOT }, { p: TOM, d: "CACTUS" }, { p: SAMIR, d: "MAISON" }, { p: LEA, d: "ESCARGOT" }] as const, pas = PAS, x = (i: number) => 175 + i * 310;
  const u = borne((t - k.tour - 0.3) / pas, 0, 3), i = Math.min(2, Math.floor(u)), v = u >= 3 ? 1 : borne((u - i) / 0.55), s = av(v, 0, 1, "douce");
  // La mine suit le trait en cours ; entre deux joueurs, le crayon vole d’une feuille à l’autre.
  const avance = (j: number) => (j === 0 ? 1 : av(t, k.tour + 0.3 + (j - 1 + 0.55) * pas, j === 3 ? 0.9 : 0.45 * pas + 0.12, "lin")), mine = (j: number): [number, number] => { const [a, b] = etat(DESSINS[qui[j]!.d]!, avance(j)).pointe; return [x(j) + (a - 256) * (270 / 512), 232 + (b - 256) * (270 / 512)]; };
  const [ax, ay] = mine(i), [bx, by] = mine(i + 1), cx = mele(ax, bx, s), cy = mele(ay, by, s) - 130 * Math.sin(Math.PI * s);
  return (
    <>
      <Ciel t={t} graine={7} /><Terre />
      {qui.map(({ p, d }, j) => { const recu = k.tour + 0.3 + (j - 1 + 0.55) * pas, a = j === 0 ? k.tour - 1 : recu, e = av(t, j === 0 ? k.tour + 0.05 : a - 0.05, 0.4, "rebond"), ici = j === 0 ? t < k.tour + 0.3 + 0.2 * pas : t > a && (j === 3 || t < a + pas * 0.5); return (
        <G key={j}>
          {e > 0 && <Feuille x={x(j)} y={232} l={270} dessin={d} q={avance(j)} rot={[-3, 2, -2, 3][j]!} e={e} />}
          <Pion {...p} x={x(j)} y={704} taille={190} regard={ici ? [0, -1] : vers(x(j), 610, cx, cy)} clin={cligne(t, j)} haut={ici ? 26 * Math.abs(Math.sin((t - k.tour) * 8)) : 0} />
        </G>
      ); })}
      <Crayon x={cx} y={cy} taille={150} couleur={TEINTE[qui[v > 0.5 ? i + 1 : i]!.p.couleur]} rot={28 + 360 * s} />
      <Confettis t={t} a={k.tour + 0.9 + 3 * pas} n={40} />
    </>
  );
}

export const traitPourTrait: Definition = {
  id: "trait-pour-trait",
  voix: [1, 2, 3].map((n) => `film.trait-pour-trait.${n}`),
  pauses: { 1: 0.8, 2: 0.95 },
  queue: 2.1,
  musique: { fichier: "couche_potager.ogg", gain: -10 },
  scene: (t, m) => {
    const k = instants(m);
    return <>{t < k.clavier ? <Dessiner t={t} m={m} /> : t < k.tour ? <Deviner t={t} m={m} /> : <Tourner t={t} m={m} />}<Clin t={t} a={k.clavier} /><Clin t={t} a={k.tour} /></>;
  },
  sons: (m) => {
    const k = instants(m), f = [...MOT].map((_, i) => k.ecrit + ((k.envoi - 0.35 - k.ecrit) * i) / (MOT.length - 1)), pas = PAS;
    return [
      { t: k.trace, son: "clic", gain: -8 }, ...[0, 1, 2].map((i) => ({ t: k.devine + i * 0.16, son: `rejoindre_${i + 2}`, gain: -10 })), { t: k.clavier - 0.12, son: "transition", gain: -7 },
      ...f.map((a, i) => ({ t: a, son: "clic", gain: -7, vitesse: 1 + 0.05 * (i % 3) })), { t: k.envoi, son: "clic", gain: -2 }, { t: k.envoi + 0.13, son: "verdict_bon", gain: -4 }, { t: k.points + 0.45, son: "pret", gain: -6 }, { t: k.gagnes, son: "pret", gain: -8, vitesse: 0.88 },
      { t: k.tour - 0.12, son: "transition", gain: -7 }, ...[0, 1, 2].map((i) => ({ t: k.tour + 0.3 + (i + 0.55) * pas, son: `saut_case_${i + 1}`, gain: -5 })),
    ];
  },
};

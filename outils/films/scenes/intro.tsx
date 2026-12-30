// « Le but du jeu ». Un seul fil : la comète lance son dé, avance, s’offre un Blink, et la troupe attrape ses téléphones.
// Tout se passe au grand jour, sur la colline. Une seule nuit, celle du Blink : on plonge dans sa pupille, le podium s’y joue,
// et un clin d’œil ramène le jour.
import type { Definition, Montage } from "../moteur/temps";
import { av, borne, COURBES, flotte, mele, ressort, sauts, trajet } from "../moteur/temps";
import { Blink, Bourse, C, Case, Ciel, cligne, Clin, Colline, Confettis, De, Eclats, G, Gain, Image, L, lancer, Main, Onde, paupiere, Piece, Pion, SOL, SOLS, Telephone, TEINTE, T, TROUPE, vers, Vol } from "../moteur/dessins";
import { Bocal, Bombe, Canon, Coffre, Coeur, Crayon, Epingle, Jeton, PieceBocal } from "../moteur/accessoires";
import { EcranTour, Feuille, surTelephone } from "../moteur/ecrans";

const HERO = TROUPE[0];
/** Le chemin du premier tour : des cases +4 et +2, puis le Blink. */
const CASES = ["depart", "petite", "bleue", "petite", "bleue", "petite", "bleue", "bleue", "petite", "bleue", "petite", "blink", "bleue", "petite", "bleue"] as const;
const BLINK = CASES.indexOf("blink");
const cx = (i: number) => 164 + i * 224;
const cy = (i: number) => 572 + 14 * Math.sin(i * 1.3);
const PRIX = 20;

function instants(m: Montage) {
  const lance = m.mot(2, "Lance") + 0.12, roule = 0.72, pas = 0.36;
  const depart = lance + roule + 0.12, pose = depart + 4 * pas;
  const course = m.v(2).b + 0.28, arrivee = m.mot(3, "achète") - 0.12, paye = arrivee + 0.2, vole = paye + 0.62;
  const plonge = m.mot(3, "Celui") - 0.42, podium = plonge + 0.4;
  const clin1 = m.v(4).a - 0.22, clin2 = m.v(5).a - 0.2;
  return { lance, roule, pas, depart, pose, course, arrivee, paye, vole, plonge, podium, clin1, clin2, tels: m.mot(5, "Prenez") - 0.2 };
}

/** La rangée du début, le même vide entre deux pions. Le chemin y reprend la comète. */
const RANG = { x: [117, 271, 434, 602, 755, 914, 1068, 1177], y: 656, taille: 150 };

function Accueil({ t, m }: { t: number; m: Montage }) {
  const fin = m.v(2).a - 0.35, l = 760, e = l / 475.88, x0 = 640 - 238 * e, y0 = -6, vole = av(t, 0.85, 0.5, "douce"), part = av(t, fin, 0.45, "recul");
  const oeil = { x: mele(640, x0 + 218.7 * e, vole), y: mele(300, y0 + 62.6 * e, vole), l: mele(680, 56.4 * e, vole) };
  const clin = Math.max(1 - av(t, 0.3, 0.26), t > 1.75 ? Math.sin(Math.PI * borne((t - 1.75) / 0.3)) : 0);
  return (
    <>
      <G y={-part * 480}>
        {/* L’œil du logo est recouvert : c’est le Blink qui vient se poser sur le i. */}
        {t > 1.02 && <G x={x0 + 238 * e} y={y0 + 145 * e} e={ressort(t, 1.02, 7, 1.6)}><Image nom="da/logo-empile-lampe.svg" x={-238 * e} y={-145 * e} l={l} /><rect x={-48 * e} y={-106 * e} width={57 * e} height={41 * e} fill={SOL.pale} /></G>}
        <Blink {...oeil} clin={clin} regard={[flotte(t, 1) * 0.4 * (1 - vole), 0.2 * (1 - vole)]} />
      </G>
      <Colline t={t} y={556} />
      {TROUPE.map((p, i) => {
        const a = 0.62 + i * 0.085, x = RANG.x[i]!, hop = Math.max(0, Math.sin(Math.PI * borne((t - m.mot(1, "Party") - 0.12 - i * 0.03) / 0.42))), entre = av(t, a, 0.5, "rebond"), sort = i === 0 ? 0 : av(t, fin + 0.03 * i, 0.4, "recul");
        const y = RANG.y + (1 - entre) * 260 + sort * 260;
        return i === 0 && t > fin ? null : <Pion key={i} {...p} x={x} y={y} taille={RANG.taille} haut={hop * 90} ecrase={1 + hop * 0.1 - 0.12 * Math.exp(-8 * Math.abs(t - a - 0.4))} regard={vers(x, y - 80, 640, 180)} clin={cligne(t, i)} />;
      })}
    </>
  );
}

/** La crête du chemin ondule : on voit qu’on avance. */
const CRETE = `M-60 900${Array.from({ length: 90 }, (_, i) => `L${i * 40 - 60} ${(470 + 20 * Math.sin(i * 0.2)).toFixed(1)}`).join("")}V900Z`;
const ROUTE = CASES.map((_, i) => `${i ? "L" : "M"}${cx(i)} ${(cy(i) + 8).toFixed(1)}`).join("");

function Chemin({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), debut = m.v(2).a - 0.35;
  // De la première case à la quatrième, puis au Blink à toute allure : les pièces de plusieurs tours.
  // La comète se pose au fond de la case : le nombre reste lisible à ses pieds.
  const course = 7, ecart = (k.arrivee - k.course) / course;
  const points = [0, k.depart + k.pas, k.depart + 2 * k.pas, k.depart + 3 * k.pas, k.pose, ...Array.from({ length: course }, (_, i) => k.course + (i + 1) * ecart)].map((t, i) => ({ t, x: cx(i), y: cy(i) - 34 }));
  const vite = t > k.course - 0.1, s = sauts(t, points, vite ? ecart * 0.96 : 0.32, vite ? 60 : 92);
  const installe = av(t, debut, 0.45, "douce");
  const heros = { x: mele(RANG.x[0]!, s.x, installe), y: mele(RANG.y, s.y, installe), taille: mele(RANG.taille, 190, installe) };
  const camera = (u: number) => trajet(u, [[0, 0], [k.depart + 0.3, cx(4) - 560, 1.6, "douce"], [k.course, cx(BLINK) - 600, k.arrivee - k.course + 0.35, "douce"]]), cam = camera(t);
  const bourse = t < k.pose + 0.5 ? 4 * av(t, k.pose + 0.15, 0.35, "lin") : t < k.paye ? mele(4, 24, av(t, k.course, k.arrivee - k.course, "lin")) : mele(24, 24 - PRIX, av(t, k.paye + 0.1, 0.5, "lin"));
  const blink = { x: cx(BLINK), y: 238 + flotte(t, 3) * 8 }, pris = av(t, k.vole, 0.42, "douce");
  const oeil = { x: mele(blink.x, heros.x, pris) - cam, y: mele(blink.y, heros.y - 246, pris) - 60 * Math.sin(Math.PI * pris), l: mele(300, 200, pris) };
  const plonge = borne((t - k.plonge) / 0.42), zoom = plonge > 0 ? Math.exp(COURBES.entree(plonge) * 4.5) : 1, q = COURBES.douce(plonge);
  const de = lancer(t, k.lance, k.roule, 4, 3), vol = av(t, k.lance, 0.5, "sortie"), deParti = av(t, k.pose + 0.1, 0.3, "entree");
  const telX = 1056, telY = trajet(t, [[0, 1160], [debut + 0.05, 362, 0.5, "rebond"], [k.lance + 0.55, 1200, 0.5, "recul"]]);
  const doigt = surTelephone([215, 712], { x: telX, y: telY, h: 624, rot: 4 });
  // On vise un point de la pupille à l’écart du reflet : à la fin, elle remplit l’écran toute seule.
  const vise = [-7, 5].map((v) => (v * oeil.l) / 120), centre = [mele(oeil.x + vise[0]!, 640, q) - vise[0]! * zoom, mele(oeil.y + vise[1]!, 360, q) - vise[1]! * zoom];
  const creux = (i: number) => { const u = t - (points[i]?.t ?? 1e9); return i && u > 0 && u < 0.4 ? 12 * Math.exp(-8 * u) : 0; };
  return (
    <>
      <G x={-cam} y={(1 - installe) * 340}>
        <path d={CRETE} fill={SOL.vif} />
        <path d={ROUTE} fill="none" stroke={SOL.pale} strokeWidth={44} strokeLinejoin="round" strokeLinecap="round" />
        {CASES.map((c, i) => (Math.abs(cx(i) - cam - L / 2) > L / 2 + 160 ? null : <Case key={i} type={c} x={cx(i)} y={cy(i)} r={c === "blink" ? 104 : c === "bleue" ? 90 : 84} gain={c === "bleue" ? "+4" : c === "petite" ? "+2" : undefined} enfonce={creux(i)} />))}
      </G>
      {t > k.course - 0.05 && t < k.arrivee && Array.from({ length: 10 }, (_, i) => { const a = k.course + (i / 10) * (k.arrivee - k.course); return <Vol key={i} t={t} a={a} de={[sauts(a, points, ecart * 0.96).x - camera(a), 490]} vers={[96, 92]} n={2} ecart={0.05} duree={0.45} taille={52} graine={i} fleche={40} />; })}
      <Vol t={t} a={k.pose + 0.05} de={[cx(4) - cam, 490]} vers={[96, 92]} n={4} taille={52} fleche={40} />
      <Eclats t={t} a={k.vole + 0.4} x={heros.x - cam} y={heros.y - 246} n={18} r={260} couleurs={[C.blink]} trait={12} />
      <Pion {...HERO} x={heros.x - cam * installe} y={heros.y} taille={heros.taille} haut={s.haut} ecrase={s.ecrase * (1 + 0.16 * Math.sin(Math.PI * borne((t - k.vole - 0.35) / 0.4)))} regard={t < k.lance + 0.5 ? [0.8, -0.5] : t < k.depart ? [0.5, -0.9] : t > k.arrivee ? [0, -1] : [1, 0]} clin={t > k.vole ? 0 : cligne(t, 1)} />
      <Gain t={t} a={k.pose + 0.02} x={cx(4) - cam} y={342} texte="+4" taille={100} tenue={0.75} />
      <Vol t={t} a={k.paye} de={[96, 92]} vers={[blink.x - cam, blink.y]} n={8} ecart={0.05} duree={0.45} taille={52} fleche={-60} />
      <Eclats t={t} a={k.lance + k.roule} x={650} y={142} r={190} />
      {t > k.lance && <De x={mele(telX, 650, vol)} y={mele(520, 142, vol) - 60 * Math.sin(Math.PI * vol) - deParti * 400} taille={mele(90, 188, vol)} {...de} ecrase={1 - 0.2 * Math.exp(-9 * Math.max(0, t - k.lance - k.roule)) * (t > k.lance + k.roule ? 1 : 0)} />}
      {telY < 1150 && <Telephone id="intro" x={telX} y={telY} h={624} rot={4} couleur={C.pomme}><EcranTour perso={HERO} cases={BLINK} appui={av(t, k.lance - 0.1, 0.1) * (1 - av(t, k.lance + 0.12, 0.12))} parti={t > k.lance + 0.1 ? 1 : 0} /></Telephone>}
      {telY < 1150 && <><Onde t={t} a={k.lance} x={doigt[0]} y={doigt[1]} r={130} /><Main x={doigt[0]} y={doigt[1] + 14 + trajet(t, [[0, 300], [debut + 0.2, 0, 0.5, "sortie"]])} appui={av(t, k.lance - 0.12, 0.12) * (1 - av(t, k.lance + 0.14, 0.16))} couleur={C.pomme} /></>}
      <Bourse x={48} y={92} n={bourse} taille={64} couleur={C.pomme} blinks={pris >= 1 ? 1 : 0} e={ressort(t, k.pose - 0.4)} />
      {t > k.course + 0.5 && t < k.vole + 0.4 && <G x={blink.x - cam + 290} y={blink.y} op={1 - av(t, k.vole - 0.1, 0.2)} e={ressort(t, k.course + 0.5)}><rect x={-112} y={-48} width={224} height={96} rx={48} fill={C.papier} /><T x={-36} y={24} taille={68}>{PRIX}</T><Piece x={54} taille={64} /></G>}
      <Blink x={centre[0]} y={centre[1]} l={oeil.l * zoom} clin={plonge > 0 ? 0 : cligne(t, 5)} />
    </>
  );
}

/** Les marches à la couleur de chacun, comme à la fin de la partie. `ronde` : où flottent ses Blinks, autour de sa tête. */
const PODIUM = [
  { p: TROUPE[2], x: 296, rang: 2, ronde: [[-80, -240], [80, -240]] }, { p: HERO, x: 640, rang: 1, ronde: [[-92, -230], [92, -230], [0, -312]] }, { p: TROUPE[1], x: 984, rang: 3, ronde: [[0, -228]] },
] as const;
function Podium({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), chute = (r: number) => k.podium + 0.42 + r * 0.42, gagne = m.mot(3, "gagne");
  return (
    <>
      <Ciel fond={C.nuit} />
      <G op={av(t, k.podium, 0.4)}><Ciel t={t} fond={C.nuit} graine={6} n={40} bas={440} /></G>
      {/* La nuit s’éclaire autour de la gagnante. */}
      <circle cx={640} cy={330} r={(760 * av(t, gagne - 0.15, 0.5)).toFixed(1)} fill={C.outremer} />
      <Colline t={t} y={610} fond={C.releve} />
      <Confettis t={t} a={gagne - 0.05} n={50} duree={2} />
      {PODIUM.map(({ p, x, rang, ronde }, j) => {
        const premier = rang === 1, pris = ronde.filter((_, r) => t > chute(r) + 0.24).length;
        const h = trajet(t, [[0, 0], [k.podium + 0.05 + j * 0.05, 88, 0.35, "rebond"], ...ronde.map((_, r) => [chute(r) + 0.26, 88 + 48 * (r + 1), 0.22, "rebond"] as const)]);
        const joie = premier && t > gagne ? Math.abs(Math.sin((t - gagne) * 6.2)) * 54 : 0, y = 686 - h;
        return (
          <G key={j}>
            {h > 1 && <path d={paupiere(304, h, Math.min(26, h * 0.3))} transform={`translate(${x - 152} ${y.toFixed(1)})`} fill={TEINTE[p.couleur]} />}
            <G x={x} y={y + 76} e={ressort(t, gagne)}><circle r={42} fill={C.papier} /><T y={22} taille={62}>{rang}</T></G>
            <Pion {...p} x={x} y={y + 6} taille={230} haut={joie} ecrase={1 + joie / 500 - 0.1 * Math.exp(-7 * Math.abs(t - chute(pris - 1) - 0.26))} regard={premier ? [0, -1] : t > gagne - 0.3 ? [j ? -1 : 1, -0.6] : [0, -1]} humeur={t < gagne ? undefined : premier ? "clin" : "decu"} clin={cligne(t, j)} />
            {ronde.map(([dx, dy], r) => (t > chute(r) ? <Blink key={r} x={x + dx} y={mele(-60, y + dy - joie, av(t, chute(r), 0.26, "entree"))} l={140} cils={C.blink} clin={t > gagne + 0.3 + r * 0.1 ? Math.sin(Math.PI * borne((t - gagne - 0.3 - r * 0.1) / 0.3)) : 0} /> : null))}
          </G>
        );
      })}
    </>
  );
}

const GAINS = [15, 11, 8, 4];
/** Une pièce vue par la tranche : chacun monte sur la pile de ce qu’il gagne, comme sur l’écran « Les gains ». */
const CRAN = 9;
const Tranche = ({ x, y }: { x: number; y: number }) => (
  <G x={x} y={y}><rect x={-56} y={-CRAN - 3} width={112} height={CRAN + 3} rx={6} fill={C.argent} stroke={C.nuit} strokeWidth={3.5} />{[-36, -22, -8, 6, 20, 34].map((d) => <path key={d} d={`M${d} ${-CRAN - 1}V-2`} stroke={C.argentFonce} strokeWidth={4} />)}</G>
);
/** Le bas de chaque dessin, sous ou sur la ligne des pieds : sans lui, le soleil s’enfonce dans sa pile. */
const PIED = [-10, 5, 11, -26];
const POT = { largeur: 620, hauteur: 560, coin: 124, col: 230 };
function MiniJeu({ t, m }: { t: number; m: Montage }) {
  const a = m.v(4).a, rapporte = m.mot(4, "rapporte"), arret = m.mot(4, "mini-jeu") + 0.5, n = 8;
  const emblemes = [
    <Bombe key={0} taille={150} lettres="MOU" t={t} />, <Coffre key={1} taille={150} />, <Canon key={2} x={-4} taille={138} />, <Epingle key={3} y={62} taille={118} couleur={C.tomate} />,
    <G key={4} x={-4}><path d="M-34 44V-44L44-60V30" fill="none" stroke={C.nuit} strokeWidth={15} strokeLinejoin="round" /><ellipse cx={-50} cy={46} rx={24} ry={18} fill={C.nuit} /><ellipse cx={28} cy={32} rx={24} ry={18} fill={C.nuit} /></G>,
    <Coeur key={5} taille={128} />, <Crayon key={6} x={-46} y={64} l={160} couleur={C.store} rot={36} />,
    <G key={7} y={64}><Bocal id="i" e={0.21} forme={POT}>{[[140, 456], [310, 468], [480, 456], [226, 322], [400, 330]].map(([x, y], i) => <PieceBocal key={i} x={x!} y={y!} taille={210} pose={i} />)}</Bocal></G>,
  ];
  // Chaque jeton a le sol de son mini-jeu.
  const fonds = (["peche", "menthe", "peche", "ciel", "lilas", "rose", "lilas", "rose"] as const).map((s) => SOLS[s][1]);
  // Les mini-jeux filent, ralentissent et s’arrêtent sur la bombe. Elle reste seule.
  const file = mele(0, 16, COURBES.sortie(borne((t - a - 0.42) / (arret - a - 0.42)))), arrive = av(t, a + 0.34, 0.35, "rebond"), boum = ressort(t, arret, 6, 1.6), reste = 1 - av(t, arret, 0.3);
  return (
    <>
      <Ciel />
      <Colline t={t} y={540} />
      <Eclats t={t} a={arret} x={640} y={166} n={18} r={280} />
      {GAINS.map((_, i) => <Vol key={i} t={t} a={rapporte + i * 0.06} de={[640, 210]} vers={[250 + i * 260, 580]} n={[9, 7, 5, 3][i]} ecart={0.06} duree={0.5} fleche={60} taille={52} graine={i} />)}
      <G y={mele(-290, 0, arrive)}>
        {Array.from({ length: 24 }, (_, i) => { const x = 640 + (i - file) * 250, elu = i === 16; return Math.abs(x - L / 2) > L / 2 + 120 ? null : <Jeton key={i} x={x} y={166} r={100} fond={fonds[i % n]!} e={elu ? 1 + 0.26 * boum : reste} rot={elu ? 0 : (i - file) * 3}>{emblemes[i % n]}</Jeton>; })}
      </G>
      {TROUPE.slice(0, 4).map((p, i) => {
        const x = 250 + i * 260, tour = a + 0.02 + i * 0.13, hop = Math.max(0, Math.sin(Math.PI * borne((t - tour) / 0.32))), recoit = rapporte + 0.35 + i * 0.12, joie = t > recoit ? Math.abs(Math.sin((t - recoit) * 7)) * 34 * Math.exp(-0.7 * (t - recoit)) : 0;
        const pile = Math.floor(GAINS[i]! * borne((t - rapporte - i * 0.06 - 0.45) / ([9, 7, 5, 3][i]! * 0.06))), y = 600 - pile * CRAN + PIED[i]! * borne(pile / 2);
        return (
          <G key={i}>
            {t < a + 0.9 && <De x={x} y={367 - 16 * hop} taille={72} valeur={[3, 6, 2, 5][i]!} rot={(1 - av(t, tour - 0.15, 0.4)) * -200} op={av(t, tour - 0.15, 0.1) * (1 - av(t, a + 0.62, 0.2))} />}
            {Array.from({ length: pile }, (_, j) => <Tranche key={j} x={x + [0, 4, -4, 2, -2][(j * 3 + i) % 5]!} y={600 - j * CRAN} />)}
            <Pion {...p} x={x} y={y} taille={190} haut={hop * 32 + joie} ombre={pile === 0} ecrase={1 + 0.12 * hop} regard={t < a + 0.4 ? [0, -0.6] : t > recoit && i ? vers(x, y - 80, 250, 400) : vers(x, 520, 640, 166)} humeur={i === 0 && t > recoit ? "clin" : undefined} clin={cligne(t, i + 2)} />
            <G x={x} y={678} e={ressort(t, recoit)}><T taille={80}>{`+${GAINS[i]}`}</T></G>
          </G>
        );
      })}
    </>
  );
}

/** Huit des dix cases du plateau se retournent, dans cet ordre : on voit leur forme et leur couleur, pas leur secret. */
const NEUVES = [[2, "boutique"], [6, "chaos"], [4, "serre"], [9, "vol_blink"], [0, "citerne"], [7, "lunette"], [3, "cadeau"], [5, "cueillette"]] as const;
function Suite({ t, m }: { t: number; m: Montage }) {
  const a = m.v(5).a, k = instants(m), petit = m.mot(5, "petit"), parti = m.mot(5, "parti");
  const leve = av(t, k.tels, 0.5, "douce");
  return (
    <>
      <Ciel />
      {/* On lève les yeux : le plateau descend, le Blink arrive, les téléphones montent. */}
      <Colline t={t} y={mele(96, 596, leve)} courbe={mele(36, 74, leve)} />
      <G y={leve * 560}>
        <path d="M-40 292H1050C1270 292 1290 540 1090 540H-40" fill="none" stroke={SOL.pale} strokeWidth={48} />
        {Array.from({ length: 10 }, (_, i) => {
          const pres = i > 4, e = pres ? 1 : 0.88, x = 640 + ((i % 5) - 2) * 240 * e, y = pres ? 524 : 278, rang = NEUVES.findIndex(([n]) => n === i);
          const q = rang < 0 ? 0 : av(t, a + 0.5 + rang * ((petit + 0.7 - a - 0.4) / 8), 0.34, "douce"), vue = q > 0.5;
          return <Case key={i} type={vue ? NEUVES[rang]![1] : "petite"} x={x} y={y - 46 * Math.sin(Math.PI * q)} r={(vue ? 84 : 100) * e} gain={vue ? "?" : "+2"} retourne={vue ? q : 1 - q} />;
        })}
      </G>
      <Blink x={640} y={mele(-140, 174, av(t, k.tels, 0.5, "rebond"))} l={350} clin={Math.sin(Math.PI * borne((t - parti - 0.12) / 0.34))} />
      {TROUPE.map((p, i) => {
        const b = k.tels + 0.05 + i * 0.05, hop = Math.max(0, Math.sin(Math.PI * borne((t - parti - 0.05 - (i % 4) * 0.05) / 0.4))) * 56, x = 107 + i * 152.3, y = mele(1000, 504 + (i % 2) * 34, av(t, b, 0.55, "rebond")) - hop, trait = { fill: C.lampe, stroke: C.nuit, strokeWidth: 6, strokeLinejoin: "round" as const };
        return (
          <G key={i} x={x} y={y} rot={(i - 3.5) * 1.4 + flotte(t, i) * 1.5}>
            <path d="M-56 40Q-62 128-34 156V240H34V156Q62 128 56 40Z" {...trait} />
            <path d="M-48 178H48V420H-48Z" {...trait} fill={TEINTE[p.couleur]} />
            <Telephone id={`s${i}`} h={232} couleur={TEINTE[p.couleur]}><rect width={390} height={844} fill={TEINTE[p.couleur]} /><Pion {...p} x={195} y={606} taille={376} ombre={false} regard={[0, -1]} clin={cligne(t, i)} /><Feuille haut={604} /></Telephone>
            <path d="M-64 102Q-80 38-58 28-42 24-44 48L-42 82Q-44 98-64 102Z" {...trait} />
            {[26, 50, 74, 98].map((d) => <rect key={d} x={45} y={d - 12} width={28} height={23} rx={11.5} {...trait} />)}
          </G>
        );
      })}
    </>
  );
}

export const intro: Definition = {
  id: "intro",
  sol: "ciel",
  voix: [1, 2, 3, 4, 5].map((n) => `film.intro.${n}`),
  pauses: { 1: 0.55, 2: 0.75, 3: 0.65, 4: 0.6 },
  minima: { 2: 4.1 },
  queue: 0.75,
  musique: { fichier: "musique_lobby.ogg", gain: -13 },
  scene: (t, m) => {
    const k = instants(m), chemin = m.v(2).a - 0.35;
    return (
      <>
        {t < k.podium && <Ciel />}
        {t < chemin + 0.55 && <Accueil t={t} m={m} />}
        {t >= chemin && t < k.podium && <Chemin t={t} m={m} />}
        {t >= k.podium && t < k.clin1 && <Podium t={t} m={m} />}
        {t >= k.clin1 && t < k.clin2 && <MiniJeu t={t} m={m} />}
        {t >= k.clin2 && <Suite t={t} m={m} />}
        <Clin t={t} a={k.clin1} /><Clin t={t} a={k.clin2} />
      </>
    );
  },
  sons: (m) => {
    const k = instants(m), gagne = m.mot(3, "gagne"), arret = m.mot(4, "mini-jeu") + 0.5, rapporte = m.mot(4, "rapporte"), a5 = m.v(5).a;
    return [
      ...TROUPE.map((_, i) => ({ t: 0.72 + i * 0.085, son: `rejoindre_${i + 1}`, gain: -10 })),
      { t: k.lance, son: "clic" }, { t: k.lance + 0.02, son: "de_roule", gain: -3 }, { t: k.lance + k.roule, son: "de_stop", gain: -2 },
      ...[1, 2, 3, 4].map((i) => ({ t: k.depart + i * k.pas, son: `saut_case_${i}`, gain: -5 })),
      { t: k.pose + 0.05, son: "case_bleue", gain: -4 }, { t: k.course, son: "jackpot_pieces", gain: -9, duree: k.arrivee - k.course + 0.2 },
      { t: k.paye, son: "compteur_tic_1", gain: -6 }, { t: k.vole, son: "blink_achat", gain: -5, duree: 2 }, { t: k.plonge, son: "transition", gain: -6 },
      ...[0, 1, 2].map((r) => ({ t: k.podium + 0.66 + r * 0.42, son: `rejoindre_${3 + r * 2}`, gain: -6 })), { t: gagne, son: "victoire_manche", gain: -8 },
      { t: k.clin1 - 0.12, son: "transition", gain: -5 }, ...[0, 1, 2, 3].map((i) => ({ t: m.v(4).a + 0.02 + i * 0.13, son: "saut_case_2", gain: -8 })),
      { t: m.v(4).a + 0.42, son: "roulette_tic", gain: -8, duree: arret - m.v(4).a - 0.4 }, { t: arret, son: "verdict_bon", gain: -7 }, { t: rapporte + 0.2, son: "jackpot_pieces", gain: -6 },
      { t: k.clin2 - 0.12, son: "transition", gain: -5 }, ...Array.from({ length: 8 }, (_, i) => ({ t: a5 + 0.6 + i * ((m.mot(5, "petit") + 0.3 - a5) / 8), son: "compteur_tic_2", gain: -8, vitesse: 1 + i * 0.05 })),
      { t: k.tels + 0.1, son: "station_ouvre", gain: -8 }, { t: m.mot(5, "parti") + 0.1, son: "blink_apparait", gain: -4 },
    ];
  },
};

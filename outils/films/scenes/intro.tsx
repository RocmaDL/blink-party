// « Le but du jeu ». Un seul fil : la comète lance son dé, avance, s’offre un Blink, et la troupe attrape ses téléphones.
import type { Definition, Montage } from "../moteur/temps";
import { alea, av, borne, COURBES, flotte, mele, ressort, sauts, trajet } from "../moteur/temps";
import { Blink, Bourse, C, Case, Ciel, cligne, Clin, Confettis, De, Eclats, G, Gain, H, Image, L, lancer, Main, Onde, Piece, Pion, Telephone, TEINTE, T, TROUPE, vers, Vol } from "../moteur/dessins";
import { Bocal, Bombe, Canon, Coffre, Coeur, Crayon, Epingle, Jeton, PieceBocal } from "../moteur/accessoires";
import { EcranTour, surTelephone } from "../moteur/ecrans";

const HERO = TROUPE[0];
/** Le chemin du premier tour : des cases +4 et +2, puis le Blink. */
const CASES = ["depart", "petite", "bleue", "petite", "bleue", "petite", "bleue", "bleue", "petite", "bleue", "petite", "blink", "bleue", "petite", "bleue"] as const;
const cx = (i: number) => 210 + i * 200;
const cy = (i: number) => 566 + 16 * Math.sin(i * 1.3);
const PRIX = 20;

function instants(m: Montage) {
  const lance = m.mot(2, "Lance") + 0.12, roule = 0.72, pas = 0.36;
  const depart = lance + roule + 0.12, pose = depart + 4 * pas;
  const course = m.v(2).b + 0.28, arrivee = m.mot(3, "achète") - 0.12, paye = arrivee + 0.2, vole = paye + 0.62;
  const plonge = m.mot(3, "Celui") - 0.42, podium = plonge + 0.4;
  const clin1 = m.v(4).a - 0.22, clin2 = m.v(5).a - 0.2;
  return { lance, roule, pas, depart, pose, course, arrivee, paye, vole, plonge, podium, clin1, clin2, tels: m.mot(5, "Prenez") - 0.2 };
}

function Accueil({ t, m }: { t: number; m: Montage }) {
  const fin = m.v(2).a - 0.35, e = 640 / 475.88, x0 = 320, y0 = 36, vole = av(t, 0.85, 0.5, "douce"), part = av(t, fin, 0.45, "recul");
  const oeil = { x: mele(640, x0 + 218.7 * e, vole), y: mele(290, y0 + 62.6 * e, vole), l: mele(620, 56.4 * e, vole) };
  const clin = Math.max(1 - av(t, 0.3, 0.26), t > 1.75 ? Math.sin(Math.PI * borne((t - 1.75) / 0.3)) : 0);
  return (
    <>
      <G y={-part * 480}>
        {t > 1.02 && <G x={x0 + 238 * e} y={y0 + 145 * e} e={ressort(t, 1.02, 7, 1.6)}><Image nom="da/logo-empile-ciel.svg" x={-238 * e} y={-145 * e} l={640} /></G>}
        <Blink {...oeil} clin={clin} regard={[flotte(t, 1) * 0.4 * (1 - vole), 0.2 * (1 - vole)]} rayons={0} />
      </G>
      {TROUPE.map((p, i) => {
        const a = 0.62 + i * 0.085, x = 150 + i * 140, hop = Math.max(0, Math.sin(Math.PI * borne((t - m.mot(1, "Party") - 0.12 - i * 0.03) / 0.42))), entre = av(t, a, 0.5, "rebond"), sort = i === 0 ? 0 : av(t, fin + 0.03 * i, 0.4, "recul");
        const y = 664 + (1 - entre) * 260 + sort * 260;
        return i === 0 && t > fin ? null : <Pion key={i} {...p} x={x} y={y} taille={150} haut={hop * 90} ecrase={1 + hop * 0.1 - 0.12 * Math.exp(-8 * Math.abs(t - a - 0.4))} regard={vers(x, y - 80, 640, 180)} clin={cligne(t, i)} />;
      })}
    </>
  );
}

function Chemin({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), pied = [664, cy(0)];
  const debut = m.v(2).a - 0.35;
  // De la première case à la quatrième, puis au Blink à toute allure : les pièces de plusieurs tours.
  const course = 7, ecart = (k.arrivee - k.course) / course;
  const points = [{ t: 0, x: cx(0), y: cy(0) }, ...[1, 2, 3, 4].map((i) => ({ t: k.depart + i * k.pas, x: cx(i), y: cy(i) })), ...Array.from({ length: course }, (_, i) => ({ t: k.course + (i + 1) * ecart, x: cx(5 + i), y: cy(5 + i) }))];
  const vite = t > k.course - 0.1, s = sauts(t, points, vite ? ecart * 0.96 : 0.32, vite ? 60 : 92);
  const installe = av(t, debut, 0.45, "douce");
  const heros = { x: mele(150, s.x, installe), y: mele(pied[0]!, s.y, installe), taille: mele(150, 168, installe) };
  const cam = trajet(t, [[0, 0], [k.depart + 0.3, cx(4) - 560, 1.6, "douce"], [k.course, cx(11) - 600, k.arrivee - k.course + 0.35, "douce"]]);
  const bourse = t < k.pose + 0.5 ? 4 * av(t, k.pose + 0.15, 0.35, "lin") : t < k.paye ? mele(4, 24, av(t, k.course, k.arrivee - k.course, "lin")) : mele(24, 24 - PRIX, av(t, k.paye + 0.1, 0.5, "lin"));
  const blink = { x: cx(11) + 4, y: cy(11) - 330 + flotte(t, 3) * 8 }, pris = av(t, k.vole, 0.42, "douce");
  const oeil = { x: mele(blink.x, heros.x, pris), y: mele(blink.y, heros.y - 218, pris) - 60 * Math.sin(Math.PI * pris) };
  const plonge = borne((t - k.plonge) / 0.42), zoom = plonge > 0 ? Math.exp(COURBES.entree(plonge) * 4.5) : 1;
  const de = lancer(t, k.lance, k.roule, 4, 3), vol = av(t, k.lance, 0.5, "sortie"), deParti = av(t, k.pose + 0.1, 0.3, "recul");
  const telX = 1040, telY = trajet(t, [[0, 1160], [debut + 0.05, 372, 0.5, "rebond"], [k.lance + 0.55, 1200, 0.5, "recul"]]);
  const doigt = surTelephone([215, 712], { x: telX, y: telY, h: 690, rot: 4 });
  const dx = 640 - (oeil.x - cam), dy = 360 - oeil.y, q = COURBES.douce(plonge);
  return (
    <>
      <G x={-cam * 0.25} y={(1 - installe) * 300}>
        <path d={`M-60 520Q300 380 760 500T1500 450T2400 480V${H + 20}H-60Z`} fill={C.releve} stroke={C.nuit} strokeWidth={6} />
      </G>
      <G x={-cam} y={(1 - installe) * 340}>
        <path d={`M-900 ${cy(0) + 40}${CASES.map((_, i) => `L${cx(i)} ${cy(i) + 34}`).join("")}L${cx(17)} 600V${H + 40}H-900Z`} fill={C.allee} stroke={C.nuit} strokeWidth={6} strokeLinejoin="round" />
        {CASES.map((c, i) => {
          const x = cx(i), pose = points.find((p) => p.x === x)?.t ?? 1e9, creux = t > pose && t < pose + 0.4 ? 12 * Math.exp(-8 * (t - pose)) : 0;
          if (x - cam < -160 || x - cam > L + 160) return null;
          return <Case key={i} type={c} x={x} y={cy(i) + 10} r={c === "blink" ? 104 : c === "depart" ? 78 : c === "petite" ? 76 : 80} gain={c === "bleue" ? "+4" : c === "petite" ? "+2" : undefined} enfonce={creux} />;
        })}
        {t < k.vole + 0.4 && <G x={blink.x + 146} y={blink.y + 8} op={1 - av(t, k.vole - 0.1, 0.2)} e={ressort(t, k.course + 0.5)}><rect x={0} y={-36} width={150} height={72} rx={36} fill={C.nuit} stroke={C.blink} strokeWidth={5} /><T x={52} y={18} taille={48}>{PRIX}</T><Piece x={112} taille={46} /></G>}
      </G>
      <Pion {...HERO} x={heros.x - cam * installe} y={heros.y} taille={heros.taille} haut={s.haut} ecrase={s.ecrase * (1 + 0.16 * Math.sin(Math.PI * borne((t - k.vole - 0.35) / 0.4)))} regard={t < k.lance + 0.5 ? [0.8, -0.5] : t < k.depart ? [0.5, -0.9] : t > k.arrivee ? [0, -1] : [1, 0]} clin={cligne(t, 1)} />
      {t > k.course - 0.05 && t < k.arrivee && Array.from({ length: 10 }, (_, i) => { const a = k.course + (i / 10) * (k.arrivee - k.course); return <Vol key={i} t={t} a={a} de={[640 + (alea(i, 7) - 0.5) * 300, 540]} vers={[96, 84]} n={2} ecart={0.05} duree={0.45} taille={46} graine={i} />; })}
      <Gain t={t} a={k.pose + 0.02} x={cx(4) - cam} y={360} texte="+4" taille={92} tenue={0.75} />
      <Vol t={t} a={k.pose + 0.05} de={[cx(4) - cam, 540]} vers={[96, 84]} n={4} />
      <Vol t={t} a={k.paye} de={[96, 84]} vers={[blink.x - cam, blink.y]} n={8} ecart={0.05} duree={0.45} fleche={-60} />
      {t > k.lance && <De x={mele(telX, 600, vol)} y={mele(520, 236, vol) - 90 * Math.sin(Math.PI * vol) - deParti * 420} taille={mele(90, 190, vol)} {...de} ecrase={1 - 0.2 * Math.exp(-9 * Math.max(0, t - k.lance - k.roule)) * (t > k.lance + k.roule ? 1 : 0)} />}
      <Eclats t={t} a={k.lance + k.roule} x={600} y={236} r={190} couleurs={[C.lampe, C.brume]} />
      {telY < 1150 && <Telephone id="intro" x={telX} y={telY} h={690} rot={4} couleur={C.pomme}><EcranTour perso={HERO} appui={av(t, k.lance - 0.1, 0.1) * (1 - av(t, k.lance + 0.12, 0.12))} parti={t > k.lance + 0.1 ? 1 : 0} /></Telephone>}
      {telY < 1150 && <><Onde t={t} a={k.lance} x={doigt[0]} y={doigt[1]} r={130} couleur={C.pomme} /><Main x={doigt[0]} y={doigt[1] + 14 + trajet(t, [[0, 300], [debut + 0.2, 0, 0.5, "sortie"]])} appui={av(t, k.lance - 0.12, 0.12) * (1 - av(t, k.lance + 0.14, 0.16))} e={1.05} couleur={C.pomme} /></>}
      <Bourse x={48} y={84} n={bourse} couleur={C.pomme} blinks={pris >= 1 ? 1 : 0} e={ressort(t, k.pose - 0.4)} />
      <Eclats t={t} a={k.vole + 0.4} x={heros.x - cam} y={heros.y - 220} n={18} r={240} couleurs={[C.blink]} trait={12} />
      <Blink x={oeil.x - cam + dx * q} y={oeil.y + dy * q} l={mele(220, 170, pris) * zoom} rayons={plonge > 0 ? 0 : 0.7 + 0.3 * Math.sin(t * 4)} clin={cligne(t, 5)} />
    </>
  );
}

const PODIUM = [{ p: TROUPE[2], x: 372, n: 2 }, { p: HERO, x: 640, n: 3 }, { p: TROUPE[1], x: 908, n: 1 }] as const;
function Podium({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), chute = (r: number) => k.podium + 0.42 + r * 0.42, gagne = m.mot(3, "gagne");
  return (
    <>
      <Ciel t={t} fond={C.nuit} graine={6} />
      {Array.from({ length: 14 }, (_, i) => <path key={i} d="M-26 0L-70 -900H70L26 0Z" fill={C.blink} opacity={0.16 * av(t, gagne - 0.15, 0.3)} transform={`translate(640 330) rotate(${(i * 360) / 14 + t * 14})`} />)}
      {PODIUM.map(({ p, x, n }, j) => {
        const pris = [0, 1, 2].filter((r) => r < n && t > chute(r) + 0.24).length;
        const h = trajet(t, [[0, 0], [k.podium + 0.05 + j * 0.05, 96, 0.35, "rebond"], ...[0, 1, 2].filter((r) => r < n).map((r) => [chute(r) + 0.26, 96 + 74 * (r + 1), 0.22, "rebond"] as const)]);
        const joie = j === 1 && t > gagne ? Math.abs(Math.sin((t - gagne) * 6.2)) * 54 : 0, y = 728 - h;
        return (
          <G key={j}>
            <rect x={x - 118} y={y} width={236} height={h + 20} rx={18} fill={j === 1 ? C.trait : C.allee} stroke={C.nuit} strokeWidth={8} />
            <rect x={x - 118} y={y} width={236} height={30} rx={14} fill={TEINTE[p.couleur]} stroke={C.nuit} strokeWidth={8} />
            <Pion {...p} x={x} y={y + 2} taille={170} haut={joie} ecrase={1 + joie / 500 - 0.1 * Math.exp(-7 * Math.abs(t - chute(pris - 1) - 0.26))} regard={j === 1 ? [0, -1] : t > gagne - 0.3 ? [j ? -1 : 1, -0.6] : [0, -1]} clin={cligne(t, j)} sourcils={j === 1 ? 0 : t > gagne ? -0.6 : 0} />
            {[0, 1, 2].filter((r) => r < n && t > chute(r)).map((r) => { const q = av(t, chute(r), 0.26, "entree"), rond = [[0, -222], [-92, -192], [92, -192]][r]!; return <Blink key={r} x={x + rond[0]!} y={mele(-60, y + rond[1]! - joie, q)} l={104} clin={t > gagne + 0.3 + r * 0.1 ? Math.sin(Math.PI * borne((t - gagne - 0.3 - r * 0.1) / 0.3)) : 0} />; })}
          </G>
        );
      })}
      <Confettis t={t} a={gagne - 0.05} n={50} duree={2} />
    </>
  );
}

const GAINS = [15, 11, 8, 4];
function MiniJeu({ t, m }: { t: number; m: Montage }) {
  const a = m.v(4).a, rapporte = m.mot(4, "rapporte"), arret = m.mot(4, "mini-jeu") + 0.5, n = 8;
  const emblemes = [
    <Bombe key={0} taille={150} lettres="MOU" t={t} />, <Coffre key={1} taille={150} />, <Canon key={2} taille={160} />, <Epingle key={3} y={62} taille={118} couleur={C.tomate} />,
    <G key={4} x={-4}><path d="M-34 44V-44L44-60V30" fill="none" stroke={C.nuit} strokeWidth={15} strokeLinejoin="round" /><ellipse cx={-50} cy={46} rx={24} ry={18} fill={C.nuit} /><ellipse cx={28} cy={32} rx={24} ry={18} fill={C.nuit} /></G>,
    <Coeur key={5} taille={128} />, <Crayon key={6} x={-46} y={66} taille={112} couleur={C.store} rot={36} />,
    <G key={7} y={74}><Bocal id="i" e={0.2}>{[[250, 520], [400, 540], [560, 520], [330, 400], [500, 410]].map(([x, y], i) => <PieceBocal key={i} x={x!} y={y!} taille={170} pose={i} />)}</Bocal></G>,
  ];
  const fonds = [C.lagon, C.pomme, C.rose, C.ciel, C.lilas, C.lampe, C.mandarine, C.boutique];
  // Le ruban des mini-jeux file, ralentit et s’arrête sur la bombe.
  const file = mele(0, 16, COURBES.sortie(borne((t - a - 0.42) / (arret - a - 0.42)))), arrive = av(t, a + 0.34, 0.35, "rebond"), boum = ressort(t, arret, 6, 1.6);
  return (
    <>
      <Ciel t={t} graine={12} />
      <path d={`M-20 640Q640 590 1300 640V740H-20Z`} fill={C.releve} stroke={C.nuit} strokeWidth={6} />
      <G y={mele(-420, 0, arrive)}>
        <rect x={-30} y={96} width={L + 60} height={272} fill={C.nuit} />
        {Array.from({ length: 24 }, (_, i) => { const x = 640 + (i - file) * 250; if (x < -150 || x > L + 150) return null; const elu = i === 16; return <Jeton key={i} x={x} y={232} r={106} fond={fonds[i % n]!} e={elu ? 1 + 0.3 * boum : 1 - 0.16 * av(t, arret, 0.3)} rot={elu ? 0 : (i - file) * 3} op={elu ? 1 : 1 - 0.55 * av(t, arret, 0.3)}>{emblemes[i % n]}</Jeton>; })}
      </G>
      <Eclats t={t} a={arret} x={640} y={232} n={18} r={300} couleurs={[C.lampe, C.lagon]} />
      {TROUPE.slice(0, 4).map((p, i) => {
        const x = 250 + i * 260, tour = a + 0.02 + i * 0.13, hop = Math.max(0, Math.sin(Math.PI * borne((t - tour) / 0.32))), recoit = rapporte + 0.35 + i * 0.12, joie = t > recoit ? Math.abs(Math.sin((t - recoit) * 7)) * 34 * Math.exp(-0.7 * (t - recoit)) : 0;
        return (
          <G key={i}>
            {t < a + 0.9 && <De x={x} y={420 - 30 * hop} taille={84} valeur={[3, 6, 2, 5][i]!} rot={(1 - av(t, tour - 0.15, 0.4)) * -200} op={av(t, tour - 0.15, 0.1) * (1 - av(t, a + 0.62, 0.2))} />}
            <Pion {...p} x={x} y={672} taille={186} haut={hop * 50 + joie} ecrase={1 + 0.12 * hop} regard={t < a + 0.4 ? [0, -0.6] : vers(x, 560, 640, 232)} clin={cligne(t, i + 2)} />
            <Vol t={t} a={rapporte + i * 0.06} de={[640, 240]} vers={[x, 560]} n={[9, 7, 5, 3][i]} ecart={0.06} duree={0.5} fleche={60} taille={50} graine={i} />
            <Gain t={t} a={recoit} x={x} y={486} texte={`+${GAINS[i]}`} taille={74} tenue={1.6} />
          </G>
        );
      })}
    </>
  );
}

function Suite({ t, m }: { t: number; m: Montage }) {
  const a = m.v(5).a, k = instants(m), petit = m.mot(5, "petit"), parti = m.mot(5, "parti");
  const recule = av(t, k.tels, 0.5, "douce");
  return (
    <>
      <Ciel t={t} graine={21} />
      <G y={-recule * 40} op={1 - 0.72 * recule}>
        {Array.from({ length: 21 }, (_, i) => {
          const c = i % 7, l = Math.floor(i / 7), x = 130 + c * 170 + (l % 2) * 30 - 15, y = 190 + l * 130, ordre = [9, 4, 12, 1, 17, 6, 14, 10].indexOf(i);
          const b = ordre < 0 ? 1e9 : a + 0.5 + ordre * ((petit + 0.7 - a - 0.4) / 8), q = av(t, b, 0.34, "douce"), mystere = q > 0.5;
          return <Case key={i} type={mystere ? "cadeau" : "petite"} x={x} y={y - 46 * Math.sin(Math.PI * q)} r={mystere ? 66 : 62} gain={mystere ? "?" : "+2"} retourne={mystere ? q : 1 - q} />;
        })}
      </G>
      <Blink x={640} y={mele(-140, 190, av(t, k.tels, 0.5, "rebond"))} l={300} clin={Math.sin(Math.PI * borne((t - parti - 0.12) / 0.34))} />
      {TROUPE.map((p, i) => {
        const b = k.tels + 0.05 + i * 0.05, hop = Math.max(0, Math.sin(Math.PI * borne((t - parti - 0.05 - (i % 4) * 0.05) / 0.4))) * 56, x = 110 + i * 151.5, y = mele(1000, 548 + (i % 2) * 34, av(t, b, 0.55, "rebond")) - hop;
        return (
          <G key={i} x={x} y={y} rot={(i - 3.5) * 1.8 + flotte(t, i) * 1.5}>
            <path d="M-58 90Q-66 190-52 330H52Q66 190 58 90Z" fill={C.lampe} stroke={C.nuit} strokeWidth={6} />
            <Telephone id={`s${i}`} h={262} couleur={TEINTE[p.couleur]}><rect width={390} height={844} fill={C.releve} /><Pion {...p} x={195} y={560} taille={330} ombre={false} regard={[0, -1]} clin={cligne(t, i)} /></Telephone>
            <path d="M-66 66Q-34 54-32 78T-66 100M66 40Q30 34 30 56T64 78M66 84Q34 80 34 100T62 120" fill={C.lampe} stroke={C.nuit} strokeWidth={6} strokeLinecap="round" />
          </G>
        );
      })}
    </>
  );
}

export const intro: Definition = {
  id: "intro",
  voix: [1, 2, 3, 4, 5].map((n) => `film.intro.${n}`),
  pauses: { 1: 0.55, 2: 0.75, 3: 0.65, 4: 0.6 },
  minima: { 2: 4.1 },
  queue: 0.75,
  musique: { fichier: "musique_lobby.ogg", gain: -13 },
  scene: (t, m) => {
    const k = instants(m), chemin = m.v(2).a - 0.35;
    return (
      <>
        {t < k.podium && <Ciel t={t} glisse={Math.max(0, t - k.depart) * 30} />}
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

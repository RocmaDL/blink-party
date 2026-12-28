// « Ça va sauter ». Une patate chaude à l’échelle de la fin du monde : la bombe passe, s’échauffe, tout se fige, et un champignon
// tout content de lui. Rien de réel, tout de dessiné.
import { renderToStaticMarkup } from "react-dom/server";
import { TeleChampignon } from "../../../apps/web/src/mini-jeux/ca-va-sauter/tele-decor";
import type { Definition, Montage } from "../moteur/temps";
import { alea, av, borne, COURBES, flotte, mele, ressort, sauts } from "../moteur/temps";
import { C, Ciel, cligne, Confettis, Eclats, G, H, L, Main, melange, Onde, Pion, T, Telephone, Titre, TROUPE, vers, Clin } from "../moteur/dessins";
import { Bombe, Coeur, type Palier } from "../moteur/accessoires";
import { Clavier, doigtFrappe, Ecran, frappe, MotBombe, surTelephone } from "../moteur/ecrans";

const CHAMPIGNON = /class="cvs-tele-champignon"[^>]*>([\s\S]*?)<\/svg>/.exec(renderToStaticMarkup(<TeleChampignon />))![1]!;
const [HERO, TOM, SAMIR, LEA, CAILLOU] = TROUPE;
const RONDE = [TOM, SAMIR, LEA, CAILLOU, HERO];
const LETTRES = "CHA", MOT = "CHAPEAU";

function instants(m: Montage) {
  const chute = m.mot(1, "bombe") - 0.45, passe = m.mot(1, "passe") - 0.1, ecran = m.v(2).a - 0.25;
  const ecris = m.mot(2, "écris") - 0.05, lettres = m.mot(2, "lettres"), envoi = m.mot(2, "elle passe") - 0.1;
  const vie = m.v(3).a - 0.2, vite = m.mot(3, "Et plus") - 0.05, fige = m.v(3).b + 0.2, souffle = fige + 0.42, fin = m.v(4).a - 0.3;
  return { chute, passe, ecran, ecris, lettres, envoi, vie, vite, fige, souffle, fin };
}

/** Le désert du jeu : dunes, et au loin les trappes des silos qui s’ouvrent quand elle s’énerve. */
function Desert({ t, chaleur = 0, silos = 0 }: { t: number; chaleur?: number; silos?: number }) {
  const ciel = melange(C.outremer, "#7A1F3A", chaleur);
  return (
    <>
      <Ciel t={t} fond={ciel} graine={14} />
      {silos > 0 && [230, 640, 1050].map((x, i) => { const q = av(t, silos + i * 0.18, 0.8, "sortie"), v = borne((t - silos - 0.9 - i * 0.25) / 1.6); return (
        <G key={i} x={x} y={500 + (i % 2) * 12}>
          <G y={mele(150, 0, q) - COURBES.entree(v) * 760} e={0.62}>
            {v > 0 && <path d={`M-30-20Q-44 ${60 + 20 * Math.sin(t * 40 + i)} 0 ${130 + 26 * Math.sin(t * 31 + i)} 44 ${60} 30-20Z`} fill={C.mandarine} stroke={C.nuit} strokeWidth={6} />}
            <path d="M0-330C34-294 44-256 44-214V-60L74 0H-74L-44-60V-214C-44-256-34-294 0-330Z" fill={C.brume} stroke={C.nuit} strokeWidth={9} strokeLinejoin="round" />
            <path d="M-44-200H44" stroke={C.nuit} strokeWidth={8} /><circle cy={-128} r={20} fill={C.store} stroke={C.nuit} strokeWidth={6} />
          </G>
        </G>
      ); })}
      <path d={`M-20 540Q210 470 470 524T980 508 1300 530V${H + 20}H-20Z`} fill={melange(C.releve, "#5A1B44", chaleur)} stroke={C.nuit} strokeWidth={6} />
      <path d={`M-20 640Q330 590 680 630T1300 616V${H + 20}H-20Z`} fill={melange(C.allee, "#6E2246", chaleur)} />
    </>
  );
}

function Passe({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), xs = [170, 405, 640, 875, 1110], ordre = [2, 3, 4, 1, 0, 3], pas = (k.ecran - k.passe) / 4.6;
  const points = [{ t: 0, x: xs[2]!, y: 0 }, ...ordre.slice(1).map((i, j) => ({ t: k.passe + (j + 1) * pas, x: xs[i]!, y: 0 }))];
  const s = sauts(t, points, pas * 0.72, 90), tombe = av(t, k.chute, 0.6, "sol"), chez = points.findLast((p) => t >= p.t - 0.05)!.x;
  const touche = points.findLast((p) => t >= p.t)?.t ?? 0, recu = t > k.chute + 0.3 ? 0.13 * Math.exp(-8 * Math.max(0, t - Math.max(touche, k.chute + 0.3))) : 0;
  const by = mele(-260, 410, tombe) - s.haut + recu * 90;
  return (
    <>
      <Desert t={t} />
      <Titre t={t} a={0.3} tenue={2.5} y={118} taille={96}>Ça va sauter</Titre>
      {RONDE.map((p, i) => { const x = xs[i]!, moi = Math.abs(chez - x) < 5 && t > k.chute + 0.2; return <Pion key={i} {...p} x={x} y={690} taille={196} ecrase={(moi ? 1 - recu * 2.2 : 1) + (t < k.chute ? 0 : 0.02 * Math.sin(t * 9 + i))} regard={vers(x, 590, s.x, by)} sourcils={moi ? -0.8 : 0} clin={cligne(t, i)} />; })}
      {t > k.chute - 0.05 && <Bombe x={s.x} y={by} taille={290} t={t} lettres={["TRI", "OIR", "LON", "MEN", "GEU"][points.filter((p) => p.t <= t).length % 5]} angle={s.sens > 0 ? 90 : 270} rot={(s.haut / 90) * 10 * s.sens} ey={1 - recu} ex={1 + recu * 0.7} />}
      <Eclats t={t} a={k.chute + 0.24} x={640} y={500} r={210} n={12} couleurs={[C.lampe, C.store]} />
    </>
  );
}

const TEL = { x: 990, y: 334, h: 806, rot: 2 };
function ChezMoi({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), arrive = av(t, k.ecran + 0.05, 0.5, "rebond"), f = frappe(t, MOT, k.ecris + 0.35, k.envoi - 0.45, k.envoi);
  const part = av(t, k.envoi + 0.3, 0.55, "recul"), monte = av(t, k.ecran + 0.15, 0.55, "rebond"), brille = Math.exp(-3 * Math.abs(t - k.lettres - 0.25));
  const tel = { ...TEL, y: mele(1300, TEL.y, monte) }, d = surTelephone(doigtFrappe(f), tel), main = av(t, k.ecris - 0.25, 0.45, "sortie");
  const bx = mele(mele(900, 420, arrive), 132, part), by = mele(232, 372, part) - 60 * Math.sin(Math.PI * arrive) - 150 * Math.sin(Math.PI * borne(part)), recu = t > k.envoi + 0.8 ? Math.exp(-6 * (t - k.envoi - 0.8)) : 0;
  const ouf = t > k.envoi + 0.55;
  return (
    <>
      <Desert t={t} chaleur={0.12} />
      <Pion {...TOM} x={132} y={694} taille={176} ecrase={1 - 0.22 * recu} regard={vers(132, 600, bx, by)} sourcils={-0.9 * av(t, k.envoi + 0.3, 0.2)} clin={cligne(t, 8)} />
      <Pion {...HERO} x={420} y={698} taille={186} ecrase={1 - 0.16 * Math.exp(-7 * Math.abs(t - k.ecran - 0.5)) + (ouf ? 0.05 * Math.sin((t - k.envoi) * 6) : 0)} regard={ouf ? [0, -0.2] : t < k.ecris ? [0, -1] : [1, -0.3]} sourcils={ouf ? 0 : -0.7} clin={ouf ? 0.75 * av(t, k.envoi + 0.55, 0.2) * (1 - av(t, k.envoi + 1, 0.2)) : cligne(t, 4)} />
      <Bombe x={bx} y={by} taille={mele(352, 270, part)} t={t} angle={part > 0 ? 270 : 180} lettres={part > 0.75 ? "TRI" : LETTRES} rouge={0.12} rot={-16 * Math.sin(Math.PI * borne(part))} ex={1 + 0.06 * brille} ey={1 + 0.06 * brille} />
      {/* Le mot s’écrit aussi à la télé, sous la bombe : ses lettres à elle restent sur leur plaque. */}
      {f.ecrit && <G x={420} y={486} op={1 - av(t, k.envoi + 0.12, 0.2)} e={1 + 0.14 * av(t, k.envoi, 0.12)}><MotBombe x={0} y={0} taille={82} mot={f.ecrit} lettres={LETTRES} max={600} /></G>}
      <Telephone id="sauter" {...tel}>
        <Ecran perso={HERO} titre="À TOI !" suite="Encore 5 debout" chaleur={0.12 + 0.05 * Math.sin(t * 6)}>
          <G x={195} y={272} e={1 + 0.1 * brille}><rect x={-150} y={-60} width={300} height={120} rx={22} fill={C.lampe} stroke={C.nuit} strokeWidth={5} /><T y={33} taille={94} couleur={C.nuit}>{LETTRES}</T></G>
          {f.ecrit ? <MotBombe x={195} y={430} taille={58} mot={f.ecrit} lettres={LETTRES} /> : <T x={195} y={420} taille={26} police="texte4">Tape ton mot</T>}
          <Clavier perso={HERO} appui={f.appui} pret={f.ecrit.length === MOT.length} />
        </Ecran>
      </Telephone>
      <Onde t={t} a={k.envoi} x={surTelephone([195, 802], tel)[0]} y={surTelephone([195, 802], tel)[1]} r={150} couleur={C.pomme} />
      {main > 0 && <Main x={d[0]} y={d[1] + (1 - main) * 420 + av(t, k.envoi + 0.35, 0.4, "entree") * 420} appui={f.pose} e={0.86} />}
    </>
  );
}

const PLACES = [190, 490, 790, 1090], TABLE = [HERO, TOM, SAMIR, LEA];
/** Les passages avant l’explosion, de plus en plus vite. `porteur` : celui chez qui elle saute, jamais l’héroïne. */
function ronde(m: Montage) {
  const k = instants(m), points = [{ t: 0, x: PLACES[1]!, y: 0 }], chez = [1], ordre = [2, 3, 1, 0, 2, 1, 3, 0, 1, 3, 2, 0, 1, 2, 3, 1, 2, 0, 3, 1, 2];
  let p = 0.66, u = k.vie + 0.85;
  for (const i of ordre) { if (u + p > k.fige - 0.05) break; points.push({ t: u + p, x: PLACES[i]!, y: 0 }); chez.push(i); u += p; p = Math.max(0.17, p * (u > k.vite ? 0.84 : 1)); }
  if (chez[chez.length - 1] === 0) { points.pop(); chez.pop(); }
  return { points, porteur: chez[chez.length - 1]! };
}
function Panique({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), xs = PLACES, troupe = TABLE;
  const { points } = ronde(m);
  const suite = points.find((q) => q.t > t), pas = suite ? Math.min(0.42, (suite.t - (points.findLast((q) => q.t <= t)?.t ?? 0)) * 0.85) : 0.3;
  const tt = Math.min(t, k.fige), s = sauts(tt, points, Math.max(0.12, pas), 70), chaleur = av(tt, k.vite, k.fige - k.vite, "lin"), palier: Palier = chaleur < 0.08 ? "calme" : chaleur < 0.35 ? "inquiet" : chaleur < 0.7 ? "alerte" : "panique";
  const chez = points.findLast((q) => tt >= q.t - 0.04)!.x, tremble = chaleur * 9, dx = Math.sin(tt * 61) * tremble, dy = Math.cos(tt * 53) * tremble * 0.7, gros = 1 + 0.32 * chaleur + 0.05 * Math.sin(tt * (8 + 18 * chaleur));
  const bx = s.x, by = 352 - s.haut - 30 * chaleur;
  // L’image figée : une seule fois, en négatif, sans rien qui clignote.
  if (t >= k.fige) return (
    <>
      <rect width={L} height={H} fill={C.lampe} />
      <path d={`M-20 540Q210 470 470 524T980 508 1300 530V${H + 20}H-20Z`} fill={C.nuit} />
      {troupe.map((q, i) => <Pion key={i} {...q} couleur="lune" gris={1} x={xs[i]!} y={690} taille={200} ombre={false} regard={vers(xs[i]!, 590, bx, by)} />)}
      <circle cx={bx} cy={by} r={(mele(150, 420, av(t, k.fige, 0.42, "entree"))).toFixed(1)} fill={C.nuit} />
      <circle cx={bx} cy={by} r={(mele(20, 360, av(t, k.fige, 0.42, "entree"))).toFixed(1)} fill={C.lampe} />
    </>
  );
  return (
    <G x={dx} y={dy}>
      <G e={1.03} x={-19} y={-11}><Desert t={tt} chaleur={chaleur * 0.95} silos={k.vite + 0.35} /></G>
      {troupe.map((q, i) => { const x = xs[i]!, moi = Math.abs(chez - x) < 5; return (
        <G key={i}>
          <Pion {...q} x={x} y={690} taille={200} ecrase={1 + (moi ? -0.12 : 0) + 0.03 * chaleur * Math.sin(tt * 30 + i)} regard={vers(x, 590, bx, by)} sourcils={moi ? -1 : -0.7 * chaleur} clin={chaleur > 0.3 ? 0 : cligne(tt, i)} />
          {/* Une vie, une seule. */}
          <G x={x} y={i === 0 ? 0 : 0}><Coeur y={mele(-70, 96, av(tt, k.vie + 0.1 + i * 0.09, 0.5, "rebond"))} taille={112 * (1 + 0.16 * Math.exp(-5 * Math.abs(tt - m.mot(3, "seule") - 0.1)))} rot={flotte(tt, i) * 4} op={1 - av(tt, k.vite + 0.4, 0.4)} /></G>
        </G>
      ); })}
      <Bombe x={bx} y={by} taille={300 * gros} t={tt} angle={s.sens > 0 ? 90 : 270} palier={palier} rouge={chaleur} lettres={["TRI", "OIR", "LON", "GEU", "MEN"][points.filter((q) => q.t <= tt).length % 5]} rot={(s.haut / 70) * 9 * s.sens + Math.sin(tt * 47) * 5 * chaleur} />
    </G>
  );
}

function Champignon({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), u = t - k.souffle, pousse = ressort(t, k.souffle, 4.2, 0.9), rire = 1 + 0.025 * Math.sin(u * 16) * av(t, k.souffle + 0.5, 0.3), parti = av(t, k.fin - 0.25, 0.9, "douce"), { porteur } = ronde(m), foyer = mele(640, PLACES[porteur]!, 0.45);
  return (
    <>
      <Desert t={t} chaleur={0.9 * (1 - parti)} />
      <ellipse cx={foyer} cy={600} rx={(1100 * av(t, k.souffle, 0.8)).toFixed(1)} ry={(250 * av(t, k.souffle, 0.8)).toFixed(1)} fill="none" stroke={C.lampe} strokeWidth={26} opacity={(1 - av(t, k.souffle, 0.85, "lin")).toFixed(2)} />
      <G x={foyer} y={650 + parti * 60} e={0.68 * pousse} ex={(1 + 0.04 * Math.sin(u * 5)) * (1 - 0.3 * parti)} ey={rire * (1 - 0.3 * parti)} op={1 - parti}><g dangerouslySetInnerHTML={{ __html: CHAMPIGNON }} /></G>
      {/* Elle saute chez un seul joueur : il s’envole, les autres se baissent. */}
      {TABLE.map((p, i) => {
        if (i !== porteur) { const x = PLACES[i]! + (PLACES[i]! < 640 ? -40 : 40) * av(t, k.souffle, 0.5), peur = Math.exp(-1.1 * u); return <Pion key={i} {...p} x={x} y={694} taille={200} ecrase={1 - 0.3 * peur} rot={(x < 640 ? -20 : 20) * peur} regard={vers(x, 600, foyer, 260)} sourcils={-0.9} clin={0} op={1 - parti} />; }
        const v = u * 0.95, sens = PLACES[i]! < 640 ? -0.32 : 0.32, x = PLACES[i]! + sens * 420 * v, y = 600 - 1080 * v + 620 * v * v;
        return y > 900 || u < 0 ? null : <Pion key={i} {...p} x={x} y={y + 90} taille={200} rot={v * 560 * Math.sign(sens)} ombre={false} clin={0} gris={0.35} regard={[Math.sin(u * 20), Math.cos(u * 20)]} />;
      })}
      {Array.from({ length: 16 }, (_, i) => { const g = Math.PI * (1 + alea(i, 3)), v = 500 + 500 * alea(i, 5), x = foyer + Math.cos(g) * v * u, y = 600 + Math.sin(g) * v * u + 520 * u * u; return y > H + 40 ? null : <rect key={i} x={-14} y={-10} width={28} height={20} rx={5} fill={[C.braise, C.allee, C.store][i % 3]} stroke={C.nuit} strokeWidth={5} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(u * 400 * (alea(i, 8) - 0.5)).toFixed(1)})`} />; })}
    </>
  );
}

/** Un par un, les autres tombent : la bombe revient chez chacun. Elle, debout. */
function chutes(m: Montage) { const k = instants(m), a1 = k.fin + 0.62, a2 = a1 + 0.55; return { a1, a2, gagne: Math.max(m.mot(4, "gagne"), a2 + 0.3) }; }
function Debout({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), { a1, a2, gagne } = chutes(m), { porteur } = ronde(m), hop = t > gagne ? Math.abs(Math.sin((t - gagne) * 6)) * 70 : 0, entre = av(t, k.fin, 0.35, "sortie");
  const autres = [porteur, ...[1, 2, 3].filter((i) => i !== porteur)], places = [140, 425, 1060], tombe = [k.fin - 1, a1, a2], cible = t < a1 ? 1 : 2, saute = av(t, a1 + 0.12, 0.3, "douce");
  const bx = t < a1 + 0.1 ? places[1]! : mele(places[1]!, places[2]!, saute), by = 420 - (t < a1 + 0.1 ? 0 : 150 * Math.sin(Math.PI * saute)) + 10 * Math.sin(t * 22);
  return (
    <G op={entre}>
      <Desert t={t} />
      {t > gagne - 0.2 && Array.from({ length: 12 }, (_, i) => <path key={i} d="M-24 0L-80-900H80L24 0Z" fill={C.lampe} opacity={0.09 * av(t, gagne - 0.1, 0.3)} transform={`translate(700 470) rotate(${i * 30 + t * 12})`} />)}
      {autres.map((q, i) => { const x = places[i]!, c = av(t, tombe[i]!, 0.35, "sol"), sens = i === 1 ? -1 : 1; return (
        <G key={i}>
          <Pion {...TABLE[q]!} x={x} y={mele(694, 640 + (i % 2) * 16, c)} taille={mele(200, 176, c)} rot={82 * sens * c} gris={0.45 * c} ombre={c < 0.5} clin={0.45 * c} regard={c > 0.5 ? [0, -0.4] : vers(x, 600, bx, by)} sourcils={c < 0.5 ? -0.9 : 0} />
          {/* Une bouffée de fumée, sans éclair. */}
          {t > tombe[i]! && t < tombe[i]! + 0.6 && [0, 1, 2, 3, 4, 5].map((j) => { const v = (t - tombe[i]!) / 0.6, g = (j / 6) * 2 * Math.PI; return <circle key={j} cx={(x + Math.cos(g) * (30 + 120 * v)).toFixed(1)} cy={(560 + Math.sin(g) * (24 + 80 * v)).toFixed(1)} r={((40 + 34 * alea(j, i)) * (1 - v * 0.6)).toFixed(1)} fill={C.brume} opacity={(1 - v).toFixed(2)} />; })}
          {c > 0.9 && [0, 1, 2].map((j) => { const v = (t * 0.7 + j / 3 + i * 0.2) % 1; return <circle key={`f${j}`} cx={x + Math.sin(v * 5 + i) * 14} cy={600 - v * 130} r={10 + 16 * v} fill={C.brume} opacity={(0.4 * (1 - v)).toFixed(2)} />; })}
        </G>
      ); })}
      {t < a2 && <Bombe x={bx} y={by} taille={190} t={t} angle={180} palier="panique" rouge={0.7} lettres={cible === 1 ? "MEN" : "TRI"} />}
      <Pion {...HERO} x={715} y={684} taille={mele(200, 300, av(t, a2, 0.45, "rebond"))} haut={hop} ecrase={1 + hop / 480 - (hop < 4 && t > gagne ? 0.08 : 0)} regard={t < a2 ? vers(715, 580, bx, by) : t < gagne - 0.1 ? [-1, 0] : [0, -0.8]} sourcils={t < a2 ? -0.7 : 0} clin={cligne(t, 3)} />
      <Confettis t={t} a={gagne - 0.1} n={60} duree={1.8} />
    </G>
  );
}

export const caVaSauter: Definition = {
  id: "ca-va-sauter",
  voix: [1, 2, 3, 4].map((n) => `film.ca-va-sauter.${n}`),
  pauses: { 1: 0.5, 2: 0.7, 3: 2.35 },
  queue: 1.5,
  musique: { fichier: "couche_tension.ogg", gain: -11 },
  scene: (t, m) => {
    const k = instants(m);
    return (
      <>
        {t < k.ecran ? <Passe t={t} m={m} /> : t < k.vie ? <ChezMoi t={t} m={m} /> : t < k.souffle ? <Panique t={t} m={m} /> : <Champignon t={t} m={m} />}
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

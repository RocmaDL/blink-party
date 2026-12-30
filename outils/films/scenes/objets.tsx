// « La boutique ». Une paupière se lève sur l’étal, les objets sautent dans le sac, puis chacun se montre en action.
import reglages from "../../../apps/server/src/moteur/reglages.json";
import type { Definition, Montage } from "../moteur/temps";
import { av, borne, flotte, mele, ressort, sauts, secousse, trajet } from "../moteur/temps";
import { EcranTour } from "../moteur/ecrans";
import { C, Case, Ciel, cligne, Clin, Colline, De, Eclats, G, Gain, H, L, lancer, largeur, Main, Objet, Onde, paupiere, Piece, Pion, SOL, T, Telephone, Titre, TROUPE, vers } from "../moteur/dessins";

const OBJETS = ["de_double", "bouclier", "peau_de_banane"] as const;
const prix = (o: (typeof OBJETS)[number]) => reglages.objets[o].prix;
const [HERO, TOM, SAMIR, LEA, , , , LUNE] = TROUPE;
const PLACE = [350, 640, 930];
/** Le sac tel que l’app l’affiche : noms et effets de la boutique. */
const SAC = [{ id: "de_double", nom: "Dé double", effet: ["Lance deux dés et", "avance de leur somme."] }, { id: "bouclier", nom: "Bouclier", effet: ["Pare le premier objet qui te", "vise, jusqu’à ton prochain tour."] }, { id: "peau_de_banane", nom: "Peau de banane", effet: ["Piège 3 à 6 cases devant un", "joueur\u00a0: 5 pièces perdues."] }];
/** Celui qu’elle joue avant le dé : pas le Dé double, un seul dé roule ensuite. */
const JOUE = 1;

function instants(m: Montage) {
  const c = (n: number) => m.v(n).a - 0.24;
  return { ouvre: m.mot(1, "ouverte") - 0.15, sac: m.v(2).a - 0.25, tel: m.mot(2, "Tu les") - 0.3, c3: c(3), c4: c(4), c5: c(5), c6: c(6) };
}

/** Le haut du store à la verticale de `x` : il suit l’arc de l’étal. */
const store = (x: number) => 110 - 58 * (1 - ((x - 640) / 550) ** 2);
/** L’étal : un grand bloc blanc sous un store rayé. Le volet est une paupière qui porte le nom de la boutique. `volet` : 1 baissé, 0 levé. */
function Etal({ volet, children }: { volet: number; children?: React.ReactNode }) {
  const l = 110, bas = mele(120, 640, volet), creux = 210 * Math.sin(Math.PI * volet);
  return (
    <>
      <path d={paupiere(1010, 510, 56, 34)} transform="translate(135 96)" fill={C.papier} />
      {children}
      {volet > 0.01 && (
        <>
          <clipPath id="volet"><path d={paupiere(950, 462, 52, 18)} transform="translate(165 118)" /></clipPath>
          <g clipPath="url(#volet)"><path d={`M165 40H1115V${bas}Q640 ${bas - creux} 165 ${bas}Z`} fill={SOL.vif} /><T x={640} y={bas - 218} taille={136}>La boutique</T></g>
        </>
      )}
      {Array.from({ length: 10 }, (_, i) => { const x = 90 + i * l, a = store(x), b = store(x + l); return <path key={i} d={`M${x} ${a}Q${x + l / 2} ${2 * store(x + l / 2) - (a + b) / 2} ${x + l} ${b}v62a${l / 2} 36 0 0 1-${l} ${a - b}Z`} fill={i % 2 ? C.lampe : C.boutique} stroke={C.encre} strokeWidth={7} strokeLinejoin="round" />; })}
    </>
  );
}
/** Un prix, écrit comme à la boutique de la télé : le nombre, puis sa pièce. */
const Prix = ({ x, y, n, e = 1 }: { x: number; y: number; n: number; e?: number }) => <G x={x} y={y} e={e}><T x={-36} y={25} taille={70}>{n}</T><Piece x={largeur(String(n), 70) / 2 + 6} taille={62} /></G>;

function Ouverture({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), volet = 1 - av(t, k.ouvre, 0.55, "rebond"), tremble = t < k.ouvre ? secousse(t, k.ouvre - 0.45, 7, 1) : 0, voila = m.mot(1, "Voilà");
  return (
    <>
      <Ciel /><Colline t={t} y={556} />
      <G x={tremble}>
        <Etal volet={borne(volet)}>
          {OBJETS.map((o, i) => { const a = voila + 0.1 + i * 0.4, vu = ressort(t, a), hop = Math.max(0, Math.sin(Math.PI * borne((t - a) / 0.45))); return <G key={o}><Objet id={o} x={PLACE[i]!} y={316 - hop * 26} taille={216} e={1 + 0.16 * vu * (1 - av(t, a + 0.5, 0.3))} rot={flotte(t, i) * 2} />{t > k.ouvre + 0.3 && <Prix x={PLACE[i]!} y={466} n={prix(o)} e={ressort(t, k.ouvre + 0.35 + i * 0.08)} />}</G>; })}
        </Etal>
      </G>
      {[SAMIR, HERO, TOM].map((p, i) => { const x = [196, 640, 1084][i]!, a = 0.3 + i * 0.12, joie = Math.max(0, Math.sin(Math.PI * borne((t - k.ouvre - 0.25 - i * 0.07) / 0.45))) * 32; return <Pion key={i} {...p} x={x} y={mele(960, 696, av(t, a, 0.5, "rebond"))} taille={i === 1 ? 216 : 196} haut={joie} ecrase={1 + joie / 420} regard={t < k.ouvre ? [0, -1] : vers(x, 600, PLACE[Math.min(2, Math.max(0, Math.floor((t - voila - 0.1) / 0.4)))]!, 280)} clin={cligne(t, i)} />; })}
    </>
  );
}

/** Une place du sac, comme au téléphone : des pointillés, puis un carré blanc quand l’objet y est. */
function Place({ x, y, e, pleine }: { x: number; y: number; e: number; pleine: boolean }) {
  const l = 206, r = 56, pas = (4 * (l - 2 * r) + 2 * Math.PI * r) / 17;
  return <G x={x} y={y} e={e}><rect x={-l / 2} y={-l / 2} width={l} height={l} rx={r} {...(pleine ? { fill: C.papier } : { fill: "none", stroke: C.encre, strokeWidth: 8, strokeDasharray: `${pas * 0.6} ${pas * 0.4}`, opacity: 0.4 })} /></G>;
}
/** Trois places dans le sac, pas une de plus. Puis le tour : l’objet d’abord, le dé après. */
function Sac({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), a = m.mot(2, "porter"), plein = m.mot(2, "plus") - 0.05, tour = av(t, k.tel, 0.5, "douce");
  const debut = m.mot(2, "début"), touche = m.mot(2, "tour") + 0.1, de = m.mot(2, "dé", 1) - 0.05;
  const xs = [0, 1, 2].map((i) => mele(640 + (i - 1) * 272, 415 + (i - 1) * 156, tour)), y = mele(232, 130, tour), e = mele(1.12, 0.64, tour);
  const joue = av(t, touche + 0.1, 0.5, "sortie"), pris = av(t, de + 0.05, 0.2, "recul"), refus = t - plein;
  const jet = lancer(t, de + 0.1, 0.5, 6, 2);
  return (
    <>
      <Ciel /><Colline t={t} y={548} />
      {xs.map((x, i) => <Eclats key={i} t={t} a={a + 0.05 + i * 0.32} x={x} y={y} r={185} n={12} />)}
      <Eclats t={t} a={plein} x={1020} y={232} r={120} n={8} couleurs={[C.store]} />
      {xs.map((x, i) => { const pose = a + 0.05 + i * 0.32, q = av(t, pose - 0.3, 0.32, "douce"), sorti = i === JOUE && t > touche; return (
        <G key={i}>
          <Place x={x} y={y} e={e * (1 + 0.12 * Math.exp(-7 * Math.abs(t - pose - 0.04)))} pleine={t > pose && !sorti} />
          {q > 0 && !sorti && <Objet id={OBJETS[i]!} x={mele(PLACE[i]!, x, q)} y={mele(-130, y, q)} taille={178} e={e} rot={(1 - q) * -40} />}
        </G>
      ); })}
      {/* Le quatrième rebondit : le sac est plein. */}
      {refus > -0.32 && refus < 0.9 && <Objet id="de_double" x={refus < 0 ? mele(1330, 1106, av(t, plein - 0.32, 0.32, "lin")) : 1106 + 640 * refus} y={refus < 0 ? mele(-60, 232, av(t, plein - 0.32, 0.32, "entree")) : 232 - 620 * refus + 1700 * refus * refus} taille={176} rot={refus * 420} />}
      <Pion {...HERO} x={mele(640, 250, tour)} y={680} taille={mele(250, 240, tour)} haut={Math.max(0, Math.sin(Math.PI * borne((t - touche - 0.55) / 0.4))) * 40} ecrase={1 + 0.1 * Math.exp(-6 * Math.abs(t - touche - 0.6))} regard={t < k.tel ? vers(640, 560, xs[Math.min(2, Math.max(0, Math.floor((t - a) / 0.32)))]!, y) : [0.8, -0.5]} clin={cligne(t, 3)} />
      {/* L’objet joué vient à elle, puis laisse la place au dé. */}
      {joue > 0 && <Objet id={OBJETS[JOUE]} x={mele(904, 540, joue) - 240 * pris} y={mele(220 + JOUE * 74, 540, joue) - 80 * Math.sin(Math.PI * joue)} taille={mele(70, 240, joue)} e={(1 + 0.2 * Math.sin(Math.PI * joue)) * (1 - pris)} rot={mele(-40, 0, joue)} />}
      {tour > 0 && (
        <G x={mele(1560, 1010, av(t, k.tel + 0.22, 0.55, "rebond"))} y={364}>
          <Telephone id="sac" h={700}><EcranTour perso={HERO} sac={t > touche + 0.3 ? SAC.filter((_, i) => i !== JOUE) : SAC} pieces={12} joue={t > touche && t < touche + 0.3 ? JOUE : undefined} appui={av(t, de - 0.1, 0.1) * (1 - av(t, de + 0.16, 0.12))} parti={t > de + 0.12 ? 1 : 0} /></Telephone>
          <Onde t={t} a={touche} x={70} y={JOUE * 74 - 136} r={84} /><Onde t={t} a={de} x={16} y={172} r={120} />
          <Main x={trajet(t, [[0, 90], [debut, 70, 0.4, "douce"], [touche + 0.35, 16, 0.35, "douce"]])} y={trajet(t, [[0, 460], [debut, JOUE * 74 - 136, 0.4, "douce"], [touche + 0.35, 172, 0.35, "douce"]])} appui={Math.max(av(t, touche - 0.1, 0.1) * (1 - av(t, touche + 0.14, 0.12)), av(t, de - 0.1, 0.1) * (1 - av(t, de + 0.16, 0.2)))} e={0.82} />
        </G>
      )}
      {t > de && <De x={mele(1010, 540, av(t, de, 0.4))} y={mele(532, 560, av(t, de, 0.4)) - 80 * Math.sin(Math.PI * av(t, de, 0.4))} taille={210} {...jet} />}
    </>
  );
}

const cx = (i: number) => 190 + i * 150, cy = (i: number) => 604 + 10 * Math.sin(i * 1.4);
/** Le chemin du plateau, sur une colline qui défile moins vite que lui. `cam` : ce que la caméra a avancé ; `creux` : une case qui s’enfonce ; `derriere` : ce qui passe sous les cases. */
function Piste({ cam = 0, creux, derriere, children, de = -2, a = 22 }: { cam?: number; creux?: (i: number) => number; derriere?: React.ReactNode; children?: React.ReactNode; de?: number; a?: number }) {
  const bosse = (x: number) => (498 + 26 * Math.sin((x + cam * 0.4) / 250 + 2)).toFixed(1);
  return (
    <>
      <Ciel />
      <path d={`M-200 ${bosse(-200)}${Array.from({ length: 34 }, (_, i) => `L${i * 50 - 150} ${bosse(i * 50 - 150)}`).join("")}V${H + 200}H-200Z`} fill={SOL.vif} />
      <G x={-cam}>
        {derriere}
        {Array.from({ length: a - de }, (_, j) => { const i = j + de, x = cx(i), bleue = i % 2 !== 0; return x - cam < -120 || x - cam > L + 120 ? null : <Case key={i} type={bleue ? "bleue" : "petite"} x={x} y={cy(i) + 10} r={64} gain={bleue ? "+4" : "+2"} enfonce={creux?.(i) ?? 0} />; })}
        {children}
      </G>
    </>
  );
}

function DeDouble({ t, m }: { t: number; m: Montage }) {
  const a = m.v(3).a, casse = a + 0.62, roule = 0.7, depart = casse + roule + 0.18, pas = 0.2;
  const points = [{ t: 0, x: cx(0), y: cy(0) }, ...Array.from({ length: 8 }, (_, i) => ({ t: depart + (i + 1) * pas, x: cx(i + 1), y: cy(i + 1) }))], s = sauts(t, points, 0.19, 62);
  const cam = trajet(t, [[0, -160], [depart, cx(8) - 760, 8 * pas + 0.2, "douce"]]), q = av(t, casse, 0.4, "sortie");
  const [d1, d2] = [lancer(t, casse, roule, 5, 1), lancer(t, casse, roule + 0.08, 3, 5)];
  return (
    <>
      <Piste cam={cam} creux={(i) => (i > 0 && i < 9 && t > depart + i * pas ? 10 * Math.exp(-8 * (t - depart - i * pas)) : 0)}>
        <Pion {...HERO} x={s.x} y={s.y} taille={200} haut={s.haut} ecrase={s.ecrase} regard={t < depart ? [0.6, -0.9] : [1, 0]} clin={cligne(t, 6)} />
      </Piste>
      <Eclats t={t} a={casse} x={640} y={262} r={270} n={16} />
      <Titre t={t} a={a - 0.1} tenue={9} y={118} taille={100}>Dé double</Titre>
      {t < casse && <Objet id="de_double" x={mele(1440, 640, av(t, a - 0.1, 0.45, "rebond"))} y={262} taille={250} rot={mele(300, 0, av(t, a - 0.1, 0.45, "rebond")) + secousse(t, casse - 0.28, 9, 1)} />}
      {t >= casse && [d1, d2].map((d, i) => <De key={i} x={mele(640, 640 + (i ? 150 : -150), q)} y={262 - 20 * Math.sin(Math.PI * q)} taille={194} {...d} ecrase={1 - 0.16 * Math.exp(-9 * Math.max(0, t - casse - roule)) * (t > casse + roule ? 1 : 0)} />)}
      <T x={640} y={292} taille={92} lettre={() => ({ e: ressort(t, casse + roule) })}>+</T>
    </>
  );
}

function Bouclier({ t, m }: { t: number; m: Montage }) {
  const a = m.v(4).a, arme = m.mot(4, "bloque") - 0.35, choc = m.mot(4, "attaque") - 0.05, jette = choc - 0.52;
  const vol = borne((t - jette) / 0.52), apres = t - choc, casse = choc + 0.75;
  return (
    <>
      <Ciel /><Colline t={t} y={540} />
      <Titre t={t} a={a - 0.1} tenue={9} y={118} taille={100}>Bouclier</Titre>
      <Eclats t={t} a={choc} x={640} y={470} r={250} n={16} trait={13} />
      <Eclats t={t} a={casse + 0.05} x={470} y={500} r={230} n={12} couleurs={[C.bleue, C.papier]} />
      <Pion {...LUNE} x={1106} y={676} taille={270} rot={-8 * Math.sin(Math.PI * borne((t - jette + 0.3) / 0.5))} ecrase={1 + 0.1 * Math.sin(Math.PI * borne((t - jette + 0.3) / 0.5))} regard={[-1, 0]} humeur={apres > 0.1 ? "surpris" : "malin"} clin={cligne(t, 9)} haut={apres > 0 ? 0 : 10 * Math.max(0, Math.sin(t * 9)) * (t > arme ? 1 : 0)} />
      <Pion {...HERO} x={206} y={676} taille={270} regard={[1, 0]} humeur={apres > 0.3 ? "clin" : undefined} clin={apres > -0.25 && apres < 0.12 ? 1 : cligne(t, 4)} rot={secousse(t, choc, 5)} haut={apres > 0.3 ? Math.abs(Math.sin((apres - 0.3) * 7)) * 34 : 0} />
      {t < casse + 0.3 && <Objet id="bouclier" x={mele(206, 470, av(t, arme, 0.32, "rebond")) + secousse(t, choc, 18)} y={mele(mele(-150, 290, av(t, a - 0.1, 0.42, "rebond")), 520, av(t, arme, 0.32, "douce"))} taille={mele(230, 330, av(t, arme, 0.32))} rot={secousse(t, choc, 7)} e={1 - av(t, casse, 0.28, "recul")} />}
      {/* Le paquet repasse par-dessus la tête de celui qui l’a lancé. */}
      {t > jette - 0.4 && apres < 1.1 && <Objet id="paquet" x={apres < 0 ? mele(950, 676, vol) : 676 + 820 * apres} y={apres < 0 ? mele(520, 480, vol) - 150 * Math.sin(Math.PI * vol) : 480 - 1050 * apres + 1250 * apres * apres} taille={150} rot={apres < 0 ? vol * -300 : -300 + 500 * apres} e={ressort(t, jette - 0.4)} />}
    </>
  );
}

function Banane({ t, m }: { t: number; m: Montage }) {
  const a = m.v(5).a, jette = m.mot(5, "piège") - 0.05, pose = jette + 0.55, premier = m.mot(5, "premier") - 0.1, pas = 0.36, glisse = premier + 4 * pas, perd = Math.max(glisse + 0.25, m.mot(5, "perd"));
  const CASE = 4, points = [{ t: 0, x: cx(0), y: cy(0) }, ...[1, 2, 3, 4].map((i) => ({ t: premier + i * pas, x: cx(i), y: cy(i) }))], s = sauts(t, points, 0.32, 84), chute = av(t, glisse, 0.42, "sortie"), vol = borne((t - jette) / 0.55);
  const peau = { x: vol < 1 ? mele(1040, cx(CASE) + 40, vol) : cx(CASE) + 40 + av(t, glisse, 0.5) * 640, y: vol < 1 ? mele(324, cy(CASE) - 36, vol) - 100 * Math.sin(Math.PI * vol) : cy(CASE) - 36 - Math.sin(Math.PI * av(t, glisse, 0.5)) * 230 };
  // Le nom parti, on s’approche de la chute.
  const pres = av(t, premier, 4 * pas, "douce");
  return (
    <>
      <Ciel />
      <G x={640} y={mele(600, 588, pres)} e={mele(1.12, 1.5, pres)}><G x={mele(-640, -915, pres)} y={-600}>
        <Piste cam={-10} derriere={<><Eclats t={t} a={pose} x={cx(CASE) + 40} y={cy(CASE) - 10} r={130} n={10} /><Eclats t={t} a={glisse} x={cx(CASE)} y={cy(CASE) - 60} r={210} n={14} couleurs={[C.store, C.papier]} /></>}>
          {t > perd && Array.from({ length: 5 }, (_, i) => { const u = t - perd - i * 0.03, g = -Math.PI / 2 + (i - 2) * 0.42; return u < 0 || u > 1.2 ? null : <Piece key={i} x={cx(CASE) + 26 + Math.cos(g) * 420 * u} y={520 + Math.sin(g) * 560 * u + 950 * u * u} taille={52} tour={u * 1.6 + i * 0.2} />; })}
          <Pion {...HERO} x={1066} y={616} taille={206} regard={t < pose ? [-0.6, -0.4] : [-1, 0]} humeur="malin" clin={cligne(t, 2)} haut={t > perd ? Math.abs(Math.sin((t - perd) * 7)) * 30 : 0} rot={-10 * Math.sin(Math.PI * borne((t - jette + 0.2) / 0.5))} />
          <Pion {...TOM} x={s.x + chute * 26} y={s.y} taille={190} haut={s.haut + 120 * Math.sin(Math.PI * chute)} ecrase={chute > 0 ? 1 - 0.2 * Math.exp(-8 * Math.max(0, t - glisse - 0.42)) * (chute >= 1 ? 1 : 0) : s.ecrase} rot={chute * 340 + (chute >= 1 ? 20 : 0) * Math.exp(-4 * Math.max(0, t - glisse - 0.42))} regard={t > glisse ? [0, 1] : [1, 0.1]} humeur={t < glisse ? undefined : t < perd ? "surpris" : "decu"} clin={cligne(t, 5)} />
          {t < jette && <Objet id="peau_de_banane" x={1040} y={mele(-140, 324, av(t, a - 0.1, 0.45, "rebond"))} taille={220} rot={flotte(t, 3) * 4} />}
          {t >= jette && t < glisse + 0.5 && <Objet id="peau_de_banane" {...peau} taille={mele(220, 132, av(t, jette, 0.5))} rot={vol < 1 ? vol * 360 : av(t, glisse, 0.5, "lin") * 500} />}
        </Piste>
      </G></G>
      <Gain t={t} a={perd} x={491} y={176} texte={`−${reglages.objets.peau_de_banane.perte}`} taille={136} tenue={1.6} />
      <Titre t={t} a={a - 0.1} tenue={premier - a} y={118} taille={100}>Peau de banane</Titre>
    </>
  );
}

function Choisir({ t, m }: { t: number; m: Montage }) {
  const a = m.v(6).a, enfin = m.mot(6, "Enfin"), cible = trajet(t, [[0, PLACE[0]!], [a + 0.5, PLACE[1]!, 0.35], [a + 1.05, PLACE[2]!, 0.35], [a + 1.6, PLACE[1]!, 0.35], [a + 2.1, PLACE[0]!, 0.4]]);
  const presse = av(t, enfin - 0.2, 1.4, "douce");
  return (
    <>
      <Ciel /><Colline t={t} y={556} />
      <Etal volet={0}>{OBJETS.map((o, i) => { const pres = borne(1 - Math.abs(cible - PLACE[i]!) / 170); return <G key={o}><Objet id={o} x={PLACE[i]!} y={316 - pres * 14} taille={216} e={1 + 0.18 * pres} rot={flotte(t, i) * 2} /><Prix x={PLACE[i]!} y={466} n={prix(o)} /></G>; })}</Etal>
      {[TOM, SAMIR, LEA, LUNE].map((p, i) => { const cote = i % 2 ? 1 : -1, rang = i < 2 ? 0 : 1, x = 640 + cote * (mele(780, 262 + rang * 236, av(t, enfin - 0.15 + i * 0.16, 0.6, "rebond")) - presse * 24), saute = t > enfin + 0.4 ? Math.abs(Math.sin((t - enfin) * 8 + i * 1.7)) * 24 : 0; return <Pion key={i} {...p} x={x} y={698} taille={190} haut={saute} ecrase={1 + saute / 420} regard={[-cote, -0.15]} humeur="concentre" clin={cligne(t, i + 11)} />; })}
      <Pion {...HERO} x={640 + (t < enfin + 0.3 ? (cible - 640) * 0.06 : flotte(t, 2, 4) * 5)} y={696} taille={216} ecrase={1 - presse * 0.06} regard={t < enfin + 0.7 ? vers(640, 600, cible, 290) : [Math.sin(t * 5), 0]} clin={cligne(t, 1)} />
    </>
  );
}

export const objets: Definition = {
  id: "objets",
  sol: "menthe",
  voix: ["film.objets.1", "film.objets.2", "objet.de_double", "objet.bouclier", "objet.peau_de_banane", "film.objets.3"],
  pauses: { 1: 0.45, 2: 0.55, 3: 0.6, 4: 0.7, 5: 0.8 },
  minima: { 3: 3.9, 4: 4.3 },
  queue: 0.8,
  musique: { fichier: "musique_plateau.ogg", gain: -13 },
  scene: (t, m) => {
    const k = instants(m);
    return (
      <>
        {t < k.sac ? <Ouverture t={t} m={m} /> : t < k.c3 ? <Sac t={t} m={m} /> : t < k.c4 ? <DeDouble t={t} m={m} /> : t < k.c5 ? <Bouclier t={t} m={m} /> : t < k.c6 ? <Banane t={t} m={m} /> : <Choisir t={t} m={m} />}
        {[k.sac, k.c3, k.c4, k.c5, k.c6].map((a) => <Clin key={a} t={t} a={a} />)}
      </>
    );
  },
  sons: (m) => {
    const k = instants(m), v = m.mot(1, "Voilà"), porte = m.mot(2, "porter"), plein = m.mot(2, "plus") - 0.05, touche = m.mot(2, "tour") + 0.1, de = m.mot(2, "dé", 1) - 0.05;
    const casse = m.v(3).a + 0.62, choc = m.mot(4, "attaque") - 0.05, jette = m.mot(5, "piège") - 0.05, premier = m.mot(5, "premier") - 0.1, enfin = m.mot(6, "Enfin");
    return [
      { t: k.ouvre - 0.05, son: "station_ouvre", gain: -4 }, ...[0, 1, 2].map((i) => ({ t: v + 0.1 + i * 0.4, son: `rejoindre_${i * 2 + 1}`, gain: -8 })),
      ...[k.sac, k.c3, k.c4, k.c5, k.c6].map((t) => ({ t: t - 0.12, son: "transition", gain: -6 })),
      ...[0, 1, 2].map((i) => ({ t: porte + 0.05 + i * 0.32, son: "pret", gain: -8, vitesse: 1 + i * 0.12 })), { t: plein, son: "erreur_douce", gain: -5 },
      { t: touche, son: "clic" }, { t: touche + 0.08, son: "objet_utilise", gain: -7 }, { t: de, son: "clic" }, { t: de + 0.05, son: "de_roule", gain: -5, duree: 0.55 }, { t: de + 0.58, son: "de_stop", gain: -4 },
      { t: casse, son: "objet_utilise", gain: -6 }, { t: casse + 0.05, son: "de_roule", gain: -4, duree: 0.7 }, { t: casse + 0.7, son: "de_stop", gain: -3 }, ...Array.from({ length: 8 }, (_, i) => ({ t: casse + 0.88 + (i + 1) * 0.2, son: `saut_case_${1 + (i % 4)}`, gain: -8 })),
      { t: m.mot(4, "bloque") - 0.3, son: "objet_utilise", gain: -7 }, { t: choc, son: "fumee_pouf", gain: -3 }, { t: choc + 0.02, son: "verdict_bon", gain: -8 },
      { t: jette, son: "catapulte", gain: -9 }, { t: jette + 0.55, son: "saut_case", gain: -7 }, ...[1, 2, 3].map((i) => ({ t: premier + i * 0.36, son: `saut_case_${i}`, gain: -6 })), { t: premier + 4 * 0.36, son: "piege", gain: -3 },
      ...[0, 1, 2, 3].map((i) => ({ t: enfin - 0.1 + i * 0.16, son: "saut_case_2", gain: -8 })),
    ];
  },
};

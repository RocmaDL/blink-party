// « La boutique ». Le rideau se lève, les objets sautent dans le sac, puis chacun se montre en action.
import reglages from "../../../apps/server/src/moteur/reglages.json";
import type { Definition, Montage } from "../moteur/temps";
import { av, borne, flotte, mele, ressort, sauts, secousse, trajet } from "../moteur/temps";
import { EcranTour } from "../moteur/ecrans";
import { C, Case, Ciel, cligne, Clin, De, Eclats, G, Gain, H, L, lancer, Main, Objet, Onde, Piece, Pion, T, Telephone, TROUPE, vers } from "../moteur/dessins";

const OBJETS = ["de_double", "bouclier", "peau_de_banane"] as const;
const prix = (o: (typeof OBJETS)[number]) => reglages.objets[o].prix;
const [HERO, TOM, SAMIR, LEA, , , , LUNE] = TROUPE;
const PLACE = [360, 640, 920];
/** Le sac tel que l’app l’affiche : noms et effets de la boutique. */
const SAC = [{ id: "de_double", nom: "Dé double", effet: ["Lance deux dés et avance de", "leur somme."] }, { id: "bouclier", nom: "Bouclier", effet: ["Pare le premier objet qui te vise,", "jusqu’à ton prochain tour."] }, { id: "peau_de_banane", nom: "Peau de banane", effet: ["Piège 3 à 6 cases devant un", "joueur : 5 pièces perdues."] }];

function instants(m: Montage) {
  const c = (n: number) => m.v(n).a - 0.24;
  return { ouvre: m.mot(1, "ouverte") - 0.15, sac: m.v(2).a - 0.25, tel: m.mot(2, "Tu les") - 0.3, c3: c(3), c4: c(4), c5: c(5), c6: c(6) };
}

/** L’étal de la boutique : store rayé, comptoir, et le volet turquoise. `volet` : 1 baissé, 0 levé. */
function Etal({ t, volet, children }: { t: number; volet: number; children?: React.ReactNode }) {
  const bas = 470;
  return (
    <>
      <rect x={130} y={150} width={1020} height={bas - 110} fill={C.rue} stroke={C.nuit} strokeWidth={10} />
      <rect x={150} y={400} width={980} height={26} fill={C.terre} stroke={C.nuit} strokeWidth={6} />
      {children}
      {volet > 0.01 && (
        <>
          <clipPath id="volet"><rect x={138} y={150} width={1004} height={(bas - 118) * volet} /></clipPath>
          <g clipPath="url(#volet)">
            <rect x={138} y={150} width={1004} height={bas} fill={C.boutique} />
            {Array.from({ length: 11 }, (_, i) => <path key={i} d={`M138 ${150 + (bas - 118) * volet - i * 34}h1004`} stroke={C.nuit} strokeWidth={5} opacity={0.35} />)}
            <G x={640} y={150 + (bas - 118) * (volet - 0.5)} e={1.5}><rect x={-60} y={-60} width={120} height={120} rx={26} fill={C.nuit} /><path d="M-32-22H32M-22-22V26H22V-22M-8 26V4H8V26" stroke={C.boutique} strokeWidth={9} fill="none" strokeLinejoin="round" strokeLinecap="round" /></G>
          </g>
          <path d={`M138 ${150 + (bas - 118) * volet}h1004`} stroke={C.nuit} strokeWidth={14} />
        </>
      )}
      <rect x={100} y={bas - 20} width={1080} height={300} fill={C.braise} stroke={C.nuit} strokeWidth={8} />
      <rect x={84} y={bas - 34} width={1112} height={44} rx={14} fill={C.ambre} stroke={C.nuit} strokeWidth={8} />
      {Array.from({ length: 12 }, (_, i) => { const x = 88 + i * 92; return <path key={i} d={`M${x} 96H${x + 92}V${166 + Math.sin(t * 1.6 + i) * 2}a46 34 0 0 1-92 0Z`} fill={i % 2 ? C.lampe : C.boutique} stroke={C.nuit} strokeWidth={7} strokeLinejoin="round" />; })}
      <rect x={76} y={70} width={1128} height={40} rx={14} fill={C.store} stroke={C.nuit} strokeWidth={8} />
    </>
  );
}
const Prix = ({ x, y, n, e = 1 }: { x: number; y: number; n: number; e?: number }) => <G x={x} y={y} e={e}><rect x={-58} y={-29} width={116} height={58} rx={29} fill={C.nuit} stroke={C.boutique} strokeWidth={4} /><T x={-14} y={15} taille={38}>{n}</T><Piece x={30} taille={38} /></G>;

function Ouverture({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), volet = 1 - av(t, k.ouvre, 0.55, "rebond"), tremble = t < k.ouvre ? secousse(t, k.ouvre - 0.45, 7, 1) : 0, voila = m.mot(1, "Voilà");
  return (
    <>
      <Ciel t={t} />
      <G x={tremble}>
        <Etal t={t} volet={borne(volet)}>
          {OBJETS.map((o, i) => { const a = voila + 0.1 + i * 0.4, vu = ressort(t, a), hop = Math.max(0, Math.sin(Math.PI * borne((t - a) / 0.45))); return <G key={o}><Objet id={o} x={PLACE[i]!} y={300 - hop * 26} taille={190} e={1 + 0.16 * vu * (1 - av(t, a + 0.5, 0.3))} rot={flotte(t, i) * 2} />{t > k.ouvre + 0.3 && <Prix x={PLACE[i]!} y={398} n={prix(o)} e={ressort(t, k.ouvre + 0.35 + i * 0.08)} />}</G>; })}
        </Etal>
      </G>
      {[SAMIR, HERO, TOM].map((p, i) => { const x = [250, 640, 1030][i]!, a = 0.3 + i * 0.12, joie = Math.max(0, Math.sin(Math.PI * borne((t - k.ouvre - 0.25 - i * 0.07) / 0.45))) * 50; return <Pion key={i} {...p} x={x} y={mele(960, 716, av(t, a, 0.5, "rebond"))} taille={i === 1 ? 200 : 178} haut={joie} ecrase={1 + joie / 420} regard={t < k.ouvre ? [0, -1] : vers(x, 600, PLACE[Math.min(2, Math.max(0, Math.floor((t - voila - 0.1) / 0.4)))]!, 280)} clin={cligne(t, i)} />; })}
    </>
  );
}

/** Trois places dans le sac, pas une de plus. Puis le tour : l’objet d’abord, le dé après. */
function Sac({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), a = m.mot(2, "porter"), plein = m.mot(2, "plus") - 0.05, tour = av(t, k.tel, 0.5, "douce");
  const debut = m.mot(2, "début"), touche = m.mot(2, "tour") + 0.1, de = m.mot(2, "dé", 1) - 0.05;
  const xs = [0, 1, 2].map((i) => mele(640 + (i - 1) * 220, 300 + (i - 1) * 150, tour)), y = mele(250, 200, tour), e = mele(1, 0.72, tour);
  const joue = av(t, touche + 0.1, 0.5, "sortie"), refus = t - plein;
  const jet = lancer(t, de + 0.1, 0.5, 6, 2);
  return (
    <>
      <Ciel t={t} graine={5} />
      <path d={`M-20 640Q640 590 1300 640V740H-20Z`} fill={C.releve} stroke={C.nuit} strokeWidth={6} />
      {xs.map((x, i) => { const pose = a + 0.05 + i * 0.32, q = av(t, pose - 0.3, 0.32, "douce"), sorti = i === 0 && t > touche; return (
        <G key={i}>
          <G x={x} y={y} e={e * (1 + 0.12 * Math.exp(-7 * Math.abs(t - pose - 0.04)))}><rect x={-92} y={-92} width={184} height={184} rx={40} fill={C.nuit} stroke={t > pose ? C.pomme : C.trait} strokeWidth={8} strokeDasharray={t > pose ? undefined : "22 18"} /></G>
          {q > 0 && !sorti && <Objet id={OBJETS[i]!} x={mele(PLACE[i]!, x, q)} y={mele(-130, y, q)} taille={170} e={e} rot={(1 - q) * -40} />}
          <Eclats t={t} a={pose} x={x} y={y} r={150} n={10} couleurs={[C.pomme, C.lampe]} />
        </G>
      ); })}
      {/* Le quatrième rebondit : le sac est plein. */}
      {refus > -0.32 && refus < 0.9 && <Objet id="de_double" x={refus < 0 ? mele(1180, 940, av(t, plein - 0.32, 0.32, "lin")) : 940 + 520 * refus} y={refus < 0 ? mele(-60, 200, av(t, plein - 0.32, 0.32, "entree")) : 200 - 620 * refus + 1700 * refus * refus} taille={150} rot={refus * 420} />}
      <Eclats t={t} a={plein} x={900} y={200} r={110} n={8} couleurs={[C.store]} />
      <Pion {...HERO} x={mele(640, 300, tour)} y={650} taille={mele(230, 220, tour)} haut={Math.max(0, Math.sin(Math.PI * borne((t - touche - 0.55) / 0.4))) * 40} ecrase={1 + 0.1 * Math.exp(-6 * Math.abs(t - touche - 0.6))} regard={t < k.tel ? vers(640, 560, xs[Math.min(2, Math.max(0, Math.floor((t - a) / 0.32)))]!, y) : [0.8, -0.5]} clin={cligne(t, 3)} />
      {joue > 0 && <Objet id={OBJETS[0]} x={mele(884, 300, joue)} y={mele(300, 412, joue) - 150 * Math.sin(Math.PI * joue)} taille={170} e={1 + 0.2 * Math.sin(Math.PI * joue)} rot={mele(-40, 0, joue)} op={1 - av(t, de + 0.05, 0.2)} />}
      {tour > 0 && (
        <G x={mele(1500, 960, av(t, k.tel + 0.22, 0.55, "rebond"))} y={372}>
          <Telephone id="sac" h={690} rot={3}><EcranTour perso={HERO} sac={SAC} pieces={12} joue={t > touche && t < touche + 0.3 ? 0 : undefined} appui={av(t, de - 0.1, 0.1) * (1 - av(t, de + 0.16, 0.12))} parti={t > de + 0.12 ? 1 : 0} /></Telephone>
          <Onde t={t} a={touche} x={20} y={-160} r={110} couleur={C.pomme} /><Onde t={t} a={de} x={-6} y={166} r={120} couleur={C.pomme} />
          <Main x={trajet(t, [[0, 90], [debut, 40, 0.4, "douce"], [touche + 0.35, 16, 0.35, "douce"]])} y={trajet(t, [[0, 460], [debut, -156, 0.4, "douce"], [touche + 0.35, 172, 0.35, "douce"]])} appui={Math.max(av(t, touche - 0.1, 0.1) * (1 - av(t, touche + 0.14, 0.12)), av(t, de - 0.1, 0.1) * (1 - av(t, de + 0.16, 0.2)))} />
        </G>
      )}
      {t > de && <De x={mele(960, 580, av(t, de, 0.4))} y={mele(560, 250, av(t, de, 0.4)) - 80 * Math.sin(Math.PI * av(t, de, 0.4))} taille={170} {...jet} />}
    </>
  );
}

const cx = (i: number) => 190 + i * 150, cy = (i: number) => 560 + 12 * Math.sin(i * 1.4);
function Piste({ t, cam = 0, type, children, de = -2, a = 22 }: { t: number; cam?: number; type?: (i: number) => { type: "bleue" | "petite"; creux?: number }; children?: React.ReactNode; de?: number; a?: number }) {
  return (
    <>
      <Ciel t={t} graine={9} glisse={cam * 0.15} />
      <path d={`M${-60 - cam * 0.3} 500Q${300 - cam * 0.3} 360 ${760 - cam * 0.3} 480T1700 430V${H + 20}H-460Z`} fill={C.releve} stroke={C.nuit} strokeWidth={6} />
      <G x={-cam}>
        <path d={`M-900 600L${cx(de)} ${cy(de) + 34}${Array.from({ length: a - de }, (_, i) => `L${cx(de + i + 1)} ${cy(de + i + 1) + 34}`).join("")}V${H + 40}H-900Z`} fill={C.allee} stroke={C.nuit} strokeWidth={6} />
        {Array.from({ length: a - de }, (_, j) => { const i = j + de, x = cx(i), c = type?.(i) ?? { type: i % 2 ? "bleue" as const : "petite" as const }; return x - cam < -120 || x - cam > L + 120 ? null : <Case key={i} type={c.type} x={x} y={cy(i) + 10} r={64} gain={c.type === "bleue" ? "+4" : "+2"} enfonce={c.creux ?? 0} />; })}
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
    <Piste t={t} cam={cam} type={(i) => ({ type: i % 2 ? "bleue" : "petite", creux: i > 0 && i < 9 ? (t > depart + i * pas ? 10 * Math.exp(-8 * (t - depart - i * pas)) : 0) : 0 })}>
      <Pion {...HERO} x={s.x} y={s.y} taille={170} haut={s.haut} ecrase={s.ecrase} regard={t < depart ? [0.2, -1] : [1, 0]} clin={cligne(t, 6)} />
      <G x={cam}>
        {t < casse && <Objet id="de_double" x={cx(0) + 160} y={mele(-140, 250, av(t, a - 0.1, 0.45, "rebond"))} taille={250} rot={secousse(t, casse - 0.28, 9, 1)} />}
        <Eclats t={t} a={casse} x={350} y={250} r={260} n={16} couleurs={[C.ciel, C.lampe]} />
        {t >= casse && [d1, d2].map((d, i) => <De key={i} x={mele(350, 520 + i * 260, q)} y={250 - 110 * Math.sin(Math.PI * q)} taille={190} {...d} ecrase={1 - 0.16 * Math.exp(-9 * Math.max(0, t - casse - roule)) * (t > casse + roule ? 1 : 0)} />)}
        <T x={650} y={272} taille={70} contour={10} lettre={() => ({ e: ressort(t, casse + roule) })}>+</T>
      </G>
    </Piste>
  );
}

function Bouclier({ t, m }: { t: number; m: Montage }) {
  const a = m.v(4).a, arme = m.mot(4, "bloque") - 0.35, choc = m.mot(4, "attaque") - 0.05, jette = choc - 0.52;
  const vol = borne((t - jette) / 0.52), apres = t - choc, casse = choc + 0.75;
  return (
    <G x={640} y={720} e={1.2}><G x={-640} y={-700}>
      <Piste t={t} cam={-150} />
      <Pion {...LUNE} x={1010} y={574} taille={210} rot={-8 * Math.sin(Math.PI * borne((t - jette + 0.3) / 0.5))} ecrase={1 + 0.1 * Math.sin(Math.PI * borne((t - jette + 0.3) / 0.5))} regard={[-1, 0]} sourcils={apres > 0.1 ? -0.8 : 1} clin={cligne(t, 9)} haut={apres > 0 ? 0 : 10 * Math.max(0, Math.sin(t * 9)) * (t > arme ? 1 : 0)} />
      <Pion {...HERO} x={330} y={570} taille={210} regard={[1, 0]} clin={apres > -0.25 && apres < 0.12 ? 1 : cligne(t, 4)} rot={secousse(t, choc, 5)} haut={apres > 0.3 ? Math.abs(Math.sin((apres - 0.3) * 7)) * 34 : 0} />
      {t < casse + 0.3 && <Objet id="bouclier" x={mele(330, 520, av(t, arme, 0.32, "rebond")) + secousse(t, choc, 18)} y={mele(mele(-150, 250, av(t, a - 0.1, 0.42, "rebond")), 460, av(t, arme, 0.32, "douce"))} taille={mele(230, 290, av(t, arme, 0.32))} rot={secousse(t, choc, 7)} op={1 - av(t, casse, 0.28)} e={1 + 0.35 * av(t, casse, 0.28)} />}
      <Eclats t={t} a={choc} x={650} y={450} r={230} n={16} couleurs={[C.lampe, C.ciel]} trait={13} />
      <Eclats t={t} a={casse + 0.05} x={520} y={460} r={220} n={12} couleurs={[C.ciel, C.argent]} />
      {t > jette - 0.4 && apres < 1.1 && <Objet id="paquet" x={apres < 0 ? mele(930, 670, vol) : 670 + 500 * apres} y={apres < 0 ? mele(390, 440, vol) - 150 * Math.sin(Math.PI * vol) : 440 - 760 * apres + 1500 * apres * apres} taille={130} rot={apres < 0 ? vol * -300 : -300 + 500 * apres} e={ressort(t, jette - 0.4)} />}
    </G></G>
  );
}

function Banane({ t, m }: { t: number; m: Montage }) {
  const a = m.v(5).a, jette = m.mot(5, "piège") - 0.05, pose = jette + 0.55, premier = m.mot(5, "premier") - 0.1, pas = 0.36, glisse = premier + 4 * pas, perd = Math.max(glisse + 0.25, m.mot(5, "perd"));
  const CASE = 4, points = [{ t: 0, x: cx(0), y: cy(0) }, ...[1, 2, 3, 4].map((i) => ({ t: premier + i * pas, x: cx(i), y: cy(i) }))], s = sauts(t, points, 0.32, 84), chute = av(t, glisse, 0.42, "sortie"), vol = borne((t - jette) / 0.55);
  const peau = { x: vol < 1 ? mele(1016, cx(CASE) + 40, vol) : cx(CASE) + 40 + av(t, glisse, 0.5) * 330, y: vol < 1 ? mele(400, cy(CASE) - 36, vol) - 190 * Math.sin(Math.PI * vol) : cy(CASE) - 36 - Math.sin(Math.PI * av(t, glisse, 0.5)) * 210 };
  return (
    <G x={640} y={720} e={1.18}><G x={-640} y={-706}>
    <Piste t={t} cam={-10} type={(i) => ({ type: i === CASE ? "petite" : i % 2 ? "bleue" : "petite" })}>
      <Pion {...HERO} x={1056} y={596} taille={190} regard={t < pose ? [-0.6, -0.4] : [-1, 0]} clin={cligne(t, 2)} haut={t > perd ? Math.abs(Math.sin((t - perd) * 7)) * 30 : 0} rot={-10 * Math.sin(Math.PI * borne((t - jette + 0.2) / 0.5))} />
      <Pion {...TOM} x={s.x + chute * 26} y={s.y + (chute > 0 ? 0 : 0)} taille={176} haut={s.haut + 120 * Math.sin(Math.PI * chute)} ecrase={chute > 0 ? 1 - 0.2 * Math.exp(-8 * Math.max(0, t - glisse - 0.42)) * (chute >= 1 ? 1 : 0) : s.ecrase} rot={chute * 340 + (chute >= 1 ? 20 : 0) * Math.exp(-4 * Math.max(0, t - glisse - 0.42))} regard={t > glisse ? [0, 1] : [1, 0.1]} clin={cligne(t, 5)} sourcils={t > glisse + 0.4 ? -0.9 : 0} />
      {t < jette && <Objet id="peau_de_banane" x={1016} y={mele(-140, 376, av(t, a - 0.1, 0.45, "rebond"))} taille={230} rot={flotte(t, 3) * 4} />}
      {t >= jette && t < glisse + 0.5 && <Objet id="peau_de_banane" {...peau} taille={mele(230, 120, av(t, jette, 0.5))} rot={vol < 1 ? vol * 360 : av(t, glisse, 0.5, "lin") * 500} />}
      <Eclats t={t} a={pose} x={cx(CASE) + 40} y={cy(CASE) - 10} r={90} n={8} couleurs={[C.pomme]} />
      <Eclats t={t} a={glisse} x={cx(CASE)} y={cy(CASE) - 20} r={190} n={14} couleurs={[C.store, C.lampe]} />
      {t > perd && Array.from({ length: 5 }, (_, i) => { const u = t - perd - i * 0.03, g = -Math.PI / 2 + (i - 2) * 0.42; return u < 0 || u > 1.2 ? null : <Piece key={i} x={cx(CASE) + Math.cos(g) * 420 * u} y={420 + Math.sin(g) * 560 * u + 950 * u * u} taille={56} tour={u * 1.6 + i * 0.2} />; })}
      <Gain t={t} a={perd} x={cx(CASE)} y={260} texte={`−${reglages.objets.peau_de_banane.perte}`} taille={110} tenue={1.6} />
    </Piste>
    </G></G>
  );
}

function Choisir({ t, m }: { t: number; m: Montage }) {
  const a = m.v(6).a, enfin = m.mot(6, "Enfin"), cible = trajet(t, [[0, 360], [a + 0.5, 640, 0.35], [a + 1.05, 920, 0.35], [a + 1.6, 640, 0.35], [a + 2.1, 360, 0.4]]);
  const presse = av(t, enfin - 0.2, 1.4, "douce");
  return (
    <>
      <Ciel t={t} />
      <Etal t={t} volet={0}>{OBJETS.map((o, i) => { const pres = borne(1 - Math.abs(cible - PLACE[i]!) / 170); return <G key={o}><Objet id={o} x={PLACE[i]!} y={300 - pres * 14} taille={190} e={1 + 0.18 * pres} rot={flotte(t, i) * 2} /><Prix x={PLACE[i]!} y={398} n={prix(o)} /></G>; })}</Etal>
      {[TOM, SAMIR, LEA, LUNE].map((p, i) => { const cote = i % 2 ? 1 : -1, rang = i < 2 ? 0 : 1, x = 640 + cote * (mele(760, 215 + rang * 200, av(t, enfin - 0.15 + i * 0.16, 0.6, "rebond")) - presse * 24), saute = t > enfin + 0.4 ? Math.abs(Math.sin((t - enfin) * 8 + i * 1.7)) * 34 : 0; return <Pion key={i} {...p} x={x} y={716} taille={180} haut={saute} ecrase={1 + saute / 420} regard={[-cote, -0.15]} sourcils={0.9} clin={cligne(t, i + 11)} />; })}
      <Pion {...HERO} x={640 + (t < enfin + 0.3 ? (cible - 640) * 0.12 : flotte(t, 2, 4) * 5)} y={716} taille={210} ecrase={1 - presse * 0.06} regard={t < enfin + 0.7 ? vers(640, 600, cible, 290) : [Math.sin(t * 5), 0]} clin={cligne(t, 1)} />
    </>
  );
}

export const objets: Definition = {
  id: "objets",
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

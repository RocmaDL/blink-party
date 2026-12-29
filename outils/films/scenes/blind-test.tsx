// « Blind test ». Tout bat au rythme de l’extrait : les barres, les pions, et les points qui fondent. L’extrait est « La Lettre à Élise »,
// de Beethoven, jouée par son.py : une œuvre du domaine public, aucune musique du commerce.
import { pointsMoitie } from "@serveur/mini-jeux/blind-test";
import type { Definition, Montage } from "../moteur/temps";
import { alea, av, borne, flotte, mele, ressort, trajet } from "../moteur/temps";
import { C, Ciel, cligne, Clin, Confettis, Eclats, G, H, L, Main, Onde, Pion, T, Tele, Telephone, TEINTE, Titre, TROUPE, vers } from "../moteur/dessins";
import { Champ, Ecran, surTelephone, Temps } from "../moteur/ecrans";

const [HERO, TOM, SAMIR, LEA] = TROUPE;
/** Pulsation de l’extrait : 132 croches à la minute, comme dans son.py. */
const BAT = 60 / 132;
const REPONSE = "lettre a elise beethoven", FILM = "titanic";

function instants(m: Montage) {
  const tel = m.mot(1, "écris") - 0.55, ecrit = m.mot(1, "écris") + 0.1;
  const ecran = m.v(2).a - 0.25, titre = m.mot(2, "titre") - 0.05, artiste = m.mot(2, "artiste") - 0.1, deux = m.mot(2, "deux") - 0.05, envoi = m.mot(2, "même réponse") + 0.1;
  const film = m.mot(2, "Pour un") - 0.15, nom = m.mot(2, "écris son nom") - 0.35, envoi2 = m.v(2).b + 0.05, course = m.v(3).a - 0.25, un = m.mot(3, "rapide") + 0.05, trois = m.v(3).b + 0.35;
  return { tel, ecrit, ecran, titre, artiste, deux, envoi, film, nom, envoi2, course, un, trois };
}
/** L’écran de la télé pendant l’écoute : les barres de l’extrait, et la catégorie. */
function Ecoute({ t, titre, teinte = C.trait }: { t: number; titre: string; teinte?: string }) {
  return (
    <>
      <rect width={L} height={H} fill={C.releve} />
      {Array.from({ length: 11 }, (_, i) => { const b = (t / BAT) % 1, h = 70 + 250 * Math.abs(Math.sin(t * (3.1 + alea(i, 2) * 2.4) + i * 1.7)) * (0.62 + 0.38 * Math.exp(-3.5 * b)) * Math.sin(Math.PI * ((i + 1.4) / 12.8)); return <rect key={i} x={206 + i * 80} y={420 - h} width={54} height={h} rx={27} fill={teinte} />; })}
      <T x={640} y={580} taille={92} max={1100}>{titre}</T>
    </>
  );
}
function Note({ x, y, e, rot, couleur, double = false }: { x: number; y: number; e: number; rot: number; couleur: string; double?: boolean }) {
  return <G x={x} y={y} e={e} rot={rot}><path d={double ? "M-26 34V-40L34-52V22" : "M10 34V-46Q14-22 36-18"} fill="none" stroke={C.nuit} strokeWidth={20} strokeLinejoin="round" strokeLinecap="round" /><path d={double ? "M-26 34V-40L34-52V22" : "M10 34V-46Q14-22 36-18"} fill="none" stroke={couleur} strokeWidth={10} strokeLinejoin="round" strokeLinecap="round" />{(double ? [[-38, 36], [22, 24]] : [[-3, 36]]).map(([a, b], i) => <ellipse key={i} cx={a} cy={b} rx={18} ry={14} fill={couleur} stroke={C.nuit} strokeWidth={6} transform={`rotate(-18 ${a} ${b})`} />)}</G>;
}
const Notes = ({ t, x, y, n = 7 }: { t: number; x: number; y: number; n?: number }) => <>{Array.from({ length: n }, (_, i) => { const u = ((t * 0.42 + i / n) % 1), g = -Math.PI * (0.12 + 0.76 * alea(i, 5)); return <Note key={i} x={x + Math.cos(g) * (300 + 330 * u)} y={y + Math.sin(g) * (130 + 250 * u)} e={Math.sin(Math.PI * u) * 1.15} rot={flotte(t, i, 2) * 16} couleur={[C.lagon, C.rose, C.pomme, C.mandarine, C.lampe][i % 5]!} double={i % 2 === 0} />; })}</>;
/** Un pion qui danse sur le temps. */
const danse = (t: number, i: number) => { const b = (t / BAT / 2 + i * 0.5) % 1; return { haut: 26 * Math.sin(Math.PI * b), rot: 9 * Math.sin((t / BAT) * Math.PI + i), ecrase: 1 + 0.07 * Math.sin(2 * Math.PI * b) }; };

/** Les deux cases à trouver. */
function CaseReponse({ x, nom, vide, trouve, points, t, a, l = 171, vif = 0 }: { x: number; nom: string; vide: string; trouve: readonly string[]; points: number; t: number; a: number; l?: number; vif?: number }) {
  const q = av(t, a, 0.16, "lin"), fait = q > 0.5, ex = Math.abs(Math.cos(Math.PI * q));
  return (
    <G x={x + l / 2} y={366} ex={Math.max(0.05, ex)} e={1 + 0.06 * vif + 0.12 * Math.sin(Math.PI * av(t, a, 0.4, "lin"))}>
      <rect x={-l / 2} y={-46} width={l} height={fait && trouve.length > 1 ? 112 : 92} rx={14} fill={fait ? C.lampe : C.nuit} stroke={fait ? C.lampe : vif > 0.1 ? C.lampe : C.trait} strokeWidth={4} strokeDasharray={fait ? undefined : "11 8"} />
      {fait ? <><path d={`M${-l / 2 + 15}-20l7 8 13-15`} fill="none" stroke={C.nuit} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" /><T x={-l / 2 + 42} y={-13} taille={20} police="texte" ancre="g" couleur={C.nuit}>{nom}</T><T x={l / 2 - 11} y={-13} taille={20} ancre="d" couleur={C.nuit}>{`+${points}`}</T>{trouve.map((s, i) => <T key={i} x={-l / 2 + 14} y={18 + i * 27} taille={23} police="texte" ancre="g" couleur={C.nuit} max={l - 26}>{s}</T>)}</>
        : <><T x={-l / 2 + 15} y={-10} taille={21} police="texte" ancre="g">{nom}</T><T x={-l / 2 + 15} y={20} taille={20} police="texte4" ancre="g" couleur={C.brume}>{vide}</T></>}
    </G>
  );
}

const TEL = { x: 1040, y: 372, h: 690, rot: 3 };
function Ecouter({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), arrive = av(t, k.tel, 0.5, "rebond"), tx = mele(640, 440, av(t, k.tel, 0.5, "douce")), tel = { ...TEL, x: mele(1560, TEL.x, arrive) }, n = Math.floor(borne((t - k.ecrit) / 1.1) * 15);
  return (
    <>
      <Ciel t={t} />
      <path d={`M-20 640Q640 592 1300 640V${H + 20}H-20Z`} fill={C.releve} stroke={C.nuit} strokeWidth={6} />
      <Tele id="blind" x={tx} y={330} l={600 * (1 + 0.012 * Math.exp(-4 * ((t / BAT) % 1)))}><Ecoute t={t} titre="Extrait 1 sur 12" /></Tele>
      <Notes t={t} x={tx} y={330} />
      <Titre t={t} a={0.25} tenue={Math.max(1.3, k.tel - 1.15)} y={104} taille={92}>Blind test</Titre>
      {[HERO, TOM, SAMIR, LEA].map((p, i) => { const x = mele([170, 470, 800, 1110][i]!, [120, 330, 555, 760][i]!, av(t, k.tel, 0.5, "douce")); return <Pion key={i} {...p} x={x} y={704} taille={188} {...danse(t, i)} regard={i === 0 && t > k.tel + 0.2 ? [1, -0.4] : vers(x, 600, tx, 340)} clin={cligne(t, i)} />; })}
      {arrive > 0 && (
        <Telephone id="b1" {...tel}>
          <Ecran perso={HERO} titre="À TOI !" suite="Écris le titre et l’artiste.">
            <T x={20} y={168} taille={21} police="texte" ancre="g">Extrait 1 sur 12</T><Temps y={186} reste={0.92 - (t - k.tel) * 0.03} couleur={C.pomme} />
            <Champ y={222} t={t} texte={REPONSE.slice(0, Math.max(0, n))} exemple="ex. : Zaz Je veux" couleur={C.pomme} />
            <CaseReponse x={16} nom="Titre" vide="à trouver" trouve={[]} points={0} t={t} a={1e9} /><CaseReponse x={203} nom="Artiste" vide="à trouver" trouve={[]} points={0} t={t} a={1e9} />
          </Ecran>
        </Telephone>
      )}
    </>
  );
}

/** Le téléphone en très gros : le champ et les cases prennent l’écran. */
function Repondre({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), film = t >= k.film + 0.24, bascule = av(t, k.film, 0.24, "entree") - av(t, k.film + 0.24, 0.3, "sortie"), tel = { x: 868, y: 640 - 20, h: 1130, rot: 0 }, monte = av(t, k.ecran + 0.03, 0.5, "rebond"), y = mele(1500, tel.y, monte);
  const texte = film ? FILM : REPONSE, a = film ? k.nom : k.ecran + 0.4, b = film ? k.envoi2 - 0.3 : k.deux + 0.1, envoi = film ? k.envoi2 : k.envoi, ecrit = t > envoi + 0.12 ? "" : texte.slice(0, Math.floor(borne((t - a) / (b - a)) * texte.length + 0.001));
  const fleche = surTelephone([338, 258], { ...tel, y }), mainY = trajet(t, [[0, 900], [k.envoi - 0.5, fleche[1], 0.4, "sortie"], [k.envoi + 0.2, 900, 0.4, "entree"], [k.envoi2 - 0.5, fleche[1], 0.4, "sortie"], [k.envoi2 + 0.2, 900, 0.4, "entree"]]), appui = Math.max(...[k.envoi, k.envoi2].map((e) => av(t, e - 0.08, 0.08) * (1 - av(t, e + 0.14, 0.12))));
  const vif = (c: number, d = 0.5) => Math.max(0, Math.sin(Math.PI * borne((t - c) / d))), joie = Math.max(vif(k.envoi + 0.15, 0.7), vif(k.envoi2 + 0.15, 0.7));
  return (
    <>
      <Ciel t={t} graine={5} />
      <path d={`M-20 650Q640 604 1300 650V${H + 20}H-20Z`} fill={C.releve} stroke={C.nuit} strokeWidth={6} />
      <G ey={1 - bascule} y={bascule * 230}><Tele id="b2" x={296} y={226} l={478}>{film ? <><Ecoute t={t} titre="Film" teinte={C.rose} />{Array.from({ length: 12 }, (_, i) => [28, 640].map((v) => <rect key={`${i}${v}`} x={((i * 116 - t * 120) % 1392 + 1392) % 1392 - 80} y={v} width={64} height={48} rx={10} fill={C.nuit} />))}</> : <Ecoute t={t} titre="Extrait 1 sur 12" />}</Tele></G>
      <Eclats t={t} a={k.envoi + 0.2} x={296} y={560} r={250} n={16} /><Eclats t={t} a={k.envoi2 + 0.2} x={296} y={560} r={250} n={16} />
      <Pion {...HERO} x={296} y={704} taille={250} {...danse(t, 0)} haut={danse(t, 0).haut * 0.5 + joie * 80} regard={t < k.titre ? [0, -1] : [1, -0.3]} clin={cligne(t, 2)} />
      <Telephone id="b3" {...tel} y={y}>
        <Ecran perso={HERO} titre="À TOI !" suite={film ? "Écris le nom du film." : "Écris le titre et l’artiste."}>
          <T x={20} y={166} taille={21} police="texte" ancre="g">{film ? "Film, extrait 2 sur 12" : "Extrait 1 sur 12"}</T><Temps y={184} reste={film ? 0.95 - (t - k.film) * 0.03 : 0.86 - (t - k.ecran) * 0.03} couleur={C.pomme} />
          <Champ y={222} t={t} texte={ecrit} exemple={film ? "ex. : Le Parrain" : "ex. : Zaz Je veux"} couleur={C.pomme} envoye={appui} />
          {film ? <CaseReponse key="f" x={16} l={358} nom="Film" vide="à trouver" trouve={["Titanic"]} points={pointsMoitie("principal", true, 3600)} t={t} a={k.envoi2 + 0.12} />
            : <><CaseReponse key="t" x={16} nom="Titre" vide="à trouver" trouve={["La Lettre", "à Élise"]} points={pointsMoitie("principal", false, 6000)} t={t} a={k.envoi + 0.12} vif={vif(k.titre)} /><CaseReponse key="a" x={203} nom="Artiste" vide="à trouver" trouve={["Beethoven"]} points={pointsMoitie("second", false, 6000)} t={t} a={k.envoi + 0.3} vif={vif(k.artiste)} /></>}
        </Ecran>
      </Telephone>
      <Onde t={t} a={k.envoi} x={fleche[0]} y={fleche[1]} r={130} couleur={C.pomme} /><Onde t={t} a={k.envoi2} x={fleche[0]} y={fleche[1]} r={130} couleur={C.pomme} />
      <Main x={fleche[0] + (mainY - fleche[1]) * 0.7} y={mainY + 10} appui={appui} e={1.05} />
    </>
  );
}

/** Les points fondent avec la musique : chacun garde ce qu’il reste au moment où il trouve. */
function Vite({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), delai = (u: number) => 30_000 * borne((u - k.course - 0.25) / (k.trois - k.course + 0.1)), valeur = pointsMoitie("principal", false, delai(t));
  const files = [{ p: HERO, a: k.un, x: 250 }, { p: TOM, a: (k.un + k.trois) / 2 + 0.1, x: 640 }, { p: LEA, a: k.trois, x: 1030 }], reste = (valeur - 250) / 250;
  return (
    <>
      <Ciel t={t} graine={9} />
      <path d={`M-20 650Q640 604 1300 650V${H + 20}H-20Z`} fill={C.releve} stroke={C.nuit} strokeWidth={6} />
      
      <rect x={190} y={92} width={900} height={54} rx={27} fill={C.nuit} stroke={C.trait} strokeWidth={6} /><rect x={199} y={101} width={882 * mele(0.5, 1, reste)} height={36} rx={18} fill={C.lampe} />
      <T x={640} y={300} taille={150} contour={12}>{String(valeur)}</T>
      {files.map(({ p, a, x }, i) => {
        const fait = t >= a, pts = pointsMoitie("principal", false, delai(a)), joie = fait ? Math.abs(Math.sin((t - a) * 6.4)) * 60 * Math.exp(-0.9 * (t - a)) * (1 - i * 0.25) : 0, e = 0.72 + (0.5 * (pts - 250)) / 250;
        return (
          <G key={i}>
            <Pion {...p} x={x} y={704} taille={240} {...(fait ? {} : danse(t, i))} haut={fait ? joie : danse(t, i).haut} regard={fait ? [0, -0.8] : vers(x, 600, 640, 240)} sourcils={!fait && t > k.un + 0.2 ? -0.7 : 0} clin={cligne(t, i + 4)} />
            <Eclats t={t} a={a} x={x} y={460} n={12} r={150} couleurs={[TEINTE[p.couleur], C.lampe]} />
            {fait && <G x={x} y={466 - av(t, a, 0.4) * 10} e={ressort(t, a)}><T y={0} taille={98 * e} contour={10} couleur={TEINTE[p.couleur]}>{`+${pts}`}</T></G>}
          </G>
        );
      })}
      <Confettis t={t} a={k.un} n={22} x0={180} l={300} duree={1.2} />
    </>
  );
}

export const blindTest: Definition = {
  id: "blind-test",
  voix: [1, 2, 3].map((n) => `film.blind-test.${n}`),
  pauses: { 1: 0.7, 2: 0.95 },
  queue: 1.3,
  musique: { fichier: "lettre-a-elise", gain: -8 },
  scene: (t, m) => {
    const k = instants(m);
    return <>{t < k.ecran ? <Ecouter t={t} m={m} /> : t < k.course ? <Repondre t={t} m={m} /> : <Vite t={t} m={m} />}<Clin t={t} a={k.ecran} /><Clin t={t} a={k.course} /></>;
  },
  sons: (m) => {
    const k = instants(m);
    return [
      { t: k.tel, son: "notification", gain: -9 }, { t: k.ecran - 0.12, son: "transition", gain: -8 }, { t: k.envoi, son: "clic", gain: -2 }, { t: k.envoi + 0.14, son: "verdict_bon", gain: -6 }, { t: k.envoi + 0.34, son: "pret", gain: -6, vitesse: 1.12 },
      { t: k.film, son: "transition", gain: -8 }, { t: k.envoi2, son: "clic", gain: -2 }, { t: k.envoi2 + 0.14, son: "verdict_bon", gain: -6 }, { t: k.course - 0.12, son: "transition", gain: -8 },
      { t: k.un, son: "pret", gain: -3, vitesse: 1.15 }, { t: (k.un + k.trois) / 2 + 0.1, son: "pret", gain: -5 }, { t: k.trois, son: "pret", gain: -7, vitesse: 0.85 },
    ];
  },
};

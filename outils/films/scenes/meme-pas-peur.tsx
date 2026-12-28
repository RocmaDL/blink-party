// « Mème pas peur ». Une image tombe, le texte la rend drôle, la table vote sans savoir de qui elle vient, puis un cœur choisit.
import { DessinCoeur, DessinVote } from "../../../apps/web/src/mini-jeux/meme-pas-peur/dessins";
import { MEME_POINTS_COEUR, type VoteMeme } from "@blink/shared";
import type { Definition, Montage } from "../moteur/temps";
import { av, borne, flotte, mele, ressort, trajet } from "../moteur/temps";
import { C, Ciel, cligne, Clin, Confettis, Eclats, G, H, Jeu, L, Main, Onde, Pion, T, Tele, Telephone, TEINTE, Titre, TROUPE, vers } from "../moteur/dessins";
import { Meme, Zone } from "../moteur/memes";
import { Champ, Ecran, surTelephone, Tuile } from "../moteur/ecrans";

const [HERO, TOM, SAMIR, LEA] = TROUPE;
const TEXTE = "C’était déjà comme ça";
const LIGNES = { chat: ["C’ÉTAIT DÉJÀ", "COMME ÇA"], hibou: ["PREMIER CAFÉ", "DE LA JOURNÉE"], escargot: ["J’ARRIVE DANS", "CINQ MINUTES"] } as const;
/** Le texte tel qu’il apparaît sur l’image, lettre après lettre. */
const enLignes = (n: number) => { const s = TEXTE.slice(0, n).toUpperCase(); return [s.slice(0, 12), s.slice(13)]; };

function instants(m: Montage) {
  const tel = m.mot(1, "À") - 0.3, ecrit = m.mot(1, "écrire") - 0.05, drole = m.v(1).b + 0.02;
  const vote = m.v(2).a - 0.25, tape = m.mot(2, "vote") + 0.05, qui = m.mot(2, "sans") + 0.1;
  const coeur = m.v(3).a - 0.25, donne = m.mot(3, "cœur") - 0.1, leve = m.v(3).b + 0.02;
  return { tel, ecrit, drole, vote, tape, qui, coeur, donne, leve };
}
const Terre = () => <path d={`M-20 650Q640 604 1300 650V${H + 20}H-20Z`} fill={C.releve} stroke={C.nuit} strokeWidth={6} />;
const Icone = ({ vote, couleur, ...p }: { vote: VoteMeme; couleur: string; x: number; y: number; taille: number; e?: number; rot?: number; op?: number }) => <g color={couleur}><Jeu {...p} boite={24}><DessinVote vote={vote} /></Jeu></g>;
const Coeurs = ({ couleur, ...p }: { couleur: string; x: number; y: number; taille: number; e?: number; rot?: number; op?: number }) => <g color={couleur}><Jeu {...p} boite={24}><DessinCoeur /></Jeu></g>;

function Ecrire({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), tombe = av(t, 0.75, 0.7, "sol"), glisse = av(t, k.tel, 0.5, "douce"), n = Math.floor(borne((t - k.ecrit) / (k.drole - k.ecrit)) * TEXTE.length + 0.001), rire = t > k.drole ? Math.exp(-1.6 * (t - k.drole)) : 0;
  const tel = { x: mele(1560, 1056, av(t, k.tel, 0.55, "rebond")), y: 374, h: 690, rot: 3 }, image = { x: mele(640, 420, glisse), y: mele(-330, mele(432, 350, glisse), tombe), rot: mele(-9, -3, tombe) + 5 * rire * Math.sin(t * 26) };
  const [cx, cy] = surTelephone([200 + 60 * Math.sin(t * 9), 640 + 30 * Math.sin(t * 13)], tel);
  return (
    <>
      <Ciel t={t} /><Terre />
      <Titre t={t} a={0.25} tenue={Math.max(1.3, k.tel - 1.2)} y={98} taille={84}>Mème pas peur</Titre>
      <Eclats t={t} a={k.drole} x={image.x} y={image.y} r={560} n={22} />
      <Meme id="chat" cle="g" t={t} l={mele(560, 640, glisse)} {...image} lignes={enLignes(n)}>{n === 0 && <Zone op={av(t, 1.6, 0.3) * (0.7 + 0.3 * Math.sin(t * 6))} />}</Meme>
      <Pion {...HERO} x={mele(170, 100, glisse)} y={710} taille={176} regard={vers(170, 600, image.x, image.y)} clin={rire > 0.2 ? 1 : cligne(t, 1)} haut={rire * 60 * Math.abs(Math.sin(t * 9))} />
      <Pion {...TOM} x={mele(1110, 770, glisse)} y={710} taille={176} regard={vers(1110, 600, image.x, image.y)} clin={rire > 0.2 ? 1 : cligne(t, 2)} haut={rire * 60 * Math.abs(Math.sin(t * 9 + 1))} />
      {t > k.tel - 0.05 && (
        <Telephone id="m1" {...tel}>
          <Ecran perso={HERO} titre="À TOI !" suite="Écris ton mème">
            <Meme id="chat" cle="p" t={t} l={344} x={195} y={296} lignes={enLignes(n)} trace={4}>{n === 0 && <Zone op={1} />}</Meme>
            <Champ y={468} t={t} texte={TEXTE.slice(0, n)} exemple="En bas" couleur={C.pomme} />
          </Ecran>
        </Telephone>
      )}
      {t > k.tel + 0.3 && <Main x={cx} y={mele(cy, 940, av(t, k.drole, 0.4, "entree"))} appui={t > k.ecrit && t < k.drole ? 0.5 + 0.5 * Math.sin(t * 26) : 0} e={0.78} />}
    </>
  );
}

const VOTES: readonly [VoteMeme, string][] = [["pour", "Drôle"], ["bof", "Bof"], ["contre", "Pas drôle"]];
function Voter({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), tel = { x: 1060, y: mele(1180, 374, av(t, k.vote + 0.05, 0.5, "rebond")), h: 690, rot: 0 }, cible = surTelephone([195, 330], { ...tel, y: 374 }), choisi = av(t, k.tape, 0.15);
  const mainY = trajet(t, [[0, 940], [k.tape - 0.55, cible[1], 0.42, "sortie"], [k.tape + 0.4, 940, 0.4, "entree"]]);
  // Chacun vote : le pouce part du pion et vient se coller sous l’image.
  const votes: { p: (typeof TROUPE)[number]; v: VoteMeme; a: number }[] = [{ p: HERO, v: "pour", a: k.tape + 0.1 }, { p: TOM, v: "pour", a: k.tape + 0.3 }, { p: SAMIR, v: "bof", a: k.tape + 0.5 }, { p: LEA, v: "pour", a: k.tape + 0.7 }];
  return (
    <>
      <Ciel t={t} graine={3} /><Terre />
      <Tele id="mv" x={420} y={252} l={680}>
        <rect width={L} height={H} fill={C.releve} />
        <Meme id="hibou" cle="v" t={t} l={720} x={640} y={320} lignes={LIGNES.hibou} />
        {votes.map(({ v, a }, i) => <G key={i} x={1130} y={120 + i * 150} e={ressort(t, a + 0.42)}><circle r={62} fill={v === "pour" ? C.pomme : C.lune} stroke={C.nuit} strokeWidth={8} /><Icone vote={v} couleur={C.nuit} x={0} y={0} taille={74} /></G>)}
        {/* L’auteur reste caché : l’étiquette ne montre qu’un point d’interrogation. */}
        <G x={132} y={320} e={ressort(t, k.qui) * (1 + 0.05 * Math.sin(t * 7))} rot={flotte(t, 3, 2) * 6}><circle r={92} fill={C.nuit} stroke={C.lampe} strokeWidth={9} strokeDasharray="22 15" /><T y={46} taille={130}>?</T></G>
      </Tele>
      {votes.map(({ p, v, a }, i) => { const x = 110 + i * 205, q = av(t, a, 0.45, "douce"), but: [number, number] = [420 + (490 * 680) / 1280, 252 + ((120 + i * 150 - 364) * 680) / 1280], doute = t > k.qui + 0.1; return (
        <G key={i}>
          <Pion {...p} x={x} y={708} taille={176} regard={doute ? [Math.sin((t - k.qui) * 5 + i * 1.6), 0] : t < k.tape ? vers(x, 600, 420, 250) : [0.2, -0.9]} sourcils={doute ? 0.45 : 0} clin={cligne(t, i)} haut={24 * Math.max(0, Math.sin(Math.PI * borne((t - a) / 0.3)))} />
          {q > 0 && q < 1 && <G x={mele(x, but[0], q)} y={mele(560, but[1], q) - 90 * Math.sin(Math.PI * q)}><circle r={36} fill={v === "pour" ? C.pomme : C.lune} stroke={C.nuit} strokeWidth={6} /><Icone vote={v} couleur={C.nuit} x={0} y={0} taille={44} /></G>}
        </G>
      ); })}
      <Telephone id="m2" {...tel}>
        <Ecran perso={HERO} titre="À TOI !" suite="Vote">
          <T x={195} y={196} taille={34} max={350}>Il t’a fait rire ?</T>
          {VOTES.map(([v, nom], i) => <Tuile key={v} x={20} y={236 + i * 192} l={350} h={172} choisie={i === 0 ? choisi : 0} couleur={C.pomme}><Icone vote={v} couleur={i === 0 && choisi > 0.5 ? C.nuit : C.lampe} x={-104} y={0} taille={84} /><T x={-38} y={12} taille={34} ancre="g" couleur={i === 0 && choisi > 0.5 ? C.nuit : C.lampe} max={196}>{nom}</T></Tuile>)}
        </Ecran>
      </Telephone>
      <Onde t={t} a={k.tape} x={cible[0]} y={cible[1]} r={120} couleur={C.pomme} />
      <Main x={cible[0] + 40} y={mainY + 16} appui={av(t, k.tape - 0.08, 0.08) * (1 - av(t, k.tape + 0.16, 0.12))} e={0.9} />
    </>
  );
}

function Aimer({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), memes = [{ id: "chat", x: 226 }, { id: "escargot", x: 640 }, { id: "hibou", x: 1054 }] as const, gagne = av(t, k.leve, 0.45, "rebond"), main = trajet(t, [[0, 960], [k.donne - 0.65, 372, 0.5, "sortie"], [k.donne + 0.3, 960, 0.45, "entree"]]);
  const saute = av(t, k.leve + 0.1, 0.55, "douce"), cx = 640 + mele(168, 214, gagne), cy = mele(148, 128, gagne);
  return (
    <>
      <Ciel t={t} graine={8} /><Terre />
      {/* L’auteure se dévoile : elle bondit derrière son image. */}
      {saute >= 0.5 && <Pion {...LEA} x={640} y={mele(690, 172, saute) - 190 * Math.sin(Math.PI * saute)} taille={176} regard={[0, 0.7]} ombre={false} clin={cligne(t, 3)} haut={saute === 1 ? 20 * Math.abs(Math.sin((t - k.leve) * 7)) : 0} />}
      {memes.map(({ id, x }, i) => {
        const roi = i === 1, entre = av(t, k.coeur + 0.05 + i * 0.1, 0.5, "rebond"), y = mele(-300, roi ? mele(276, 312, gagne) : 276, entre), bat = roi ? 1 + 0.09 * Math.max(0, Math.sin(Math.PI * borne((t - k.donne) / 0.4))) : 1;
        return <Meme key={id} id={id} cle={`c${i}`} t={t} l={380} x={x + (i - 1) * 22 * gagne} y={y} rot={[-3, 2, 3][i]! * (1 - (roi ? gagne : 0))} e={(roi ? 1 + 0.2 * gagne : 1 - 0.14 * gagne) * bat} lignes={LIGNES[id]} cadre={roi && t > k.donne ? C.pomme : C.lampe} trace={16} />;
      })}
      {[HERO, TOM, SAMIR, LEA].map((p, i) => { const x = [110, 340, 940, 1170][i]!, vu = Math.floor((t - k.coeur) / 0.5 + i) % 3; return i === 3 && saute >= 0.5 ? null : <Pion key={i} {...p} x={i === 3 ? mele(x, 640, saute) : x} y={(i === 3 ? mele(708, 172, saute) - 190 * Math.sin(Math.PI * saute) : 708)} taille={176} regard={vers(x, 610, t > k.donne ? 640 : memes[vu]!.x, 280)} clin={cligne(t, i)} haut={i < 3 && t > k.leve ? 44 * Math.abs(Math.sin((t - k.leve) * 6 + i)) * Math.exp(-0.7 * (t - k.leve)) : 0} />; })}
      {t > k.donne && <><Coeurs couleur={C.nuit} x={cx} y={cy} taille={156} e={ressort(t, k.donne)} rot={12} /><Coeurs couleur={C.store} x={cx} y={cy} taille={122} e={ressort(t, k.donne)} rot={12} /></>}
      {t > k.donne && [0, 1, 2, 3, 4].map((i) => { const u = (t - k.donne - i * 0.07) / 0.9; return u > 0 && u < 1 ? <Coeurs key={i} couleur={C.store} x={640 + (i - 2) * 130 * u} y={250 - 200 * u} taille={56 * (1 - u * 0.5)} op={1 - u * u} /> : null; })}
      {t > k.leve + 0.35 && <G x={640} y={646} e={ressort(t, k.leve + 0.35)}><T taille={116} contour={12} couleur={TEINTE[LEA.couleur]}>{`+${MEME_POINTS_COEUR}`}</T></G>}
      <Onde t={t} a={k.donne} x={640} y={346} r={150} couleur={C.pomme} /><Confettis t={t} a={k.leve + 0.05} n={46} />
      <Main x={640 + (main - 372) * 0.3} y={main + 6} appui={av(t, k.donne - 0.08, 0.08) * (1 - av(t, k.donne + 0.16, 0.12))} e={1} />
    </>
  );
}

export const memePasPeur: Definition = {
  id: "meme-pas-peur",
  voix: [1, 2, 3].map((n) => `film.meme-pas-peur.${n}`),
  pauses: { 1: 0.95, 2: 0.7 },
  queue: 1.7,
  musique: { fichier: "musique_lobby.ogg", gain: -13 },
  scene: (t, m) => {
    const k = instants(m);
    return <>{t < k.vote ? <Ecrire t={t} m={m} /> : t < k.coeur ? <Voter t={t} m={m} /> : <Aimer t={t} m={m} />}<Clin t={t} a={k.vote} /><Clin t={t} a={k.coeur} /></>;
  },
  sons: (m) => {
    const k = instants(m), pas = (k.drole - k.ecrit) / TEXTE.length;
    return [
      { t: 1.2, son: "saut_case_1", gain: -4 }, { t: k.tel, son: "notification", gain: -9 }, ...Array.from({ length: Math.floor(TEXTE.length / 2) }, (_, i) => ({ t: k.ecrit + i * 2 * pas, son: "clic", gain: -13, vitesse: 1 + 0.06 * (i % 3) })), { t: k.drole, son: "verdict_bon", gain: -5 },
      { t: k.vote - 0.12, son: "transition", gain: -7 }, { t: k.tape, son: "clic", gain: -2 }, ...[0, 1, 2, 3].map((i) => ({ t: k.tape + 0.52 + i * 0.2, son: `rejoindre_${i + 2}`, gain: -9 })), { t: k.qui, son: "fumee_pouf", gain: -10 },
      { t: k.coeur - 0.12, son: "transition", gain: -7 }, { t: k.donne, son: "pret", gain: -3 }, { t: k.leve, son: "victoire_manche", gain: -6 },
    ];
  },
};

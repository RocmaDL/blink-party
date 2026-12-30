// « Mème pas peur ». Une image tombe, le texte la rend drôle, la table vote sans savoir de qui elle vient, puis un cœur choisit.
import { DessinCoeur, DessinVote } from "../../../apps/web/src/mini-jeux/meme-pas-peur/dessins";
import { MEME_POINTS_COEUR, type VoteMeme } from "@blink/shared";
import type { Definition, Montage } from "../moteur/temps";
import { av, borne, flotte, mele, ressort, trajet } from "../moteur/temps";
import { C, Ciel, cligne, Clin, Colline, Confettis, Eclats, G, Jeu, Main, Onde, Pion, T, Tele, Telephone, Titre, TROUPE, vers } from "../moteur/dessins";
import { COEUR } from "../moteur/accessoires";
import { Meme, Zone } from "../moteur/memes";
import { Champ, ClavierTel, doigtFrappe, Ecran, frappe, surTelephone, toucheTel, Tuile } from "../moteur/ecrans";

const [HERO, TOM, SAMIR, LEA] = TROUPE;
const TEXTE = "C’était déjà comme ça";
const LIGNES = { chat: ["C’était déjà", "comme ça"], hibou: ["Premier café", "de la journée"], escargot: ["J’arrive dans", "cinq minutes"] } as const;
/** Le texte tel qu’il apparaît sur l’image, lettre après lettre. */
const enLignes = (n: number) => [TEXTE.slice(0, Math.min(n, 12)), TEXTE.slice(13, n)];
/** Les lettres que le doigt frappe : une sur deux, au rythme des « clic ». */
const FRAPPE = [...TEXTE].filter((_, i) => i % 2 === 0).join("");

function instants(m: Montage) {
  const tel = m.mot(1, "À") - 0.3, ecrit = m.mot(1, "écrire") - 0.05, drole = m.v(1).b + 0.02;
  const vote = m.v(2).a - 0.25, tape = m.mot(2, "vote") + 0.05, qui = m.mot(2, "sans") + 0.1;
  const coeur = m.v(3).a - 0.25, donne = m.mot(3, "cœur") - 0.1, leve = m.v(3).b + 0.02;
  return { tel, ecrit, drole, vote, tape, qui, coeur, donne, leve };
}
const Decor = ({ t }: { t: number }) => <><Ciel /><Colline t={t} y={492} courbe={56} /></>;
/** Le téléphone en gros plan : le bas de l’appareil sort du cadre. */
const TEL = { x: 1037, y: 459, h: 805 }, CLAVIER = 452;
/** Un vote, comme au verdict de la télé : son dessin sur un disque blanc. */
const Vote = ({ vote, r, ...p }: { vote: VoteMeme; r: number; x: number; y: number; e?: number }) => <G {...p}><circle r={r} fill={C.papier} /><g color={C.encre}><Jeu taille={r * 1.25} boite={24}><DessinVote vote={vote} /></Jeu></g></G>;
/** Le coup de cœur, bordé de blanc comme à la télé. */
const Coeur = (p: { x: number; y: number; taille: number; e?: number; rot?: number; op?: number }) => <g color={C.store}><Jeu {...p} boite={24}><path d={COEUR} stroke={C.papier} strokeWidth={6} strokeLinejoin="round" /><DessinCoeur /></Jeu></g>;

function Ecrire({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), tombe = av(t, 0.75, 0.7, "sol"), glisse = av(t, k.tel, 0.5), n = Math.floor(borne((t - k.ecrit) / (k.drole - k.ecrit)) * TEXTE.length + 0.001), rire = t > k.drole ? Math.exp(-1.6 * (t - k.drole)) : 0;
  const tel = { ...TEL, x: mele(1560, TEL.x, av(t, k.tel, 0.55, "rebond")) }, image = { x: mele(640, 417, glisse), y: mele(-330, mele(446, 284, glisse), tombe), rot: mele(-9, -2, tombe) + 5 * rire * Math.sin(t * 26) };
  const f = frappe(t, FRAPPE, k.ecrit, k.drole - (k.drole - k.ecrit) / TEXTE.length), [cx, cy] = surTelephone(doigtFrappe(f, CLAVIER, toucheTel), tel);
  return (
    <>
      <Decor t={t} />
      <Eclats t={t} a={k.drole} x={image.x} y={image.y} r={560} n={22} />
      <Meme id="chat" cle="g" t={t} l={mele(500, 570, glisse)} {...image} lignes={enLignes(n)}>{n === 0 && <Zone op={av(t, 1.6, 0.3) * (0.7 + 0.3 * Math.sin(t * 6))} />}</Meme>
      <Titre t={t} a={0.25} tenue={Math.max(1.3, k.tel - 1.2)} y={140} taille={132}>Mème pas peur</Titre>
      {[HERO, TOM].map((p, i) => { const x = mele([190, 1090][i]!, [240, 594][i]!, glisse); return <Pion key={i} {...p} x={x} y={690} taille={200} regard={vers(x, 600, image.x, image.y)} humeur={i === 0 && t > k.ecrit && t < k.drole ? "concentre" : undefined} clin={cligne(t, i + 1)} haut={rire * 60 * Math.abs(Math.sin(t * 9 + i))} rot={rire * 11 * Math.sin(t * 9 + i)} ecrase={1 + rire * (0.2 * Math.abs(Math.sin(t * 9 + i)) - 0.12)} />; })}
      {t > k.tel - 0.05 && (
        <>
          <Telephone id="m1" {...tel}>
            <Ecran perso={HERO} suite="Écris ton mème" haut={70} pion={false}>
              <Meme id="chat" cle="p" t={t} l={350} x={195} y={230} lignes={enLignes(n)} trace={0}><Zone couleur={C.pomme} /></Meme>
              <Champ y={374} t={t} texte={TEXTE.slice(0, n)} exemple="En bas" couleur={C.pomme} />
              <ClavierTel y0={CLAVIER} appui={f.appui} />
            </Ecran>
          </Telephone>
          <Main x={cx} y={mele(cy, 940, av(t, k.drole, 0.4, "entree"))} appui={f.pose} e={0.95} />
        </>
      )}
    </>
  );
}

const VOTES: readonly [VoteMeme, string][] = [["pour", "Drôle"], ["bof", "Bof"], ["contre", "Pas drôle"]];
function Voter({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), tv = { x: 410, y: 264, l: 740 }, tel = { ...TEL, y: mele(1200, TEL.y, av(t, k.vote + 0.05, 0.5, "rebond")) }, cible = surTelephone([300, 280], TEL), choisi = av(t, k.tape, 0.15), vote = choisi > 0.5;
  const mainY = trajet(t, [[0, 940], [k.tape - 0.55, cible[1], 0.42, "sortie"], [k.tape + 0.4, 940, 0.4, "entree"]]);
  // Chacun vote : le pouce part du pion, entre dans la télé, passe derrière l’image et se pose à côté.
  const votes: { p: (typeof TROUPE)[number]; v: VoteMeme; a: number }[] = [{ p: HERO, v: "pour", a: k.tape + 0.1 }, { p: TOM, v: "pour", a: k.tape + 0.3 }, { p: SAMIR, v: "bof", a: k.tape + 0.5 }, { p: LEA, v: "pour", a: k.tape + 0.7 }];
  const place = (i: number) => [1134, 217 + i * 138] as const, ou = (i: number) => 120 + i * 193, e = tv.l / 1360;
  const avis = votes.map(({ v, a }, i) => { const q = av(t, a, 0.45, "douce"); return q > 0 && <Vote key={i} vote={v} r={66} x={mele(640 + (ou(i) - tv.x) / e, place(i)[0], q)} y={mele(364 + (560 - tv.y) / e, place(i)[1], q) - 165 * Math.sin(Math.PI * q)} e={1 + 0.22 * Math.sin(Math.PI * borne((t - a - 0.42) / 0.3))} />; });
  return (
    <>
      <Decor t={t} />
      <G x={tv.x} y={tv.y} e={e}><G x={-640} y={-364}>{avis}</G></G>
      <Tele id="mv" {...tv}>
        <Colline t={t} y={606} courbe={50} />
        <T x={64} y={118} taille={84} ancre="g">Drôle ou pas drôle{"\u00a0"}?</T>
        {avis}
        <Meme id="hibou" cle="v" t={t} l={690} x={640} y={424} lignes={LIGNES.hibou} />
        {/* L’auteur reste caché : à la place de son pion, un point d’interrogation. */}
        <G x={148} y={424} e={ressort(t, k.qui) * (1 + 0.05 * Math.sin(t * 7))} rot={flotte(t, 3, 2) * 6}><T y={92} taille={270}>?</T></G>
      </Tele>
      {votes.map(({ p, a }, i) => { const x = ou(i), doute = t > k.qui + 0.1; return <Pion key={i} {...p} x={x} y={690} taille={166} regard={doute ? [Math.sin((t - k.qui) * 5 + i * 1.6), 0] : t < k.tape ? vers(x, 600, 420, 250) : [0.2, -0.9]} humeur={doute ? "malin" : undefined} clin={cligne(t, i)} haut={24 * Math.max(0, Math.sin(Math.PI * borne((t - a) / 0.3)))} />; })}
      <Telephone id="m2" {...tel}>
        <Ecran perso={HERO} titre={vote ? "" : "À toi\u00a0!"} question={["Il t’a fait rire\u00a0?"]} haut={158} regard={vote ? [-0.6, -0.9] : [-0.4, 0.8]}>
          {vote && <T x={20} y={38} taille={25} ancre="g">On attend les autres</T>}
          <T x={20} y={113} taille={18} police="texte4" ancre="g">Le mème est à la télé.</T>
          {VOTES.map(([v, nom], i) => <Tuile key={v} x={20} y={190 + i * 152} l={350} h={144} choisie={i === 0 ? choisi : 0} couleur={C.pomme}><Vote vote={v} r={40} x={-119} y={0} /><T x={-61} y={11} taille={32} ancre="g">{nom}</T></Tuile>)}
          {vote && <G x={357} y={204} e={ressort(t, k.tape + 0.08)}><circle r={17} fill={C.encre} /><path d="M-7 0l5 5 9-10" fill="none" stroke={C.papier} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" /></G>}
        </Ecran>
      </Telephone>
      <Onde t={t} a={k.tape} x={cible[0]} y={cible[1]} r={80} />
      <Main x={cible[0]} y={mainY + 12} appui={av(t, k.tape - 0.08, 0.08) * (1 - av(t, k.tape + 0.16, 0.12))} e={0.95} />
    </>
  );
}

function Aimer({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), memes = [{ id: "chat", x: 228 }, { id: "escargot", x: 640 }, { id: "hibou", x: 1052 }] as const, gagne = av(t, k.leve, 0.45, "rebond"), main = trajet(t, [[0, 960], [k.donne - 0.65, 372, 0.5, "sortie"], [k.donne + 0.3, 960, 0.45, "entree"]]);
  const saute = av(t, k.leve + 0.1, 0.55, "douce"), cx = 640 - mele(158, 192, gagne), cy = mele(140, 214, gagne);
  return (
    <>
      <Decor t={t} />
      <Confettis t={t} a={k.leve + 0.05} n={46} /><Onde t={t} a={k.donne} x={640} y={250} r={290} couleur={C.papier} />
      {t > k.donne && [0, 1, 2, 3, 4].map((i) => { const u = (t - k.donne - i * 0.07) / 0.9; return u > 0 && u < 1 ? <Coeur key={i} x={640 + (i - 2) * (30 + 110 * u)} y={160 - 120 * u} taille={58 * (1 - u * 0.4)} op={1 - u ** 4} /> : null; })}
      {/* L’auteure se dévoile : elle bondit derrière son image. */}
      {saute >= 0.5 && <Pion {...LEA} x={640} y={mele(690, 194, saute) - 190 * Math.sin(Math.PI * saute)} taille={176} regard={[0, 0.7]} humeur="clin" ombre={false} haut={saute === 1 ? 14 * Math.abs(Math.sin((t - k.leve) * 7)) : 0} />}
      {memes.map(({ id, x }, i) => {
        const roi = i === 1, entre = av(t, k.coeur + 0.05 + i * 0.1, 0.5, "rebond"), y = mele(-300, roi ? mele(250, 330, gagne) : 250, entre), bat = roi ? 1 + 0.09 * Math.max(0, Math.sin(Math.PI * borne((t - k.donne) / 0.4))) : 1;
        return <Meme key={id} id={id} cle={`c${i}`} t={t} l={352} x={x + (i - 1) * 22 * gagne} y={y} rot={[-3, 2, 3][i]! * (1 - (roi ? gagne : 0))} e={(roi ? 1 + 0.2 * gagne : 1 - 0.14 * gagne) * bat} lignes={LIGNES[id]} corps={88} cadre={roi && t > k.donne ? C.pomme : C.papier} trace={16} />;
      })}
      {[HERO, TOM, SAMIR, LEA].map((p, i) => { const x = [124, 330, 940, 1148][i]!, vu = Math.floor((t - k.coeur) / 0.5 + i) % 3; return i === 3 && saute >= 0.5 ? null : <Pion key={i} {...p} x={i === 3 ? mele(x, 640, saute) : x} y={i === 3 ? mele(690, 194, saute) - 190 * Math.sin(Math.PI * saute) : 690} taille={190} regard={vers(x, 610, t > k.donne ? 640 : memes[vu]!.x, saute >= 0.5 ? 130 : 280)} humeur={saute >= 0.5 ? "surpris" : undefined} clin={cligne(t, i)} haut={i < 3 && t > k.leve ? 44 * Math.abs(Math.sin((t - k.leve) * 6 + i)) * Math.exp(-0.7 * (t - k.leve)) : 0} />; })}
      {t > k.donne && <Coeur x={cx} y={cy} taille={118} e={ressort(t, k.donne)} rot={-12} />}
      {t > k.leve + 0.35 && <G x={640} y={640} e={ressort(t, k.leve + 0.35)}><T taille={130}>{`+${MEME_POINTS_COEUR}`}</T></G>}
      <Main x={660 + (main - 372) * 0.1} y={main + 6} appui={av(t, k.donne - 0.08, 0.08) * (1 - av(t, k.donne + 0.16, 0.12))} e={1} />
    </>
  );
}

export const memePasPeur: Definition = {
  id: "meme-pas-peur",
  sol: "rose",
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

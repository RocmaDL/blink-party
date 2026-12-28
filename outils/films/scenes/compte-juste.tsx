// « Compte juste ». Le bocal tient la vedette : il se remplit, il se cache, il se découvre. Le compte est vrai : 12 pièces tombent.
import type { Definition, Montage } from "../moteur/temps";
import { alea, av, borne, mele, ressort, trajet } from "../moteur/temps";
import { Bocal, entasser, GRAND, PieceBocal } from "../moteur/accessoires";
import { C, cligne, Clin, Confettis, Eclats, G, H, Image, L, Main, Onde, Pion, T, Telephone, TEINTE, Titre, TROUPE, vers } from "../moteur/dessins";
import { Chiffres, chiffre, Ecran, surTelephone } from "../moteur/ecrans";

const [HERO, TOM, SAMIR, LEA] = TROUPE;
const N = 12, TAILLE = 174, TAS = entasser(N, GRAND, 5, TAILLE);
/** Les réponses : une seule à une pièce près. */
const REPONSES = [{ p: TOM, n: 8 }, { p: HERO, n: 13 }, { p: SAMIR, n: 17 }, { p: LEA, n: 22 }] as const;

function instants(m: Montage) {
  const pluie = 0.75, dernier = m.v(1).b + 0.25, ferme = m.mot(2, "ferme") - 0.35, tel = m.mot(2, "écris") - 0.5, c1 = m.mot(2, "nombre") - 0.05, envoi = m.v(2).b + 0.12, plan3 = m.v(3).a - 0.3, compte = plan3 + 0.35, juste = m.mot(3, "gagne") - 0.1;
  return { pluie, dernier, ferme, tel, c1, c2: c1 + 0.38, envoi, plan3, compte, juste };
}
const Decor = () => <Image nom="mini-jeux/compte-juste/fond.webp" l={L} h={H} />;
/** Les pièces du bocal, dans son repère : `arrivee(i)` donne l’instant où chacune touche le tas. */
function Pieces({ t, arrivee, allume }: { t: number; arrivee: (i: number) => number; allume?: number }) {
  return <>{TAS.map((p, i) => ({ ...p, i })).sort((a, b) => b.y - a.y).map(({ x, y, i }) => {
    const a = arrivee(i), chute = 0.42, u = borne((t - a + chute) / chute);
    if (u <= 0) return null;
    const but = GRAND.hauteur - 9 - y, bond = u >= 1 ? 26 * Math.abs(Math.sin((t - a) * 14)) * Math.exp(-9 * (t - a)) : 0, vu = allume === undefined ? 0 : ressort(t, allume + i * 0.085) * Math.exp(-3 * Math.max(0, t - allume - i * 0.085));
    return <G key={i} x={GRAND.largeur / 2 + mele(x * 0.35, x, u)} y={mele(-900, but, u * u) - bond} e={1 + 0.22 * vu}><PieceBocal x={0} y={0} taille={TAILLE * 1.16} pose={i} rot={(1 - u) * 260 + alea(i, 3) * 40 - 20} /></G>;
  })}</>;
}

function Tomber({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), arrivee = (i: number) => k.pluie + 0.45 + ((k.dernier - k.pluie - 0.45) * i) / (N - 1), ferme = av(t, k.ferme, 0.5, "sol"), glisse = av(t, k.tel, 0.5, "douce"), bx = mele(640, 350, glisse), tel = { x: mele(1560, 1010, av(t, k.tel, 0.55, "rebond")), y: 364, h: 700, rot: 0 };
  const saisie = t > k.c2 ? "13" : t > k.c1 ? "1" : "", appui = t > k.c1 && t < k.c1 + 0.16 ? "1" : t > k.c2 && t < k.c2 + 0.16 ? "3" : null, touches = [chiffre("1", 420), chiffre("3", 420), [195, 806] as [number, number]].map((p) => surTelephone(p, { ...tel, x: 1010 }));
  const mx = trajet(t, [[0, touches[0]![0]], [k.c1 + 0.12, touches[1]![0], 0.22], [k.c2 + 0.2, touches[2]![0], 0.3]]), my = trajet(t, [[0, 960], [k.c1 - 0.5, touches[0]![1], 0.42, "sortie"], [k.c1 + 0.12, touches[1]![1], 0.22], [k.c2 + 0.2, touches[2]![1], 0.3], [k.envoi + 0.3, 960, 0.4, "entree"]]), tape = Math.max(...[k.c1, k.c2, k.envoi].map((a) => av(t, a - 0.07, 0.07) * (1 - av(t, a + 0.12, 0.1))));
  const derniere = Math.floor(borne((t - k.pluie) / (k.dernier - k.pluie)) * N), suit = Math.max(0, 1 - (t - arrivee(Math.min(N - 1, derniere)) + 0.42) / 0.42);
  return (
    <>
      <Decor />
      <Bocal x={bx} y={650} e={mele(0.72, 0.62, glisse) * (1 + 0.03 * Math.sin(Math.PI * borne((t - k.ferme - 0.4) / 0.25)))} toile={ferme} id="cj"><Pieces t={t} arrivee={arrivee} /></Bocal>
      {[TOM, HERO, SAMIR, LEA].map((p, i) => { const x = mele([116, 300, 980, 1164][i]!, [116, 715, 980, 1164][i]!, glisse), cache = t > k.ferme + 0.2; return <Pion key={i} {...p} x={x} y={700 + (i === 1 ? 0 : 280 * glisse)} taille={176} regard={cache ? [vers(x, 600, bx, 400)[0], 0.1] : vers(x, 600, bx, mele(560, 90, suit))} clin={cligne(t, i)} sourcils={cache ? -0.5 : 0} haut={cache ? 22 * Math.max(0, Math.sin(Math.PI * borne((t - k.ferme - 0.25) / 0.3))) : 0} />; })}
      <Titre t={t} a={0.2} tenue={1.45} y={118} taille={104}>Compte juste</Titre>
      {t > k.tel - 0.05 && (
        <>
          <Telephone id="cj" {...tel}>
            <Ecran perso={HERO} titre="À TOI !" suite="Écris ton compte">
              <T x={195} y={176} taille={21} police="texte">Combien de pièces sont tombées ?</T>
              <T x={195} y={222} taille={20} police="texte" couleur={C.brume}>Ton compte</T>
              <rect x={60} y={238} width={270} height={136} rx={22} fill={C.rue} stroke={saisie ? C.pomme : C.trait} strokeWidth={5} /><T x={195} y={340} taille={92} couleur={saisie ? C.lampe : C.trait}>{saisie || "?"}</T>
              <Chiffres y0={420} appui={appui} />
              <rect y={766} width={390} height={78} fill={C.nuit} /><rect x={20} y={772} width={350} height={62} rx={20} fill={saisie ? C.pomme : C.releve} /><T x={195} y={813} taille={28} couleur={saisie ? C.nuit : C.brume}>{t > k.envoi ? "Envoyé" : "Envoyer"}</T>
            </Ecran>
          </Telephone>
          <Onde t={t} a={k.envoi} x={touches[2]![0]} y={touches[2]![1]} r={120} couleur={C.pomme} />
          <Main x={mx} y={my + 10} appui={tape} e={0.82} />
        </>
      )}
    </>
  );
}

function Verifier({ t, m }: { t: number; m: Montage }) {
  const k = instants(m), leve = 1 - av(t, k.compte - 0.1, 0.45, "douce"), n = Math.min(N, Math.max(0, Math.floor((t - k.compte - 0.3) / 0.085))), fini = k.compte + 0.3 + N * 0.085, juste = Math.max(k.juste, fini + 0.15);
  return (
    <>
      <Decor />
      <Bocal x={640} y={560} e={0.52} toile={leve} id="cv"><Pieces t={t} arrivee={() => -9} allume={k.compte + 0.3} /></Bocal>
      {n > 0 && <G x={640} y={214} e={1 + 0.12 * Math.max(0, Math.sin(Math.PI * borne((t - fini) / 0.3)))}><T y={52} taille={170} contour={16}>{String(n)}</T></G>}
      {REPONSES.map(({ p, n: r }, i) => {
        const x = [130, 370, 910, 1150][i]!, gagne = p === HERO, a = k.plan3 + 0.12 + i * 0.07, clair = t > juste, saut = gagne && clair ? Math.abs(Math.sin((t - juste) * 6)) * 90 * Math.exp(-0.55 * (t - juste)) : 0;
        return (
          <G key={i}>
            <Pion {...p} x={x} y={706} taille={gagne ? 210 : 180} regard={clair ? (gagne ? [0, -0.8] : vers(x, 600, 370, 480)) : vers(x, 600, 640, 380)} sourcils={clair && !gagne ? 0.6 : 0} clin={cligne(t, i)} haut={saut} gris={clair && !gagne ? 0.65 : 0} />
            <G x={x} y={430 - saut} e={ressort(t, a) * (gagne && clair ? 1.18 : 1)}><path d="M-82-58H82Q98-58 98-42V34Q98 50 82 50H20L0 76-20 50H-82Q-98 50-98 34V-42Q-98-58-82-58Z" fill={clair ? (gagne ? C.pomme : C.brume) : C.lampe} stroke={C.nuit} strokeWidth={8} strokeLinejoin="round" /><T y={24} taille={76} couleur={C.nuit}>{String(r)}</T></G>
          </G>
        );
      })}
      <Eclats t={t} a={juste} x={370} y={560} r={280} n={20} />
      {t > juste + 0.2 && <G x={300} y={236} e={ressort(t, juste + 0.2)}><T taille={100} contour={12} couleur={TEINTE[HERO.couleur]}>+100</T></G>}
      <Confettis t={t} a={juste} n={50} />
    </>
  );
}

export const compteJuste: Definition = {
  id: "compte-juste",
  voix: [1, 2, 3].map((n) => `film.compte-juste.${n}`),
  pauses: { 1: 0.7, 2: 0.95 },
  minima: { 1: 3.6 },
  queue: 2.2,
  musique: { fichier: "musique_compte_juste.ogg", gain: -11 },
  scene: (t, m) => { const k = instants(m); return <>{t < k.plan3 ? <Tomber t={t} m={m} /> : <Verifier t={t} m={m} />}<Clin t={t} a={k.plan3} /></>; },
  sons: (m) => {
    const k = instants(m), fini = k.compte + 0.3 + N * 0.085, juste = Math.max(k.juste, fini + 0.15);
    return [
      ...Array.from({ length: N }, (_, i) => ({ t: k.pluie + 0.45 + ((k.dernier - k.pluie - 0.45) * i) / (N - 1), son: `compteur_tic_${(i % 3) + 1}`, gain: -4 })), { t: k.ferme, son: "transition", gain: -5 }, { t: k.tel, son: "notification", gain: -9 },
      { t: k.c1, son: "clic", gain: -3 }, { t: k.c2, son: "clic", gain: -3 }, { t: k.envoi, son: "clic", gain: -1 }, { t: k.plan3 - 0.12, son: "transition", gain: -8 },
      ...Array.from({ length: N }, (_, i) => ({ t: k.compte + 0.3 + i * 0.085, son: "compteur_tic", gain: -9, vitesse: 1 + i * 0.03 })), { t: juste, son: "victoire_manche", gain: -5 },
    ];
  },
};

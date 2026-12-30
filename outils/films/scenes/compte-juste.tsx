// « Compte juste ». Le bocal tient la vedette : il se remplit, il se cache, il se découvre. Le compte est vrai : 12 pièces tombent.
import type { Definition, Montage } from "../moteur/temps";
import { alea, av, borne, mele, ressort, trajet } from "../moteur/temps";
import { Bocal, entasser, GRAND, PieceBocal } from "../moteur/accessoires";
import { Bloc, C, Ciel, cligne, Clin, Colline, Confettis, Eclats, G, Main, melange, Onde, Pion, T, Telephone, TEINTE, Titre, TROUPE, vers } from "../moteur/dessins";
import { Chiffres, chiffre, Ecran, surTelephone } from "../moteur/ecrans";

const [HERO, TOM, SAMIR, LEA] = TROUPE;
const N = 12, TAILLE = 158, TAS = entasser(N, GRAND, 5, TAILLE);
/** Les réponses : une seule à une pièce près. */
const REPONSES = [{ p: TOM, n: 8 }, { p: HERO, n: 13 }, { p: SAMIR, n: 17 }, { p: LEA, n: 22 }] as const;

function instants(m: Montage) {
  const pluie = 0.75, dernier = m.v(1).b + 0.25, ferme = m.mot(2, "ferme") - 0.35, tel = m.mot(2, "écris") - 0.5, c1 = m.mot(2, "nombre") - 0.05, envoi = m.v(2).b + 0.12, plan3 = m.v(3).a - 0.3, compte = plan3 + 0.35, juste = m.mot(3, "gagne") - 0.1;
  return { pluie, dernier, ferme, tel, c1, c2: c1 + 0.38, envoi, plan3, compte, juste };
}
const Decor = ({ t }: { t: number }) => <><Ciel /><Colline t={t} y={548} /></>;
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
  const saisie = t > k.c2 ? "13" : t > k.c1 ? "1" : "", appui = t > k.c1 && t < k.c1 + 0.16 ? "1" : t > k.c2 && t < k.c2 + 0.16 ? "3" : t > k.envoi && t < k.envoi + 0.16 ? "Envoyer" : null, touches = [chiffre("1"), chiffre("3"), chiffre("Envoyer")].map((p) => surTelephone(p, { ...tel, x: 1010 }));
  const mx = trajet(t, [[0, touches[0]![0]], [k.c1 + 0.12, touches[1]![0], 0.22], [k.c2 + 0.2, touches[2]![0], 0.3]]), my = trajet(t, [[0, 960], [k.c1 - 0.5, touches[0]![1], 0.42, "sortie"], [k.c1 + 0.12, touches[1]![1], 0.22], [k.c2 + 0.2, touches[2]![1], 0.3], [k.envoi + 0.3, 960, 0.4, "entree"]]), tape = Math.max(...[k.c1, k.c2, k.envoi].map((a) => av(t, a - 0.07, 0.07) * (1 - av(t, a + 0.12, 0.1))));
  const derniere = Math.floor(borne((t - k.pluie) / (k.dernier - k.pluie)) * N), suit = Math.max(0, 1 - (t - arrivee(Math.min(N - 1, derniere)) + 0.42) / 0.42);
  return (
    <>
      <Decor t={t} />
      <Bocal x={bx} y={mele(640, 600, glisse)} e={mele(0.6, 0.56, glisse) * (1 + 0.03 * Math.sin(Math.PI * borne((t - k.ferme - 0.4) / 0.25)))} toile={ferme} id="cj"><Pieces t={t} arrivee={arrivee} /></Bocal>
      {[TOM, HERO, SAMIR, LEA].map((p, i) => { const x = mele([90, 232, 1048, 1190][i]!, [90, 715, 1048, 1190][i]!, glisse), cache = t > k.ferme + 0.2; return <Pion key={i} {...p} x={x} y={700 + (i === 1 ? 0 : 280 * glisse)} taille={176} regard={cache ? [vers(x, 600, bx, 400)[0], 0.1] : vers(x, 600, bx, mele(560, 90, suit))} clin={cligne(t, i)} humeur={cache ? "surpris" : undefined} haut={cache ? 22 * Math.max(0, Math.sin(Math.PI * borne((t - k.ferme - 0.25) / 0.3))) : 0} />; })}
      <Titre t={t} a={0.2} tenue={1.45} y={140} taille={132}>Compte juste</Titre>
      {t > k.tel - 0.05 && (
        <>
          <Telephone id="cj" {...tel}>
            <Ecran perso={HERO} question={["Combien de pièces", "sont tombées ?"]} regard={[-0.5, 0.8]}>
              <T x={195} y={330} taille={118} couleur={saisie ? C.encre : melange(C.encre, C.papier, 0.5)}>{saisie || "?"}</T>
              <Chiffres appui={appui} couleur={saisie ? TEINTE[HERO.couleur] : undefined} />
            </Ecran>
          </Telephone>
          <Onde t={t} a={k.envoi} x={touches[2]![0]} y={touches[2]![1]} r={120} />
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
      <Decor t={t} />
      <Bocal x={640} y={570} e={0.44} toile={leve} id="cv"><Pieces t={t} arrivee={() => -9} allume={k.compte + 0.3} /></Bocal>
      <Eclats t={t} a={juste} x={330} y={590} r={280} n={20} />
      {n > 0 && <G x={640} y={214} e={1 + 0.12 * Math.max(0, Math.sin(Math.PI * borne((t - fini) / 0.3)))}><T y={62} taille={220}>{String(n)}</T></G>}
      {REPONSES.map(({ p, n: r }, i) => {
        const x = [112, 330, 950, 1168][i]!, gagne = p === HERO, a = k.plan3 + 0.12 + i * 0.07, clair = t > juste, saut = gagne && clair ? Math.abs(Math.sin((t - juste) * 6)) * 90 * Math.exp(-0.55 * (t - juste)) : 0;
        return (
          <G key={i}>
            <Pion {...p} x={x} y={706} taille={gagne ? 210 : 180} regard={clair ? (gagne ? [0, -0.8] : vers(x, 600, 330, 480)) : vers(x, 600, 640, 380)} humeur={clair ? (gagne ? "clin" : "decu") : undefined} clin={cligne(t, i)} haut={saut} />
            <G x={x} y={(gagne ? 470 : 496) - saut} e={ressort(t, a) * (gagne && clair ? 1.35 : 1)} op={clair && !gagne ? 0.5 : 1}><T taille={92}>{String(r)}</T></G>
          </G>
        );
      })}
      {t > juste + 0.2 && <G x={330} y={316} e={ressort(t, juste + 0.2)}><T taille={92}>+100</T></G>}
      <Confettis t={t} a={juste} n={50} />
    </>
  );
}

export const compteJuste: Definition = {
  id: "compte-juste",
  sol: "rose",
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

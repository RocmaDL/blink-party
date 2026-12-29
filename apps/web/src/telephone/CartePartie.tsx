"use client";

// La carte du plateau pendant la partie : petite sur l’écran d’attente, grande quand on la touche, cadrée sur les
// trajets à une bifurcation. Les positions passent par `carte.ts`, qui ne devance jamais la télé.

import { useEffect, useMemo, useRef, useState } from "react";
import { PLATEAU_ANNEAU_NAVETTES, PLATEAU_POTAGER_SATURNE, type EtatPublic, type IdCase, type IdNouveaute, type JoueurPublic, type Plateau } from "@blink/shared";
import { Bouton, CartePlateau, Icone, MiniCarte, type VueGardee } from "../composants";
import { Pion } from "../da";
import { pluriel } from "../lib/format";
import { cheminCourt, debuterSuivi, suivre, type Cliche, type Suivi } from "./carte";
import { vibrer } from "./commun";
import { IconeCase, NOM_CASE } from "./IconeCase";
import { casesDeMonDe, compteConnu, dejaJoue, ficheDeCase, monDe, navettesAQuai, navettesDeMonDe, phraseGain, plateauVisible, raccourcis, routeDuBlink, tournesolDeMonDe, type FicheDeCase, type MonDe, type Raccourci } from "./parcours";
import { NOM_LIEU } from "./tour";

const PLATEAUX = [PLATEAU_POTAGER_SATURNE, PLATEAU_ANNEAU_NAVETTES];

/** Un plateau par palier de nouveautés, gardé : la carte ne se recalcule pas à chaque message du serveur. */
const VISIBLES = new Map<string, Plateau>();

/** Le plateau tel qu’il est aujourd’hui : ce qui n’est pas encore ouvert y est une petite case, partout au téléphone. */
export function plateauDe(etat: EtatPublic): Plateau | null {
  const plateau = PLATEAUX.find((p) => p.id === etat.plateau.id);
  if (!plateau) return null;
  const ouvertes: readonly IdNouveaute[] | undefined = etat.plateau.nouveautes;
  const cle = `${plateau.id}:${ouvertes?.join() ?? "tout"}`;
  const garde = VISIBLES.get(cle) ?? plateauVisible(plateau, ouvertes);
  VISIBLES.set(cle, garde);
  return garde;
}

/** Positions et Blink à montrer. À garder au sommet du téléphone : le suivi a besoin de tous les états, dans l’ordre. */
export function useCarteSuivie(etat: EtatPublic | null): Cliche | null {
  const [garde, setGarde] = useState<Suivi | null>(null);
  let suivi = garde;
  if (etat && garde?.etat !== etat) {
    suivi = garde ? suivre(garde, etat) : debuterSuivi(etat);
    setGarde(suivi);
  }
  return suivi?.montre ?? null;
}

/** « Le Blink est 7 cases devant toi » (derrière, avec un Demi-tour), ou null si on ne sait pas y aller. */
export function phraseBlink(etat: EtatPublic, montre: Cliche, moiId: string): string | null {
  const plateau = plateauDe(etat);
  const moi = etat.joueurs.find((j) => j.id === moiId);
  const n = plateau && moi && (routeDuBlink(etat, plateau, montre, moi)?.length ?? 1) - 1;
  return n ? `Le Blink est ${n}\u00A0case${n > 1 ? "s" : ""} ${monDe(etat, moi!).arriere ? "derrière" : "devant"} toi` : null;
}

type PropsCartePartie = Pick<React.ComponentProps<typeof MiniCarte>, "variante" | "trajets" | "trajetChoisi" | "surTrajet" | "quartiers" | "quartierChoisi" | "surQuartier"> & { etat: EtatPublic; montre: Cliche; moiId: string };

/** « Raccourci : navette avec un 3 ou plus », juste avant de lancer ; la carte montre laquelle. Null s’il n’y en a pas à portée. */
export function phraseRaccourci(etat: EtatPublic, montre: Cliche, moi: JoueurPublic): string | null {
  const plateau = plateauDe(etat);
  const mieux = plateau && raccourcis(etat, plateau, montre, moi)[0];
  if (!mieux || mieux.gain === 0) return null;
  const quand = mieux.loin === 0 ? "sur ta case" : (mieux.acces.match(/avec un\u00A0\d+( ou plus)?/)?.[0] ?? "à portée de ton dé");
  return `Raccourci\u00A0: ${mieux.navette === null ? "Tournesol" : "navette"} ${quand}`;
}

/** La carte dans un écran qui pose une question : deux routes à comparer, un quartier à viser. */
export function CartePartie({ etat, montre, moiId, ...reste }: PropsCartePartie) {
  const plateau = plateauDe(etat);
  if (!plateau) return null;
  return <MiniCarte {...surLaCarte(etat, plateau, montre, moiId)} etiquette={decrire(etat, montre, moiId, "Carte du plateau")} {...reste} />;
}

/** Ce que toute carte montre : pions, Blink, navettes à quai, décor, pièges connus. */
function surLaCarte(etat: EtatPublic, plateau: Plateau, montre: Cliche, moiId: string) {
  const { tournesol, citerne, pousses } = montre.decor;
  const couleur = (id: string) => etat.joueurs.find((j) => j.id === id)?.couleur;
  return {
    plateau,
    joueurs: etat.joueurs.map((j) => ({ ...j, connecte: j.estBot || j.connecte, position: montre.positions[j.id] ?? null })),
    moiId,
    actifId: etat.phase === "tour_joueur" ? etat.joueurActifId : null,
    caseBlink: montre.caseBlink,
    navettes: navettesAQuai(etat),
    tournesol,
    citerne,
    pousses: pousses.flatMap((p) => couleur(p.joueurId) ? [{ caseId: p.caseId, couleur: couleur(p.joueurId)! }] : []),
    pieges: (etat.pieges ?? []).flatMap((p) => couleur(p.poseurId) ? [{ caseId: p.caseId, couleur: couleur(p.poseurId)! }] : []),
  };
}

function decrire(etat: EtatPublic, montre: Cliche, moiId: string, debut: string): string {
  const { tournesol, citerne } = montre.decor;
  return [
    debut,
    phraseBlink(etat, montre, moiId),
    tournesol && `Le Tournesol ouvre la route vers ${tournesol === "est" ? "l’Observatoire" : "le Verger"}`,
    citerne > 0 && `${pluriel(citerne, "pièce", "pièces")} dans la Citerne`,
  ].filter(Boolean).join(". ");
}

// ---------- La carte comme on l’a laissée ----------

interface CarteLaissee {
  vue: VueGardee | null;
  choisie: IdCase | null;
}

export interface MemoireCarte {
  lire: () => CarteLaissee;
  garder: (x: Partial<CarteLaissee>) => void;
}

/**
 * Le zoom, la position et la case ouverte de la carte. À garder au sommet du téléphone : une demande, un autre onglet ou un
 * mini-jeu passent par-dessus, et on retrouve sa carte telle quelle. Oublié au lobby : une nouvelle partie repart de son pion.
 */
export function useMemoireCarte(phase: EtatPublic["phase"] | undefined): MemoireCarte {
  const laissee = useRef<CarteLaissee>({ vue: null, choisie: null });
  useEffect(() => {
    if (phase === "lobby") laissee.current = { vue: null, choisie: null };
  }, [phase]);
  return useMemo(() => ({
    lire: () => laissee.current,
    garder: (x) => {
      laissee.current = { ...laissee.current, ...x };
    },
  }), []);
}

/**
 * Le parcours à explorer : le plus court jusqu’au Blink est tracé, chaque case se touche et s’explique, celles que mon
 * prochain dé atteint sont cerclées. En dessous, les raccourcis du moment et ce qu’ils me font gagner.
 */
export function CarteParcours({ etat, montre, moi, memoire }: { etat: EtatPublic; montre: Cliche; moi: JoueurPublic; memoire: MemoireCarte }) {
  const [choisie, setChoisie] = useState<IdCase | null>(() => memoire.lire().choisie);
  const [raccourci, setRaccourci] = useState<string | null>(null);
  const joue = dejaJoue(etat, moi.id);
  const choisir = (id: IdCase | null) => {
    setChoisie(id);
    setRaccourci(null);
    memoire.garder({ choisie: id });
  };
  const plateau = plateauDe(etat);
  const maCase = montre.positions[moi.id] ?? null;
  const navettes = navettesDeMonDe(etat, moi.id).join();
  const de = monDe(etat, moi);
  const tournesol = tournesolDeMonDe(etat, moi.id, montre.decor.tournesol);
  const atteignables = useMemo(
    () => (plateau ? casesDeMonDe(plateau, maCase, navettes.split(",").filter(Boolean).map(Number), tournesol, de) : new Map<IdCase, number[]>()),
    [plateau, maCase, navettes, tournesol, de],
  );
  // Au clavier et au lecteur d’écran : les cases du prochain dé, puis le Blink et les lieux.
  const reperes = useMemo(() => {
    if (!plateau) return [];
    const type = new Map(plateau.cases.map((c) => [c.id, c.type]));
    const dire = (id: IdCase) => (id === montre.caseBlink ? "le Blink" : NOM_CASE[type.get(id) ?? "bleue"]);
    const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
    const proches = [...atteignables].map(([caseId, faces]) => ({ caseId, libelle: `${majuscule(dire(caseId))}, ${compteConnu(de) ? "à portée de ton dé" : `avec un\u00A0${faces.join(" ou un\u00A0")}`}` }));
    const lieux = plateau.cases.filter((c) => !atteignables.has(c.id) && (c.id === montre.caseBlink || c.type in NOM_LIEU)).map((c) => ({ caseId: c.id, libelle: majuscule(dire(c.id)) }));
    return [...proches, ...lieux];
  }, [plateau, atteignables, montre.caseBlink, de]);
  if (!plateau) return null;
  const fiche = choisie === null ? null : ficheDeCase(etat, plateau, montre, moi, choisie);
  const miennes = navettes.split(",").filter(Boolean).map(Number);
  // Le plateau tel que mon prochain dé le trouvera : mon tour passé, les navettes et le Tournesol sont ceux de la manche suivante.
  const mien: Cliche = { ...montre, decor: { ...montre.decor, tournesol } };
  const coupes = raccourcis(etat, plateau, montre, moi);
  const vu = coupes.find((r) => r.id === raccourci) ?? null;
  const versBlink = routeDuBlink(etat, plateau, montre, moi);
  // Une case ou un raccourci touché prend le tracé ; sinon, il mène au Blink.
  const jusquAuDepart = vu && cheminCourt(plateau, maCase, vu.de, miennes, tournesol);
  const itineraire = fiche
    ? fiche.trajet && { cases: fiche.trajet, blink: fiche.id === montre.caseBlink }
    : vu && vu.gain === 0
      ? jusquAuDepart && { cases: [...jusquAuDepart, vu.vers], blink: false }
      : versBlink && { cases: vu?.navette === null ? (routeDuBlink(etat, plateau, montre, moi, true) ?? versBlink) : versBlink, blink: true };
  return (
    <CartePlateau
      {...surLaCarte(etat, plateau, mien, moi.id)}
      navettes={miennes}
      gains={new Map(coupes.flatMap((r) => (r.navette === null ? [] : [[r.navette, r.gain] as const])))}
      itineraire={itineraire}
      aMontrer={vu && [...(jusquAuDepart ?? []), vu.de, vu.vers]}
      atteignables={atteignables}
      prixBlink={moi.prixBlink ?? etat.plateau.prixBlink}
      etiquette={decrire(etat, mien, moi.id, "Carte du plateau")}
      reprendre={() => memoire.lire().vue}
      surVue={(vue) => memoire.garder({ vue })}
      caseChoisie={choisie}
      surCase={(id) => {
        if (id !== null) vibrer(10);
        choisir(id);
      }}
      reperes={reperes}
    >
      {fiche ? (
        <FicheCase fiche={fiche} blinkIci={montre.caseBlink === fiche.id} fermer={() => choisir(null)} />
      ) : (
        <PiedDeCarte
          pasBlink={versBlink && versBlink.length - 1}
          coupes={coupes}
          joue={joue}
          de={de}
          vu={vu}
          toucher={(id) => {
            vibrer(10);
            setRaccourci(id === raccourci ? null : id);
          }}
        />
      )}
    </CartePlateau>
  );
}

/** « Navette vers le Verger : 16 cases de moins jusqu’au Blink. À portée avec un 4 ou plus. » `joue` : mon tour est passé, la télé en montre d’autres. */
const phraseComplete = (r: Raccourci, joue: boolean): string => `${joue ? `Au prochain tour, ${r.nom.charAt(0).toLowerCase()}${r.nom.slice(1)}` : r.nom}${r.gain > 0 ? `\u00A0: ${pluriel(r.gain, "case", "cases")} de moins jusqu’au Blink` : r.aPortee ? "\u00A0: pas plus court pour le Blink" : ""}. ${r.acces}`;

/** Sous la carte : à quoi servent le trait et les ronds, puis un bouton par raccourci. Le toucher le cadre d’un bout à l’autre. */
function PiedDeCarte({ pasBlink, coupes, joue, de, vu, toucher }: { pasBlink: number | null; coupes: readonly Raccourci[]; joue: boolean; de: MonDe; vu: Raccourci | null; toucher: (id: string) => void }) {
  return (
    <div className="carte-pied">
      {vu ? (
        <p className="carte-aide" role="status">{phraseComplete(vu, joue)}</p>
      ) : (
        <p className="carte-aide">
          {pasBlink !== null && <span><i className="carte-aide__trait" aria-hidden="true" />{pasBlink === 0 ? "Tu es sur le Blink" : `Blink à ${pluriel(pasBlink, "case", "cases")}`}</span>}
          {de.pas.size > 0 && <span><i className="carte-aide__rond" aria-hidden="true" />{compteConnu(de) ? "Arrivées possibles" : "Ton prochain dé"}</span>}
        </p>
      )}
      {/* Avant les navettes, la place est libre, et c’est là qu’on apprend la carte. */}
      {coupes.length === 0 && <p className="carte-aide">Touche une case pour savoir ce qu’elle fait.</p>}
      {coupes.length > 0 && (
        <div className="raccourcis" role="group" aria-label="Raccourcis">
          {coupes.map((r) => (
            <button key={r.id} type="button" className={`raccourci ${r.gain > 0 ? "raccourci--utile" : ""}`} aria-pressed={r.id === vu?.id} aria-label={phraseComplete(r, joue)} onClick={() => toucher(r.id)}>
              {r.navette !== null && <svg className="raccourci__vol" viewBox="0 0 32 32" aria-hidden="true"><path d="M4 24C10 12 16 9 24 9" /><path d="M18 3l8 6-8 7" /></svg>}
              <span className="raccourci__mots"><b>{r.navette === null ? "Tournesol" : r.nom.replace(/^.* vers (le |la |l’)?/, "")}</b>{phraseGain(r)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function FicheCase({ fiche: f, blinkIci, fermer }: { fiche: FicheDeCase; blinkIci: boolean; fermer: () => void }) {
  return (
    <section className="fiche-case" aria-label={f.titre} aria-live="polite">
      <span className="fiche-case__dessin"><IconeCase type={blinkIci ? "blink" : f.type} taille={52} /></span>
      <div className="fiche-case__texte">
        <h2>{f.titre}</h2>
        <p>{f.effet}</p>
        {f.notes.map((n) => <p key={n.texte} className="fiche-case__note">{n.texte}</p>)}
        <p className="fiche-case__chemin">{f.chemin}</p>
        {f.occupants.length > 0 && (
          <p className="fiche-case__joueurs">
            {f.occupants.map((j) => <span key={j.id}><Pion astre={j.astre} couleur={j.couleur} taille={30} vivant={false} />{j.pseudo}</span>)}
          </p>
        )}
      </div>
      <button type="button" className="fiche-case__fermer" aria-label="Fermer" onClick={fermer}><Icone nom="croix" taille={24} /></button>
    </section>
  );
}

/** La carte par-dessus une question en cours : on regarde, puis on revient répondre. Personne ne presse. */
export function VueCarte({ etat, montre, moi, memoire, fermer }: { etat: EtatPublic; montre: Cliche; moi: JoueurPublic; memoire: MemoireCarte; fermer: () => void }) {
  return (
    <div className="tel__corps vue-carte">
      <h1 className="sr-only">La carte</h1>
      <CarteParcours etat={etat} montre={montre} moi={moi} memoire={memoire} />
      <div className="vue-carte__bas"><Bouton large taille="moyen" onClick={fermer}>Retour à ton choix</Bouton></div>
    </div>
  );
}

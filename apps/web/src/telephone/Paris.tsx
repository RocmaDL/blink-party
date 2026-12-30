"use client";

// L’onglet « Paris » : les prochains dés des autres, dans l’ordre. On touche un choix, il saute dans une place en pointillé ;
// plusieurs choix font un combiné. Règles, cotes et plafonds : tickets.ts et packages/shared/src/paris.ts.

import { useContext, useEffect, useRef, useState, type CSSProperties } from "react";
import type { ChoixPari, EtatPrive, EtatPublic, JoueurPublic, ParisAvancePrive, PariPrive, TicketPari } from "@blink/shared";
import { TICKETS_MAX } from "@blink/shared";
import { Bouton, Choix, Icone, PionJoueur } from "../composants";
import { De, Piece, Pion } from "../da";
import { nombre, pluriel } from "../lib/format";
import { DUREE_RESULTAT_MS, momentDuPari, pariAffichable, parisAttendus, phraseMise, phraseSerie, texteResultat } from "./calculs-pari";
import { LienContexte, Prix, vibrer, type Envoi } from "./commun";
import { amener } from "./FicheObjet";
import {
  CHOIX_TICKET,
  cleDe,
  complet,
  cote,
  desProposes,
  direChoix,
  etiquetteChoix,
  jetonPossible,
  JETONS,
  LIBELLE_CHOIX,
  MOT_ETAT,
  nomDuDe,
  offreSur,
  phraseEtatTicket,
  phraseTicket,
  poser,
  selectionsDe,
  texteRegle,
  ticket,
  type Choisis,
  type DePropose,
  type Jeton,
} from "./tickets";

// ---------- Ce qui dure plus longtemps que l’onglet ----------

export interface ResultatMontre {
  cle: string;
  titre: string;
  delta: number | null;
  detail: string | null;
  serie: string | null;
  /** Bonnes réponses d’affilée, et combien il en faut. */
  points?: readonly [number, number];
  rate: boolean;
}

export interface SuiviParis {
  pari: PariPrive | null;
  avance: ParisAvancePrive | undefined;
  des: DePropose[];
  /** Le dé attend ma réponse, encore un instant. */
  attendu: boolean;
  choisis: Choisis;
  /** « 5 pièces sur 1 à 3 » : ce qui vient de partir. */
  confirme: string | null;
  toucher: (de: DePropose, choix: ChoixPari) => void;
  /** Le ticket part : il s’efface quand le serveur le confirme, il reste s’il le refuse. */
  partir: (texte: string) => void;
  jeton: Jeton;
  setJeton: (j: Jeton) => void;
  /** Le prochain résultat à montrer, un à la fois. */
  resultat: ResultatMontre | null;
  resultatVu: () => void;
}

/** La mise de départ. « Tout » se choisit à chaque fois : gardé d’un pari à l’autre, il viderait une bourse par mégarde. */
const JETON_DEPART: Jeton = 5;

/** Tout ce que le téléphone garde des paris d’un écran à l’autre. `jeton` : change à chaque refus ou coupure (voir `Lien`). */
export function useParis(etat: EtatPublic | null, prive: EtatPrive | null, lien: string): SuiviParis | null {
  const pari = etat && prive ? pariAffichable(etat, prive) : null;
  const avance = prive?.parisAvance ?? undefined;
  const [jeton, setJeton] = useState<Jeton>(JETON_DEPART);
  // La pièce et les six faces arrivent avant qu’on ouvre l’onglet : aucune case vide.
  useEffect(() => {
    for (const dessin of ["piece", "de-1", "de-2", "de-3", "de-4", "de-5", "de-6"]) new Image().src = `/da/${dessin}.svg`;
  }, []);
  const [pose, setPose] = useState<{ choisis: Choisis; envoye: { serveur: string; lien: string; texte: string } | null; confirme: { texte: string; moment: string } | null }>({ choisis: {}, envoye: null, confirme: null });

  // Ce que le serveur sait de mes paris : quand cela change après un envoi, le ticket est bien parti.
  const serveur = `${etat?.tour}:${pari?.mien ? `${pari.mien.choix}:${pari.mien.mise}` : ""}:${avance?.tickets.map((t) => t.id).join() ?? ""}`;
  const moment = momentDuPari(etat, pari);
  if (pose.envoye && serveur !== pose.envoye.serveur) {
    setPose({ choisis: {}, envoye: null, confirme: { texte: pose.envoye.texte, moment } });
    if (jeton === "tout") setJeton(JETON_DEPART);
  } else if (pose.envoye && lien !== pose.envoye.lien) setPose({ ...pose, envoye: null });

  // Les résultats, dans l’ordre où ils tombent. Ceux d’avant l’ouverture de la page ne se rejouent pas.
  const duMoment = etat && pari?.resultat ? { cle: `de:${etat.tour}:${pari.surJoueurId}`, ...texteResultat(pari.resultat, pari.serie), points: [pari.serie, pari.bareme.serieDes] as const, rate: !pari.resultat.gagne && !pari.resultat.rendu } : null;
  const regles = (avance?.derniers ?? []).map((r) => ({ cle: r.id, ...texteRegle(r), serie: null, rate: !r.gagne && !r.rendu }));
  const [vus, setVus] = useState<{ connus: readonly string[] | null; file: readonly ResultatMontre[] }>({ connus: null, file: [] });
  if (prive) {
    const tous: ResultatMontre[] = [...(duMoment ? [duMoment] : []), ...[...regles].reverse()];
    const nouveaux = tous.filter((r) => !vus.connus?.includes(r.cle));
    if (vus.connus === null) setVus({ connus: tous.map((r) => r.cle), file: duMoment ? [duMoment] : [] });
    else if (nouveaux.length > 0) setVus({ connus: [...vus.connus, ...nouveaux.map((r) => r.cle)].slice(-40), file: [...vus.file, ...nouveaux] });
  }

  if (!etat || !prive) return null;
  const des = desProposes(etat, pari, avance);
  const connus = new Set(des.map(cleDe));
  const choisis = Object.fromEntries(Object.entries(pose.choisis).filter(([k]) => connus.has(k)));
  return {
    pari,
    avance,
    des,
    attendu: !prive.confie && parisAttendus(etat, prive, pari),
    choisis,
    confirme: pose.confirme?.moment === moment ? pose.confirme.texte : null,
    toucher: (de, choix) => setPose({ choisis: poser(choisis, de, choix), envoye: null, confirme: null }),
    partir: (texte) => setPose({ choisis, envoye: { serveur, lien, texte }, confirme: null }),
    jeton,
    setJeton,
    resultat: vus.file[0] ?? null,
    resultatVu: () => setVus((v) => ({ ...v, file: v.file.slice(1) })),
  };
}

/** Change dès que le serveur a répondu à un pari, une passe ou une annulation. */
export const cleEnvoiParis = (s: SuiviParis | null): string =>
  s ? `${s.pari?.surJoueurId}:${s.pari?.ouvert}:${s.pari?.passe}:${s.pari?.mien?.choix}:${s.pari?.mien?.mise}:${s.avance?.tickets.map((t) => t.id).join()}` : "";

// ---------- L’onglet ----------

export function Paris({ suivi, envoi, etat, moi }: { suivi: SuiviParis; envoi: Envoi; etat: EtatPublic; moi: JoueurPublic }) {
  const { enLigne } = useContext(LienContexte);
  const [vue, setVue] = useState<"parier" | "tickets">("parier");
  const [ouvert, setOuvert] = useState<string | null>(null);
  const { pari, avance, des, choisis } = suivi;
  const tickets = avance?.tickets ?? [];
  const derniers = avance?.derniers ?? [];
  const aVoir = tickets.length + derniers.length > 0;
  const montre = aVoir ? vue : "parier";
  // Le premier dé est ouvert d’office ; en toucher un autre l’ouvre à sa place.
  const deplie = des.some((d) => cleDe(d) === ouvert) ? ouvert : des[0] ? cleDe(des[0]) : null;
  const joueur = (id: string) => etat.joueurs.find((j) => j.id === id);
  const selections = selectionsDe(choisis, des);
  const bourse = moi.pieces - (avance?.engage ?? 0);
  const t = ticket(selections, suivi.jeton, bourse, des, pari?.bareme ?? null, TICKETS_MAX - tickets.length);

  const partir = () => {
    if (!t.action) return;
    vibrer([15, 30, 40]);
    const s = selections[0]!;
    suivi.partir(t.combine ? `Combiné de ${selections.length}\u00A0dés, ${pluriel(t.mise, "pièce", "pièces")}` : phraseMise({ choix: s.choix, mise: t.mise, ...(t.offert ? { offert: true as const } : {}) }));
    envoi.envoyer("ticket", t.action);
  };

  return (
    <div className="pari" inert={!enLigne}>
      <div className="pari__liste">
        {aVoir && (
          <Choix
            etiquette="Paris"
            options={[{ valeur: "parier", libelle: "Parier" }, { valeur: "tickets", libelle: `Mes tickets${tickets.length > 0 ? ` (${tickets.length})` : ""}` }]}
            valeur={montre}
            surChoix={(v) => setVue(v as typeof vue)}
          />
        )}
        {montre === "tickets" ? (
          <MesTickets tickets={tickets} derniers={derniers} joueur={joueur} envoi={envoi} />
        ) : des.length === 0 ? (
          <div className="onglet-vide">
            <Pion astre={moi.astre} couleur={moi.couleur} taille={132} regard="haut" />
            <p>{etat.phase === "tour_joueur" && etat.joueurActifId === moi.id ? "On ne parie pas pendant son propre tour." : etat.tour >= etat.reglages.toursTotal ? "Plus aucun dé à parier." : "Les paris reviennent au prochain tour."}</p>
          </div>
        ) : (
          des.map((d, i) => {
            const cle = cleDe(d);
            return (
              <UnDe
                key={cle}
                de={d}
                premier={i === 0}
                joueur={joueur(d.joueurId)}
                suivante={d.tour > etat.tour && (des[i - 1]?.tour ?? etat.tour) === etat.tour}
                deplie={cle === deplie}
                surOuvrir={() => setOuvert(cle)}
                choix={choisis[cle] ?? null}
                plein={complet(choisis)}
                surChoix={(c) => {
                  vibrer(12);
                  suivi.toucher(d, c);
                }}
                pari={d.enCours ? pari : null}
                sur={d.enCours && pari?.ouvert ? offreSur(choisis, d, bourse, pari.bareme) : null}
              />
            );
          })
        )}
      </div>
      {montre === "parier" && des.length > 0 && (
        <TicketEnCours
          t={t}
          suivi={suivi}
          pieces={bourse}
          joueur={joueur}
          envoi={envoi}
          surPartir={partir}
          surPasser={() => envoi.envoyer("passer", { type: "passer_pari" })}
        />
      )}
    </div>
  );
}

/** La série : un rond par bonne réponse, plein ou vide, jamais la couleur seule. */
function Serie({ n, sur }: { n: number; sur: number }) {
  return <span className="serie" role="img" aria-label={`Série\u00A0: ${n}`}>{Array.from({ length: sur }, (_, i) => <i key={i} className={i < n ? "serie__plein" : undefined} />)}</span>;
}

function UnDe({ de, premier, joueur, suivante, deplie, surOuvrir, choix, plein, surChoix, pari, sur }: { de: DePropose; premier: boolean; joueur: JoueurPublic | undefined; suivante: boolean; deplie: boolean; surOuvrir: () => void; choix: ChoixPari | null; plein: boolean; surChoix: (c: ChoixPari) => void; pari: PariPrive | null; sur: ReturnType<typeof offreSur> | null }) {
  const pseudo = joueur?.pseudo ?? "un joueur";
  // Le dé qu’on ouvre montre ses choix, même au bas de la liste. Une fois posé, le ticket prend la place du bas : ce dé reste
  // entier au-dessus, ou au moins le choix touché sur un petit écran.
  const boite = useRef<HTMLElement>(null);
  useEffect(() => {
    const b = boite.current;
    if (!b || !deplie) return;
    if (choix !== null) amener(b.offsetHeight < b.parentElement!.clientHeight ? b : b.querySelector("[aria-pressed='true']"), "nearest");
    else if (!premier) b.scrollIntoView({ block: "nearest" });
  }, [deplie, premier, choix]);
  const bouton = (c: (typeof CHOIX_TICKET)[number]) => (
    <button
      key={c}
      type="button"
      className={`choix-de ${/^\d$/.test(c) ? "choix-de--face" : ""}`}
      aria-pressed={choix === c}
      aria-label={etiquetteChoix(c, pseudo, choix === c)}
      disabled={plein && choix === null}
      onClick={() => surChoix(c)}
    >
      {/^\d$/.test(c) ? <De valeur={Number(c) as 1} taille={40} /> : <b>{LIBELLE_CHOIX[c]}</b>}
      <span>{cote(c)}</span>
    </button>
  );
  return (
    <>
      {suivante && <h2 className="pari__manche">Au prochain tour</h2>}
      <section ref={boite} className={`de-a-parier ${deplie ? "de-a-parier--ouvert" : ""}`}>
        <div className="de-a-parier__haut">
          <button type="button" className="de-a-parier__tete" aria-expanded={deplie} onClick={surOuvrir}>
            {joueur && <Pion astre={joueur.astre} couleur={joueur.couleur} taille={deplie ? 48 : 44} vivant={deplie} regard="bas" />}
            <b className="de-a-parier__nom">
              {premier && <span className="sr-only">{de.enCours ? "Maintenant" : "Ensuite"}{"\u00A0"}: </span>}
              <span className={deplie ? undefined : "sr-only"}>{nomDuDe(pseudo).slice(0, -pseudo.length)}</span>{pseudo}
            </b>
            {!deplie && (choix ? <span className="de-a-parier__choix">{LIBELLE_CHOIX[choix]}</span> : <Icone nom="bas" taille={22} />)}
          </button>
          {deplie && pari && (
            <p className="de-a-parier__serie"><Serie n={pari.serie} sur={pari.bareme.serieDes} /><b aria-hidden="true">+{pari.bareme.serieBonus}<Piece taille={22} /></b><span className="sr-only">{phraseSerie(pari.serie, pari.bareme)}</span></p>
          )}
        </div>
        {deplie && (
          <div className="de-a-parier__corps">
            {pari?.mien && <p className="de-a-parier__mien"><Icone nom="coche" taille={24} />{phraseMise(pari.mien)}<span className="sr-only">. Tu peux encore changer.</span></p>}
            <div className="pari__choix">
              {CHOIX_TICKET.slice(0, 2).map(bouton)}
              {/* Presque sûr : sur le dé en cours seulement, et en plus petit. */}
              {sur && (
                <button type="button" className="choix-de choix-de--sur" aria-pressed={choix === "sur"} aria-label={`${nomDuDe(pseudo)}, ${direChoix("sur")}, ${sur.dit}${choix === "sur" ? ", posé" : ""}`} disabled={!sur.possible && choix !== "sur"} onClick={() => surChoix("sur")}>
                  <b>{LIBELLE_CHOIX.sur}</b>
                  <span>{sur.note}</span>
                </button>
              )}
            </div>
            <div className="pari__choix pari__choix--six">{CHOIX_TICKET.slice(2).map(bouton)}</div>
          </div>
        )}
      </section>
    </>
  );
}

/** Pièces empilées sur chaque jeton : on voit la mise monter avant de lire le nombre. */
const PILE: Record<Jeton, number> = { 1: 1, 5: 2, 10: 3, tout: 4 };

/** Ce que je pose, collé en bas : des places en pointillé qui se remplissent, la mise en pièces, et le gain qui grandit. */
function TicketEnCours({ t, suivi, pieces, joueur, envoi, surPartir, surPasser }: { t: ReturnType<typeof ticket>; suivi: SuiviParis; pieces: number; joueur: (id: string) => JoueurPublic | undefined; envoi: Envoi; surPartir: () => void; surPasser: () => void }) {
  const { des, jeton, setJeton, attendu, confirme, toucher } = suivi;
  const n = t.selections.length;
  if (n === 0) {
    return (
      <div className="ticket ticket--vide">
        {/* La mise s’envole vers la télé. */}
        {confirme && <span className="ticket__envol" aria-hidden="true">{[0, 1, 2].map((i) => <i key={i}><Piece taille={40} /></i>)}</span>}
        <p className={confirme ? "ticket__pose-dit" : "ticket__libre"} role="status">{confirme ? <><Icone nom="coche" taille={26} /><span><b>C’est posé{"\u00A0"}!</b> {confirme}</span></> : "Touche un choix"}</p>
        {attendu && <Bouton variante="secondaire" taille="moyen" etat={envoi.enCours === "passer" ? "attente" : "repos"} disabled={envoi.enCours !== null} onClick={surPasser}>Je passe</Bouton>}
      </div>
    );
  }
  const encore = !complet(suivi.choisis) && des.length > n && t.selections[0]!.choix !== "sur" && !t.refus;
  // Un jeton plus gros que ma bourse vaut toute ma bourse.
  const pris = jetonPossible(jeton, pieces, n) ? jeton : (JETONS.find((j) => j === t.mise) ?? "tout");
  return (
    <div className="ticket">
      <div className={`ticket__haut ${t.combine ? "ticket__haut--combine" : ""}`}>
        <ul className="ticket__poses" aria-label="Ton ticket">
          {t.selections.map((s) => {
            const j = joueur(s.joueurId);
            const de = des.find((d) => cleDe(d) === cleDe(s))!;
            return (
              <li key={cleDe(s)}>
                <button key={s.choix} type="button" className="ticket__pose" aria-label={`Retirer ${nomDuDe(j?.pseudo ?? "")}, ${direChoix(s.choix)}`} disabled={envoi.enCours !== null} onClick={() => toucher(de, s.choix)}>
                  {j && <Pion astre={j.astre} couleur={j.couleur} taille={40} vivant={false} regard="droite" />}
                  <b>{LIBELLE_CHOIX[s.choix]}</b>
                  <i className="ticket__retirer"><Icone nom="croix" taille={12} /></i>
                </button>
              </li>
            );
          })}
          {encore && <li className="ticket__libre" aria-hidden="true"><Icone nom="plus" taille={22} /></li>}
        </ul>
        {/* Un pari simple se comprend tout seul ; un refus ou un combiné, non. */}
        <p className={t.refus || t.combine || t.selections[0]!.choix === "sur" ? "ticket__regle" : "sr-only"}>{t.refus ?? phraseTicket(t)}</p>
        <p className="ticket__gain" aria-live="polite">
          <b key={t.gain} className="bp-chiffre" style={{ ["--n" as string]: Math.min(n, 4) } as CSSProperties}><span className="sr-only">Gain possible{"\u00A0"}: </span>+{nombre(t.gain)}</b><Piece taille={34} />
        </p>
      </div>
      <div className="ticket__bas">
        {t.offert ? (
          <p className="ticket__offert"><Piece taille={34} />Tu n’as plus de pièces{"\u00A0"}: cette mise est offerte.</p>
        ) : (
          <div className="jetons" role="group" aria-label="Ta mise">
            {JETONS.map((j) => (
              <button key={j} type="button" className="jeton" aria-pressed={j === pris} aria-label={j === "tout" ? `Miser tout, ${pluriel(pieces, "pièce", "pièces")}` : `Miser ${pluriel(j, "pièce", "pièces")}`} disabled={!jetonPossible(j, pieces, n)} onClick={() => { vibrer(10); setJeton(j); }}>
                <span className="jeton__pile" aria-hidden="true">{Array.from({ length: PILE[j] }, (_, i) => <Piece key={i} taille={32} />)}</span>
                {j === "tout" ? "Tout" : j}
              </button>
            ))}
          </div>
        )}
        <Bouton large etat={envoi.enCours === "ticket" ? "attente" : "repos"} disabled={t.action === null || envoi.enCours !== null} aria-label={t.offert ? "Parier, mise offerte" : `Parier ${pluriel(t.mise, "pièce", "pièces")}${t.combine ? `, combiné de ${n}\u00A0dés` : ""}`} onClick={surPartir}>
          {t.combine ? "Combiner" : "Parier"}{!t.offert && <Prix n={t.mise} />}
        </Bouton>
      </div>
    </div>
  );
}

const ICONE_ETAT = { attente: null, juste: "coche", faux: "croix", annule: "moins" } as const;

function MesTickets({ tickets, derniers, joueur, envoi }: { tickets: readonly TicketPari[]; derniers: ParisAvancePrive["derniers"]; joueur: (id: string) => JoueurPublic | undefined; envoi: Envoi }) {
  return (
    <>
      {tickets.length === 0 && <p className="pari__rien">Aucun ticket en cours.</p>}
      {tickets.map((t) => (
        <article key={t.id} className="mon-ticket">
          <p className="mon-ticket__tete"><span>{phraseEtatTicket(t)}</span><b>+{nombre(t.gain)}<Piece taille={28} /></b></p>
          <ul>
            {t.selections.map((s) => {
              const j = joueur(s.joueurId);
              const icone = ICONE_ETAT[s.etat];
              return (
                <li key={cleDe(s)} className={`mon-ticket__de mon-ticket__de--${s.etat}`}>
                  {j && <Pion astre={j.astre} couleur={j.couleur} taille={44} vivant={false} regard={s.etat === "faux" ? "decu" : s.etat === "juste" ? "clin" : undefined} />}
                  <span><span className="sr-only">{j?.pseudo}, </span><b>{direChoix(s.choix)}</b><em>{icone && <Icone nom={icone} />}{MOT_ETAT[s.etat]}</em></span>
                </li>
              );
            })}
          </ul>
          <p className="mon-ticket__bas">
            <span>Mise{"\u00A0"}: {t.mise}<Piece taille={22} /><span className="sr-only">{t.mise > 1 ? "pièces" : "pièce"}</span></span>
            {t.annulable && <Bouton variante="secondaire" taille="moyen" etat={envoi.enCours === t.id ? "attente" : "repos"} disabled={envoi.enCours !== null} aria-label={`Annuler ce ticket, tu reprends ${pluriel(t.mise, "pièce", "pièces")}`} onClick={() => envoi.envoyer(t.id, { type: "annuler_pari_avance", id: t.id })}>Annuler</Bouton>}
          </p>
        </article>
      ))}
      {derniers.length > 0 && (
        <>
          <h2 className="pari__manche">Derniers résultats</h2>
          <ul className="derniers">
            {derniers.map((r) => {
              const x = texteRegle(r);
              return <li key={r.id}><Icone nom={r.rendu ? "moins" : r.gagne ? "coche" : "croix"} taille={24} /><span>{x.titre}</span><b>{r.rendu ? "Mise rendue" : `${r.delta < 0 ? "−" : "+"}${nombre(Math.abs(r.delta))}`}</b></li>;
            })}
          </ul>
        </>
      )}
    </>
  );
}

// ---------- Le résultat, après la télé ----------

/** Une perte se dit vite. */
const DUREE_RATE_MS = 2200;

/** Par-dessus l’attente, quelques secondes, tout l’écran à ma couleur. Un gain se fête : mon pion saute, il pleut des pièces. Raté, il se tasse. */
export function ResultatPari({ resultat: r, moi, enPause, fini }: { resultat: ResultatMontre; moi: JoueurPublic; enPause: boolean; fini: () => void }) {
  const suite = useRef(fini);
  useEffect(() => {
    suite.current = fini;
  });
  const gagne = r.delta !== null && r.delta > 0;
  const duree = r.rate && r.delta !== null ? DUREE_RATE_MS : DUREE_RESULTAT_MS;
  useEffect(() => {
    if (enPause) return;
    const id = setTimeout(() => suite.current(), duree);
    return () => clearTimeout(id);
  }, [enPause, duree, r.cle]);
  return (
    <button type="button" className={`resultat-pari ${gagne ? "resultat-pari--gagne" : r.rate ? "resultat-pari--rate" : ""}`} onClick={fini}>
      <span className="resultat-pari__mots">
        <span className="resultat-pari__titre">{r.titre}</span>
        {r.delta !== null && <span className="resultat-pari__delta">{r.delta < 0 ? "−" : "+"}{nombre(Math.abs(r.delta))}<Piece taille={76} /></span>}
        {/* Rien n’a bougé : on dit pourquoi. Le reste se voit. */}
        {r.detail && <span className={r.delta === null ? "resultat-pari__detail" : "sr-only"}>{r.detail}</span>}
        {r.serie && <span className="sr-only">{r.serie}</span>}
        {gagne && r.points && <Serie n={r.points[0]} sur={r.points[1]} />}
      </span>
      <span className="resultat-pari__pion"><PionJoueur joueur={moi} regard={gagne ? "clin" : r.rate ? "decu" : "haut"} /></span>
      {gagne && <span className="resultat-pari__pluie" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ ["--i" as string]: i } as CSSProperties}><Piece taille={34} /></i>)}</span>}
    </button>
  );
}

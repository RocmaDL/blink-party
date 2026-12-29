"use client";

// L’onglet « Paris » : les prochains dés des autres, dans l’ordre. On touche un choix, il se pose sur le ticket ; plusieurs choix
// font un combiné. Règles, cotes et plafonds : tickets.ts et packages/shared/src/paris.ts.

import { useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { BaremePari, ChoixPari, EtatPrive, EtatPublic, JoueurPublic, ParisAvancePrive, PariPrive, TicketPari } from "@blink/shared";
import { TICKETS_MAX } from "@blink/shared";
import { Bouton, Choix, Icone } from "../composants";
import { De, Piece, Pion } from "../da";
import { nombre, pluriel } from "../lib/format";
import { DUREE_RESULTAT_MS, momentDuPari, pariAffichable, parisAttendus, phraseMise, phraseSerie, texteResultat } from "./calculs-pari";
import { LienContexte, Prix, vibrer, type Envoi } from "./commun";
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
  const [pose, setPose] = useState<{ choisis: Choisis; envoye: { serveur: string; lien: string; texte: string } | null; confirme: { texte: string; moment: string } | null }>({ choisis: {}, envoye: null, confirme: null });

  // Ce que le serveur sait de mes paris : quand cela change après un envoi, le ticket est bien parti.
  const serveur = `${etat?.tour}:${pari?.mien ? `${pari.mien.choix}:${pari.mien.mise}` : ""}:${avance?.tickets.map((t) => t.id).join() ?? ""}`;
  const moment = momentDuPari(etat, pari);
  if (pose.envoye && serveur !== pose.envoye.serveur) {
    setPose({ choisis: {}, envoye: null, confirme: { texte: pose.envoye.texte, moment } });
    if (jeton === "tout") setJeton(JETON_DEPART);
  } else if (pose.envoye && lien !== pose.envoye.lien) setPose({ ...pose, envoye: null });

  // Les résultats, dans l’ordre où ils tombent. Ceux d’avant l’ouverture de la page ne se rejouent pas.
  const duMoment = etat && pari?.resultat ? { cle: `de:${etat.tour}:${pari.surJoueurId}`, ...texteResultat(pari.resultat, pari.serie) } : null;
  const regles = (avance?.derniers ?? []).map((r) => ({ cle: r.id, ...texteRegle(r), serie: null }));
  const [vus, setVus] = useState<{ connus: readonly string[] | null; file: readonly ResultatMontre[] }>({ connus: null, file: [] });
  if (prive) {
    const tous: ResultatMontre[] = [...(duMoment ? [duMoment] : []), ...[...regles].reverse()];
    const nouveaux = tous.filter((r) => !vus.connus?.includes(r.cle));
    if (vus.connus === null) setVus({ connus: regles.map((r) => r.cle), file: duMoment ? [duMoment] : [] });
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
          <p className="pari__vide">{etat.phase === "tour_joueur" && etat.joueurActifId === moi.id ? "On ne parie pas pendant son propre tour. Les paris reviennent juste après." : etat.tour >= etat.reglages.toursTotal ? "Plus aucun dé à parier." : "Les paris reviennent au prochain tour."}</p>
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

/** Les points de la série : pleins ou vides, jamais la couleur seule. */
function Serie({ n, bareme, children }: { n: number; bareme: BaremePari; children: ReactNode }) {
  return (
    <p className="serie">
      <span className="serie__points" role="img" aria-label={`Série\u00A0: ${n}`}>
        {Array.from({ length: bareme.serieDes }, (_, i) => <i key={i} className={i < n ? "serie__plein" : undefined} />)}
      </span>
      {children}
    </p>
  );
}

function UnDe({ de, premier, joueur, suivante, deplie, surOuvrir, choix, plein, surChoix, pari, sur }: { de: DePropose; premier: boolean; joueur: JoueurPublic | undefined; suivante: boolean; deplie: boolean; surOuvrir: () => void; choix: ChoixPari | null; plein: boolean; surChoix: (c: ChoixPari) => void; pari: PariPrive | null; sur: ReturnType<typeof offreSur> | null }) {
  const pseudo = joueur?.pseudo ?? "un joueur";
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
      {/^\d$/.test(c) ? <De valeur={Number(c) as 1} taille={38} /> : <b>{LIBELLE_CHOIX[c]}</b>}
      <span>{cote(c)}</span>
    </button>
  );
  return (
    <>
      {suivante && <h2 className="pari__manche">Au prochain tour</h2>}
      <section className={`de-a-parier ${deplie ? "de-a-parier--ouvert" : ""}`}>
        <button type="button" className="de-a-parier__tete" aria-expanded={deplie} onClick={surOuvrir}>
          {joueur && <Pion astre={joueur.astre} couleur={joueur.couleur} taille={40} vivant={false} />}
          <span className="de-a-parier__nom">
            {premier && <small>{de.enCours ? "Maintenant" : "Le prochain dé"}</small>}
            <b>{premier ? pseudo : nomDuDe(pseudo)}</b>
          </span>
          {choix ? <span className="de-a-parier__choix">{LIBELLE_CHOIX[choix]}</span> : !deplie && <Icone nom="bas" taille={22} />}
        </button>
        {deplie && (
          <div className="de-a-parier__corps">
            {pari?.mien && <p className="de-a-parier__mien"><Icone nom="coche" />{phraseMise(pari.mien)}. Tu peux encore changer.</p>}
            <div className="pari__choix pari__choix--deux">{CHOIX_TICKET.slice(0, 2).map(bouton)}</div>
            <div className="pari__choix pari__choix--six">{CHOIX_TICKET.slice(2).map(bouton)}</div>
            {/* Presque sûr : sur le dé en cours seulement, et en plus petit. */}
            {sur && (
              <button type="button" className="choix-de choix-de--sur" aria-pressed={choix === "sur"} aria-label={`${nomDuDe(pseudo)}, ${direChoix("sur")}, ${sur.dit}${choix === "sur" ? ", posé" : ""}`} disabled={!sur.possible && choix !== "sur"} onClick={() => surChoix("sur")}>
                <b>{LIBELLE_CHOIX.sur}</b>
                <span>{sur.note}</span>
              </button>
            )}
            {pari && <Serie n={pari.serie} bareme={pari.bareme}>{phraseSerie(pari.serie, pari.bareme)}</Serie>}
          </div>
        )}
      </section>
    </>
  );
}

/** Le ticket, collé en bas : ce qu’on y a posé, la mise en jetons, et le gain qui grandit. */
function TicketEnCours({ t, suivi, pieces, joueur, envoi, surPartir, surPasser }: { t: ReturnType<typeof ticket>; suivi: SuiviParis; pieces: number; joueur: (id: string) => JoueurPublic | undefined; envoi: Envoi; surPartir: () => void; surPasser: () => void }) {
  const { des, jeton, setJeton, attendu, confirme, toucher } = suivi;
  const n = t.selections.length;
  if (n === 0) {
    return (
      <div className="ticket ticket--vide">
        <p role="status">{confirme ? <><Icone nom="coche" /><b>C’est posé{"\u00A0"}!</b> {confirme}</> : "Touche un choix\u00A0: il se pose sur ton ticket."}</p>
        {attendu && <Bouton variante="secondaire" taille="moyen" large etat={envoi.enCours === "passer" ? "attente" : "repos"} disabled={envoi.enCours !== null} onClick={surPasser}>Je passe</Bouton>}
      </div>
    );
  }
  return (
    <div className="ticket">
      <ul className="ticket__poses" aria-label="Ton ticket">
        {t.selections.map((s) => {
          const j = joueur(s.joueurId);
          const de = des.find((d) => cleDe(d) === cleDe(s))!;
          return (
            <li key={cleDe(s)}>
              <button type="button" className="ticket__pose" aria-label={`Retirer ${nomDuDe(j?.pseudo ?? "")}, ${direChoix(s.choix)}`} disabled={envoi.enCours !== null} onClick={() => toucher(de, s.choix)}>
                {j && <Pion astre={j.astre} couleur={j.couleur} taille={28} vivant={false} />}
                <b>{LIBELLE_CHOIX[s.choix]}</b>
                <Icone nom="croix" taille={16} />
              </button>
            </li>
          );
        })}
      </ul>
      <p className="ticket__gain" aria-live="polite">
        <span className="ticket__regle">{t.refus ?? phraseTicket(t)}</span>
        <b key={`${t.gain}`} style={{ ["--n" as string]: Math.min(n, 4) } as CSSProperties}><span className="sr-only">Gain possible{"\u00A0"}: </span>+{nombre(t.gain)}<Piece taille={30} /></b>
      </p>
      {t.offert ? (
        <p className="ticket__offert">Tu n’as plus de pièces{"\u00A0"}: cette mise est offerte.</p>
      ) : (
        <div className="jetons" role="group" aria-label="Ta mise">
          {JETONS.map((j) => (
            <button key={j} type="button" className="jeton" aria-pressed={jeton === j || (t.mise === j && jeton !== j)} aria-label={j === "tout" ? `Miser tout, ${pluriel(pieces, "pièce", "pièces")}` : `Miser ${pluriel(j, "pièce", "pièces")}`} disabled={!jetonPossible(j, pieces, n)} onClick={() => { vibrer(10); setJeton(j); }}>
              {j === "tout" ? "Tout" : j}
            </button>
          ))}
        </div>
      )}
      <Bouton large etat={envoi.enCours === "ticket" ? "attente" : "repos"} disabled={t.action === null || envoi.enCours !== null} aria-label={t.offert ? "Parier, mise offerte" : `Parier ${pluriel(t.mise, "pièce", "pièces")}${t.combine ? `, combiné de ${n}\u00A0dés` : ""}`} onClick={surPartir}>
        {t.combine ? "Combiner" : "Parier"}{!t.offert && <Prix n={t.mise} />}
      </Bouton>
    </div>
  );
}

const ICONE_ETAT = { attente: null, juste: "coche", faux: "croix", annule: "moins" } as const;

function MesTickets({ tickets, derniers, joueur, envoi }: { tickets: readonly TicketPari[]; derniers: ParisAvancePrive["derniers"]; joueur: (id: string) => JoueurPublic | undefined; envoi: Envoi }) {
  return (
    <>
      {tickets.length === 0 && <p className="pari__vide">Aucun ticket en cours.</p>}
      {tickets.map((t) => (
        <article key={t.id} className="mon-ticket">
          <p className="mon-ticket__tete"><span>{phraseEtatTicket(t)}</span><b>+{nombre(t.gain)}<Piece taille={24} /></b></p>
          <ul>
            {t.selections.map((s) => {
              const j = joueur(s.joueurId);
              const icone = ICONE_ETAT[s.etat];
              return (
                <li key={cleDe(s)} className={`mon-ticket__de mon-ticket__de--${s.etat}`}>
                  {j && <Pion astre={j.astre} couleur={j.couleur} taille={30} vivant={false} />}
                  <span>{j?.pseudo}, <b>{direChoix(s.choix)}</b></span>
                  <em>{icone && <Icone nom={icone} />}{MOT_ETAT[s.etat]}</em>
                </li>
              );
            })}
          </ul>
          <p className="mon-ticket__bas">
            <span>Mise{"\u00A0"}: {pluriel(t.mise, "pièce", "pièces")}</span>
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
              return <li key={r.id}><Icone nom={r.rendu ? "moins" : r.gagne ? "coche" : "croix"} /><span>{x.titre}</span><b>{r.rendu ? "Mise rendue" : `${r.delta < 0 ? "−" : "+"}${nombre(Math.abs(r.delta))}`}</b></li>;
            })}
          </ul>
        </>
      )}
    </>
  );
}

// ---------- Le résultat, après la télé ----------

/** Par-dessus l’onglet ouvert, quelques secondes. Un gain se fête, une perte se dit sans insister. */
export function ResultatPari({ resultat: r, enPause, fini }: { resultat: ResultatMontre; enPause: boolean; fini: () => void }) {
  const suite = useRef(fini);
  useEffect(() => {
    suite.current = fini;
  });
  useEffect(() => {
    if (enPause) return;
    const id = setTimeout(() => suite.current(), DUREE_RESULTAT_MS);
    return () => clearTimeout(id);
  }, [enPause, r.cle]);
  const gagne = r.delta !== null && r.delta > 0;
  return (
    <button type="button" className={`resultat-pari ${gagne ? "resultat-pari--gagne" : ""}`} onClick={fini}>
      {gagne && <span className="resultat-pari__pluie" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ ["--i" as string]: i } as CSSProperties}><Piece taille={30} /></i>)}</span>}
      <span className="resultat-pari__titre">{r.titre}</span>
      {r.delta !== null && <span className="resultat-pari__delta">{r.delta < 0 ? "−" : "+"}{nombre(Math.abs(r.delta))}<Piece taille={gagne ? 56 : 36} /></span>}
      {r.detail && <span className="resultat-pari__detail">{r.detail}</span>}
      {r.serie && <span className="resultat-pari__detail">{r.serie}</span>}
    </button>
  );
}

"use client";

// « La roulette à tartes » au téléphone : viser quand c’est mon tour, deviner le reste du temps. La table et le canon sont à
// la télé ; ici, une seule chose à faire par écran.

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ROULETTE_PARIS_POUR_REVENIR, type JoueurPublic, type JoueurRoulette, type ProjectileRoulette, type VueTelephoneRoulette } from "@blink/shared";
import { Bouton, EcranCentre, Icone, Minuteur, PionJoueur } from "../../composants";
import { nombre, pluriel, rangOrdinal, signe } from "../../lib/format";
import type { PropsMiniJeuTelephone } from "../types";
import { useApresLaTele } from "../apres-la-tele";
import { lireVue } from "../vue";
import { DessinCanon, DessinGadget, DessinProjectile, Eclaboussure, NOM_PROJECTILE, prechargerGadgets, ViesTarte } from "./dessins";
import { actionPrete, attente, GADGETS, pariMontre, phraseRetour, reaction, RIEN, selectionValide, toucherCible, toucherGadget, vibrationPour, type PariTouche, type Selection, type VueJeu } from "./logique";
import "./telephone-tartes.css";

/** Sans réponse du serveur au bout de ce temps, le choix peut repartir. */
const SANS_REPONSE_MS = 2500;

const points = (n: number) => `${nombre(n)}\u00a0${Math.abs(n) > 1 ? "points" : "point"}`;

interface PropsJeu {
  v: VueJeu;
  joueurDe: (id: string) => JoueurPublic | undefined;
  nomDe: (id: string) => string;
  maintenant: () => number;
  envoyer: (message: unknown) => void;
}

/** Au plus tard, la tarte touche 1,24 s après le verdict (`RegieRoulette.impact`). Toujours le même délai : il ne dit rien du résultat. */
const IMPACT_MS = 1_250;

export function Telephone({ vue, etat, joueur, maintenant, envoyer }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephoneRoulette>(vue, ["intro", "jeu", "manche", "resultats"]);
  const jeu = v?.etape === "jeu" ? v : null;

  useEffect(prechargerGadgets, []);

  // Absent de Safari : la couleur de l’écran, qui change quand c’est à moi, suffit alors.
  const precedente = useRef<VueJeu | null>(null);
  useEffect(() => {
    const motif = jeu && vibrationPour(jeu, precedente.current);
    // La tarte se sent quand elle touche à la télé, pas avant.
    if (motif) window.setTimeout(() => navigator.vibrate?.(motif), jeu.mode === "verdict" ? IMPACT_MS : 0);
    precedente.current = jeu;
  }, [jeu]);

  if (!v || v.etape === "intro") {
    return (
      <EcranCentre variante="intro" joueur={joueur} titre="La roulette à tartes" note="Quand ce n’est pas ton tour, tu paries.">
        <p>{v?.regle ?? "Vise la personne de ton choix, ou toi : tarte ou confettis, personne ne sait ce qui va sortir."}</p>
      </EcranCentre>
    );
  }
  if (v.etape === "resultats") {
    return (
      <EcranCentre surtitre="Ton rang" geant={v.rang} note={v.issue.gagnant ? undefined : v.issue.departage}>
        <p><b>{points(v.points)}</b></p>
        <p>{pluriel(v.tartesDonnees, "tarte donnée", "tartes données")}, {pluriel(v.tartesRecues, "reçue", "reçues")}, {pluriel(v.parisJustes, "pari juste", "paris justes")}</p>
      </EcranCentre>
    );
  }
  if (v.etape === "manche") {
    return (
      <EcranCentre surtitre={v.manche.titre} geant={rangOrdinal(v.place)} note={v.derniere ? "Place aux résultats." : "On nettoie la table, et on recommence."}>
        <p><b>{signe(v.gain)}</b>, tu en es à {points(v.points)}</p>
      </EcranCentre>
    );
  }

  const joueurDe = (id: string) => etat.joueurs.find((j) => j.id === id);
  const nomDe = (id: string) => joueurDe(id)?.pseudo ?? "quelqu’un";
  const props: PropsJeu = { v, joueurDe, nomDe, maintenant, envoyer };
  if (v.mode === "choix" && v.aMoi) return <TelephoneTour key={v.actifId} {...props} />;
  // Le serveur garde le pari ouvert pendant qu’un gadget sert : l’écran ne change pas sous le doigt.
  if (v.peutParier) return <TelephonePari key={`${v.manche.numero}-${v.actifId}`} {...props} />;
  if (v.mode === "verdict" && v.verdict) return <TelephoneVerdict key={v.coup} {...props} />;
  return <TelephoneRegarde {...props} />;
}

/** Un pion et la crème qu’il a reçue. */
function PionTarte({ joueur, taille, tartes }: { joueur: JoueurPublic; taille: number; tartes: number }) {
  return (
    <span className="rlt-pion" aria-hidden="true">
      <PionJoueur joueur={joueur} taille={taille} />
      <Eclaboussure tartes={tartes} />
    </span>
  );
}

// ---------- À moi : un gadget, puis viser ----------

function TelephoneTour({ v, joueurDe, nomDe, maintenant, envoyer }: PropsJeu) {
  const [choix, setChoix] = useState<Selection>(RIEN);
  /** Le coup auquel j’ai répondu : la vue suivante, ou deux secondes et demie sans réponse, rouvrent l’écran. */
  const [parti, setParti] = useState<number | null>(null);
  const attend = parti === v.coup;
  useEffect(() => {
    if (!attend) return;
    const id = window.setTimeout(() => setParti(null), SANS_REPONSE_MS);
    return () => window.clearTimeout(id);
  }, [attend]);

  const moi = v.moi.joueurId;
  const s = selectionValide(choix, v);
  const action = actionPrete(s, v, nomDe);
  const ficelle = s.gadget !== null && v.moi.gadgets[s.gadget] === "ficelle";
  const autres = v.cibles.filter((id) => id !== moi);
  const etatDe = (id: string) => v.joueurs.find((j) => j.joueurId === id);
  const confirmer = () => {
    if (!action.message || attend) return;
    envoyer(action.message);
    setParti(v.coup);
  };

  return (
    <div className="rlt-tour" inert={attend || undefined} aria-busy={attend || undefined}>
      <p className="sr-only" role="status">{`À toi de jouer. ${action.consigne}`}</p>
      <div className="rlt-bandeau rlt-bandeau--moi">
        <h1 className="rlt-bandeau__titre">À toi{"\u00a0"}!</h1>
        <ViesTarte vies={v.moi.vies} viesMax={v.moi.viesMax} className="rlt-vies--sur-couleur" />
      </div>
      <div className="rlt-temps"><Minuteur finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} /></div>

      {(v.moi.gadgets.length > 0 || v.vu) && (
        <div className="rlt-gadgets" role="group" aria-label="Tes gadgets">
          {v.vu && (
            <p className="rlt-gadget rlt-gadget--vu">
              <DessinProjectile quoi={v.vu} />
              <span className="rlt-gadget__texte"><b>{NOM_PROJECTILE[v.vu]}</b><span>vu à la loupe</span></span>
            </p>
          )}
          {v.moi.gadgets.map((g, i) => (
            // biblio-ok: une tuile de gadget porte un dessin, un nom et un effet ; ni Choix ni Bouton n’ont de dessin
            <button key={`${g}-${i}`} type="button" className="rlt-gadget" aria-pressed={s.gadget === i} aria-label={`${GADGETS[g].nom}. ${GADGETS[g].detail}`} onClick={() => setChoix(toucherGadget(s, i))}>
              <DessinGadget quoi={g} />
              <span className="rlt-gadget__texte"><b>{GADGETS[g].nom}</b><span>{GADGETS[g].effet}</span></span>
            </button>
          ))}
        </div>
      )}

      <p className={`rlt-consigne ${s.gadget !== null ? "rlt-consigne--gadget" : ""}`}>{action.consigne}</p>

      <div className={`rlt-cibles ${autres.length === 7 ? "rlt-cibles--huit" : ""}`} style={{ "--rangs": autres.length === 7 ? 4 : Math.ceil(autres.length / 2) + 1 } as CSSProperties} role="group" aria-label={ficelle ? "Qui ficelles-tu ?" : "Qui vises-tu ?"}>
        {autres.map((id) => {
          const j = joueurDe(id);
          const e = etatDe(id);
          return (
            // biblio-ok: une cible porte un pion, un pseudo et des vies sur 50 px de haut ; Ligne en demande 64, sur toute la largeur
            <button key={id} type="button" className="rlt-cible" aria-pressed={s.cible === id} onClick={() => setChoix(toucherCible(s, v, id))}>
              {j && <PionTarte joueur={j} taille={autres.length === 7 ? 26 : 36} tartes={e?.tartes ?? 0} />}
              <span className="rlt-cible__texte">
                <b>{nomDe(id)}</b>
                <span className="rlt-cible__etat">
                  {e && <ViesTarte vies={e.vies} viesMax={e.viesMax} />}
                  {e?.ficele && <><DessinGadget quoi="ficelle" taille={18} /><span className="sr-only">passera son prochain tour</span></>}
                </span>
              </span>
            </button>
          );
        })}
        {v.cibles.includes(moi) && (
          // biblio-ok: même tuile que les autres cibles, à ma couleur et avec ce que le risque rapporte
          <button type="button" className="rlt-cible rlt-cible--moi" aria-pressed={s.cible === moi} disabled={ficelle} aria-label={`Moi. Si ce sont des confettis\u00a0: ${points(v.gainSoi)} et je rejoue.`} onClick={() => setChoix(toucherCible(s, v, moi))}>
            <span className="rlt-cible__soi">Moi</span>
            <span className="rlt-cible__texte"><b>{signe(v.gainSoi)} si confettis</b><span className="rlt-cible__suite">et tu rejoues</span></span>
          </button>
        )}
      </div>

      <div className="rlt-bas">
        <Bouton large etat={attend ? "attente" : "repos"} disabled={!action.message} onClick={confirmer}>{action.bouton}</Bouton>
      </div>
    </div>
  );
}

// ---------- Au tour d’un autre : tarte ou confettis ? ----------

function TelephonePari({ v, joueurDe, nomDe, maintenant, envoyer }: PropsJeu) {
  const [touche, setTouche] = useState<PariTouche | null>(null);
  useEffect(() => {
    if (!touche) return;
    const id = window.setTimeout(() => setTouche(null), SANS_REPONSE_MS);
    return () => window.clearTimeout(id);
  }, [touche]);
  const pari = pariMontre(v.pari, touche);
  const parier = (valeur: ProjectileRoulette) => {
    if (valeur === pari) return;
    setTouche({ valeur, avant: v.pari });
    envoyer({ coup: v.coup, pari: valeur });
    navigator.vibrate?.(20);
  };
  const actif = joueurDe(v.actifId);
  const { titre } = attente(v, nomDe);
  return (
    <div className="rlt-pari">
      <p className="sr-only" role="status">{`${titre}. Devine ce qui va sortir.`}</p>
      <div className="rlt-bandeau">
        {v.mode === "gadget" && v.gadget ? <DessinGadget quoi={v.gadget.type} taille={44} /> : actif && <PionTarte joueur={actif} taille={44} tartes={v.joueurs.find((j) => j.joueurId === v.actifId)?.tartes ?? 0} />}
        <p className="rlt-bandeau__qui">{titre}</p>
      </div>
      <div className="rlt-temps"><Minuteur finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} /></div>
      <h1 className="rlt-pari__question">Que va-t-il sortir{"\u00a0"}?</h1>
      <div className="rlt-paris" role="group" aria-label="Ton pari">
        {(["tarte", "confettis"] as const).map((quoi) => (
          // biblio-ok: deux boutons géants avec leur dessin ; Choix ne montre que du texte
          <button key={quoi} type="button" className={`rlt-carte rlt-carte--${quoi}`} aria-pressed={pari === quoi} onClick={() => parier(quoi)}>
            <DessinProjectile quoi={quoi} className="rlt-carte__dessin" />
            <span className="rlt-carte__nom">{NOM_PROJECTILE[quoi]}</span>
            {pari === quoi && <span className="rlt-carte__coche"><Icone nom="coche" taille={24} etiquette="Ton pari" /></span>}
          </button>
        ))}
      </div>
      <p className="rlt-pari__note">{pari ? "Tu peux changer d’avis jusqu’au tir." : "Un pari juste rapporte des points."}</p>
      <TelephoneBilan moi={v.moi} vu={v.vu} />
    </div>
  );
}

/** En bas de l’écran, quand on attend : mes vies et mes points, ou ce qu’il me manque pour revenir. */
function TelephoneBilan({ moi, vu }: { moi: JoueurRoulette; vu?: ProjectileRoulette | null }) {
  const elimine = moi.vies <= 0;
  return (
    <div className="rlt-bilan">
      {elimine ? (
        <>
          {moi.serie !== null && (
            <span className="rlt-serie" role="img" aria-label={`${moi.serie} sur ${ROULETTE_PARIS_POUR_REVENIR}`}>
              {Array.from({ length: ROULETTE_PARIS_POUR_REVENIR }, (_, i) => <i key={i} className={i < (moi.serie ?? 0) ? "rlt-serie__fait" : "rlt-serie__manque"}>{i < (moi.serie ?? 0) && <Icone nom="coche" taille={18} />}</i>)}
            </span>
          )}
          <p>{phraseRetour(moi.serie, ROULETTE_PARIS_POUR_REVENIR)}</p>
        </>
      ) : (
        <>
          <ViesTarte vies={moi.vies} viesMax={moi.viesMax} />
          <p>{moi.ficele ? "Ficelle\u00a0: tu passeras ton prochain tour." : vu ? `Ta loupe a montré\u00a0: ${NOM_PROJECTILE[vu].toLowerCase()}.` : points(moi.points)}</p>
        </>
      )}
    </div>
  );
}

// ---------- Rien à faire : on charge, un gadget sert, le canon tourne ----------

function TelephoneRegarde({ v, joueurDe, nomDe }: PropsJeu) {
  const { titre, texte } = attente(v, nomDe);
  const moi = joueurDe(v.moi.joueurId);
  const vise = v.mode === "tir" && v.cibleId === v.moi.joueurId;
  const montre = v.mode === "gadget" ? (v.actifId === v.moi.joueurId && v.gadget?.type === "loupe" ? v.vu : (v.gadget?.montre ?? null)) : null;
  const cible = v.mode === "tir" && v.cibleId ? joueurDe(v.cibleId) : undefined;
  return (
    <div className={`rlt-regarde ${vise ? "rlt-regarde--vise" : ""}`}>
      <div className="rlt-scene" key={`${v.mode}-${v.actifId}-${v.gadget?.type ?? ""}`}>
        <span className={`rlt-scene__image ${montre ? "rlt-scene__image--grande" : ""}`}>
          {montre ? <DessinProjectile quoi={montre} /> : v.mode === "gadget" && v.gadget ? <DessinGadget quoi={v.gadget.type} /> : cible ? <PionTarte joueur={cible} taille={132} tartes={v.joueurs.find((j) => j.joueurId === cible.id)?.tartes ?? 0} /> : <DessinCanon />}
        </span>
        <div role="status">
          {v.mode === "charge" && <p className="rlt-scene__manche">{v.manche.titre}</p>}
          <h1 className="rlt-scene__titre">{titre}</h1>
          <p className="rlt-scene__texte">{texte}</p>
        </div>
      </div>
      {v.pari && v.mode === "tir" && <p className="rlt-rappel"><DessinProjectile quoi={v.pari} taille={36} />Ton pari{"\u00a0"}: {NOM_PROJECTILE[v.pari].toLowerCase()}</p>}
      {/* Pendant la charge, les tartes se comptent à la télé : rien à lire ici. */}
      {moi && v.mode !== "charge" && <TelephoneBilan moi={v.moi} />}
    </div>
  );
}

// ---------- Verdict ----------

/** Des confettis dans l’air : places, couleurs et vitesses irrégulières, écrites une fois. */
const PAPIERS = [[6, "tomate", 1.5, 0], [17, "ciel", 1.9, 0.12], [27, "pomme", 1.6, 0.3], [38, "lilas", 2.1, 0.05], [49, "rose", 1.7, 0.22], [58, "lagon", 2, 0.4], [69, "tomate", 1.8, 0.16], [78, "pomme", 2.2, 0.02], [87, "ciel", 1.6, 0.35], [94, "rose", 1.9, 0.1]] as const;

function TelephoneVerdict(props: PropsJeu) {
  const touche = useApresLaTele(IMPACT_MS);
  if (touche) return <TelephoneReaction {...props} />;
  // Le coup part à la télé. Ni vies ni tartes ici : elles diraient déjà le résultat.
  return (
    <div className="rlt-regarde">
      <div className="rlt-scene">
        <span className="rlt-scene__image"><DessinCanon /></span>
        <div role="status"><h1 className="rlt-scene__titre">Le coup part…</h1><p className="rlt-scene__texte">Regarde la télé.</p></div>
      </div>
    </div>
  );
}

function TelephoneReaction({ v, joueurDe, nomDe }: PropsJeu) {
  const r = reaction(v, nomDe);
  const moi = joueurDe(v.moi.joueurId);
  if (!r) return null;
  const surMoi = v.verdict?.cibleId === v.moi.joueurId;
  return (
    <div className={`rlt-verdict rlt-verdict--${r.image}`}>
      {r.image === "confettis" && (
        <span className="rlt-pluie" aria-hidden="true">
          {PAPIERS.map(([x, couleur, duree, delai]) => <i key={x} style={{ left: `${x}%`, background: `var(--j-${couleur})`, animationDuration: `${duree}s`, animationDelay: `${delai}s` } as CSSProperties} />)}
        </span>
      )}
      <div className="rlt-scene">
        <span className="rlt-scene__image rlt-scene__image--grande">
          {moi && (surMoi || r.image === "retour") ? <PionTarte joueur={moi} taille={150} tartes={r.image === "creme" ? 3 : v.moi.tartes} /> : <DessinProjectile quoi={v.verdict?.projectile ?? "confettis"} />}
        </span>
        <div role="status">
          <h1 className={`rlt-scene__titre rlt-scene__titre--grand ${r.ton === "perte" ? "rlt-scene__titre--perte" : ""}`}>{r.titre}</h1>
          <p className="rlt-scene__texte">{r.texte}</p>
          {(v.gain !== 0 || r.pari) && <p className="rlt-gain">{v.gain !== 0 && <b>{signe(v.gain)}{"\u00a0"}{Math.abs(v.gain) > 1 ? "points" : "point"}</b>}{r.pari && <span>{r.pari}</span>}</p>}
        </div>
      </div>
      <TelephoneBilan moi={v.moi} />
    </div>
  );
}

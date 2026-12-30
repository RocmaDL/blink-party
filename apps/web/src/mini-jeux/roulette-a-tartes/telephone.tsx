"use client";

// « La roulette à tartes » au téléphone : viser quand c’est mon tour, deviner le reste du temps. La table et le canon sont à la
// télé ; ici, un seul geste par écran, et mon pion qui vit la scène : il se cache, il se pose sur mon pari, il prend la tarte.

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ROULETTE_PARIS_POUR_REVENIR, type JoueurPublic, type JoueurRoulette, type ProjectileRoulette, type VueTelephoneRoulette } from "@blink/shared";
import { BandeauTour, Bouton, EcranCentre, Icone, Minuteur } from "../../composants";
import type { Regard } from "../../da";
import { insecables, nombre, pluriel, rangOrdinal, signe } from "../../lib/format";
import type { PropsMiniJeuTelephone } from "../types";
import { useApresLaTele } from "../apres-la-tele";
import { lireVue } from "../vue";
import { DessinCanon, DessinGadget, DessinGueule, DessinProjectile, Nappe, NOM_PROJECTILE, PionTarte, prechargerGadgets, Rature, SerieParis, ViesTarte } from "./dessins";
import { actionPrete, attente, casesDeLaTable, consignePari, notePari, GADGETS, pariMontre, phraseRetour, reaction, regardVers, RIEN, selectionValide, toucherCible, toucherGadget, vibrationPour, viseeVers, type PariTouche, type Reaction, type Selection, type VueJeu } from "./logique";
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
      <EcranCentre
        variante="intro"
        visuel={
          <div className="rlt-scene" aria-hidden="true">
            <span className="rlt-gauche rlt-balance"><DessinProjectile quoi="tarte" /></span>
            <span className="rlt-droite rlt-petit"><PionTarte joueur={joueur} regard="surpris" /></span>
          </div>
        }
        titre="La roulette à tartes"
        note="Regarde la télé"
      >
        <span className="sr-only">{insecables(v?.regle ?? "Vise la personne de ton choix, ou toi : tarte ou confettis, personne ne sait ce qui va sortir.")} Quand ce n’est pas ton tour, tu paries.</span>
      </EcranCentre>
    );
  }
  if (v.etape === "resultats") {
    return (
      <EcranCentre
        visuel={<div className="rlt-scene" aria-hidden="true"><span className={v.rang === 1 ? "rlt-centre rlt-saute" : "rlt-centre"}><PionTarte joueur={joueur} tartes={v.tartesRecues} regard={v.rang === 1 ? "clin" : v.rang < etat.joueurs.length ? "haut" : "decu"} /></span></div>}
        surtitre={<span className="sr-only">Ton rang</span>}
        geant={rangOrdinal(v.rang)}
        note={v.issue.gagnant ? undefined : v.issue.departage}
      >
        <p className="rlt-gain">{points(v.points)}</p>
        <p className="sr-only">{pluriel(v.tartesDonnees, "tarte donnée", "tartes données")}, {pluriel(v.tartesRecues, "reçue", "reçues")}, {pluriel(v.parisJustes, "pari juste", "paris justes")}</p>
      </EcranCentre>
    );
  }
  if (v.etape === "manche") {
    return (
      <EcranCentre surtitre={v.manche.titre} regard={v.place === 1 ? "clin" : "haut"} geant={rangOrdinal(v.place)} note={v.derniere ? <span className="sr-only">Place aux résultats.</span> : "Tout le monde revient, et tout compte double."}>
        <p className="rlt-gain">{signe(v.gain)}</p>
        <p>Tu en es à {points(v.points)}</p>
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

/** Quelqu’un de la table, tel qu’il est en ce moment : sa crème, sa ficelle. */
function TelephonePion({ v, joueurDe, id, tartes, regard, coche }: Pick<PropsJeu, "v" | "joueurDe"> & { id: string; tartes?: number; regard?: Regard; coche?: boolean }) {
  const j = joueurDe(id);
  const etat = v.joueurs.find((x) => x.joueurId === id);
  return j && <PionTarte joueur={j} tartes={tartes ?? etat?.tartes} ficele={etat?.ficele} regard={regard} coche={coche} />;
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
  const gadget = s.gadget === null ? null : (v.moi.gadgets[s.gadget] ?? null);
  const autres = v.cibles.filter((id) => id !== moi);
  const cases = casesDeLaTable(autres.length);
  const { rang: rangs, largeur } = cases.at(-1)!;
  const vise = s.cible === null ? undefined : cases[s.cible === moi ? autres.length : autres.indexOf(s.cible)];
  // Tout le monde regarde la case touchée. Une rangée est haute comme deux sixièmes de l’écran.
  const versLaCible = (i: number) => vise && cases[i] && regardVers(vise.milieu - cases[i].milieu, 2 * (vise.rang - cases[i].rang));
  const confirmer = () => {
    if (!action.message || attend) return;
    envoyer(action.message);
    setParti(v.coup);
  };
  const styleDe = (i: number) => ({ "--largeur": cases[i]?.largeur, "--delai": `${-((i * 530) % 1700)}ms` }) as CSSProperties;

  return (
    <div className="rlt-tour" inert={attend || undefined} aria-busy={attend || undefined}>
      <BandeauTour moi consigne={<span className={gadget ? "rlt-detail" : v.doubleCreme ? "rlt-question" : "rlt-question rlt-question--simple"}>{action.consigne}</span>} />

      {((v.gadgetsPermis && v.moi.gadgets.length > 0) || v.vu) && (
        <div className="rlt-gadgets" role="group" aria-label="Tes gadgets">
          {v.vu && <p className="rlt-gadget rlt-gadget--vu"><DessinProjectile quoi={v.vu} /><span><b>{NOM_PROJECTILE[v.vu]}</b>vu à la loupe</span></p>}
          {v.gadgetsPermis && v.moi.gadgets.map((g, i) => (
            // biblio-ok: une tuile de gadget porte un dessin, un nom et un effet ; ni Choix ni Bouton n’ont de dessin
            <button key={`${g}-${i}`} type="button" className="rlt-gadget" aria-pressed={s.gadget === i} aria-label={`${GADGETS[g].nom}. ${GADGETS[g].detail}`} onClick={() => setChoix(toucherGadget(s, i))}>
              <DessinGadget quoi={g} />
              <span><b>{GADGETS[g].nom}</b>{GADGETS[g].effet}</span>
            </button>
          ))}
        </div>
      )}

      <div className="rlt-feuille">
        <div className="rlt-temps"><Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} /></div>
        {/* Seul sur ma rangée, je prends moins de hauteur que les autres : on les vise plus souvent. */}
        <div className="rlt-cibles" style={{ "--rangs": rangs, "--part-moi": largeur < 6 ? "1fr" : "0.62fr" } as CSSProperties} role="group" aria-label={gadget === "ficelle" ? "Qui ficelles-tu ?" : "Qui vises-tu ?"}>
          {autres.map((id, i) => {
            const e = v.joueurs.find((j) => j.joueurId === id);
            const touche = s.cible === id;
            return (
              // biblio-ok: une cible est un pion caché derrière son nom et ses vies ; Ligne et Choix n’ont pas de pion debout
              <button key={id} type="button" className="rlt-cible" style={styleDe(i)} aria-pressed={touche} onClick={() => setChoix(toucherCible(s, v, id))}>
                <span className="rlt-cible__pion" aria-hidden="true"><TelephonePion v={v} joueurDe={joueurDe} id={id} regard={touche ? "surpris" : (versLaCible(i) ?? "bas")} /></span>
                <span className="rlt-cible__carte">
                  <span className="rlt-cible__nom">{nomDe(id)}</span>
                  {e && <ViesTarte vies={e.vies} viesMax={e.viesMax} />}
                  {e?.ficele && <span className="sr-only">passera son prochain tour</span>}
                  {touche && <TelephoneCoche />}
                </span>
              </button>
            );
          })}
          {v.cibles.includes(moi) && (
            // biblio-ok: même tuile que les autres cibles, avec ce que le risque rapporte
            <button type="button" className={largeur > 3 ? "rlt-cible rlt-cible--moi rlt-cible--large" : "rlt-cible rlt-cible--moi"} style={styleDe(autres.length)} aria-pressed={s.cible === moi} disabled={gadget === "ficelle"} aria-label={`Moi. Si ce sont des confettis\u00a0: ${points(v.gainSoi)} et je rejoue.`} onClick={() => setChoix(toucherCible(s, v, moi))}>
              <span className="rlt-cible__pion" aria-hidden="true"><TelephonePion v={v} joueurDe={joueurDe} id={moi} regard={s.cible === moi ? "surpris" : (versLaCible(autres.length) ?? "droite")} /></span>
              <span className="rlt-cible__carte">
                <span className="rlt-cible__moi">Moi<ViesTarte vies={v.moi.vies} viesMax={v.moi.viesMax} /></span>
                <span>{signe(v.gainSoi)} si confettis</span>
                {s.cible === moi && <TelephoneCoche />}
                <span>et tu rejoues</span>
              </span>
            </button>
          )}
        </div>
        <div className="rlt-bas">
          <span className={gadget ? "rlt-bas__arme rlt-bas__arme--gadget" : "rlt-bas__arme"} key={gadget} aria-hidden="true">{gadget ? <DessinGadget quoi={gadget} /> : <DessinCanon visee={vise ? viseeVers(vise.milieu - 0.8, 2 * (vise.rang - rangs) - 1.6) : -52} />}</span>
          <Bouton large etat={attend ? "attente" : "repos"} disabled={!action.message} onClick={confirmer}>{action.bouton}</Bouton>
        </div>
      </div>
    </div>
  );
}

const TelephoneCoche = () => <span className="rlt-coche"><Icone nom="coche" /></span>;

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
  const presse = v.cibleChoisie && pari === null;
  const question = "Que va-t-il sortir\u00a0?";
  // Hors jeu, je me nettoie : une couche de crème de moins par pari juste.
  const tartes = v.moi.vies > 0 ? v.moi.tartes : ROULETTE_PARIS_POUR_REVENIR - (v.moi.serie ?? 0);
  const monPion = (regard: Regard, coche?: boolean) => <TelephonePion v={v} joueurDe={joueurDe} id={v.moi.joueurId} tartes={tartes} regard={regard} coche={coche} />;
  return (
    <div className="rlt-pari">
      <div className="rlt-haut rlt-haut--pion">
        <BandeauTour joueur={joueurDe(v.actifId)} moi={false} />
        <p className="sr-only">{consignePari({ ...v, pari })}</p>
        {pari === null && <span className="rlt-haut__moi" aria-hidden="true">{monPion("bas")}</span>}
      </div>
      <div className="rlt-feuille">
        {/* Pendant un gadget, `finA` est la fin du gadget, pas celle des paris : rien à presser. */}
        <div className="rlt-temps">{v.mode === "choix" && <Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}</div>
        <h1 className={presse ? "rlt-pari__question rlt-pari__question--presse" : "rlt-pari__question"} key={String(presse)}>{presse ? <>Vite, ton{"\u00a0"}pari{"\u00a0"}!<span className="sr-only"> {question}</span></> : question}</h1>
        <div className="rlt-paris" role="group" aria-label="Ton pari">
          {(["tarte", "confettis"] as const).map((quoi) => (
            // biblio-ok: deux touches géantes dont le dessin déborde, où mon pion vient se poser ; Choix n’a pas de place pour lui
            <button key={quoi} type="button" className="rlt-carte" aria-pressed={pari === quoi} onClick={() => parier(quoi)}>
              <span className="rlt-carte__dessin"><DessinProjectile quoi={quoi} /></span>
              <span className="rlt-carte__nom">{NOM_PROJECTILE[quoi]}</span>
              {pari === quoi && <span className="rlt-carte__moi" aria-hidden="true">{monPion("haut-gauche", true)}</span>}
            </button>
          ))}
        </div>
        <p className="rlt-note">{v.mode === "gadget" && v.gadget ? <><DessinGadget quoi={v.gadget.type} />{notePari({ ...v, pari }, nomDe)}</> : <span className="sr-only">{notePari({ ...v, pari }, nomDe)}</span>}</p>
        <TelephoneBilan moi={v.moi} vu={v.vu} />
      </div>
    </div>
  );
}

/** En bas de l’écran, quand on attend : mes vies et mes points, ou ce qu’il me manque pour revenir. */
function TelephoneBilan({ moi, vu }: { moi: JoueurRoulette; vu?: ProjectileRoulette | null }) {
  if (moi.vies <= 0) {
    return (
      <div className="rlt-bilan">
        {moi.serie !== null && <SerieParis serie={moi.serie} />}
        <p>{phraseRetour(moi.serie, ROULETTE_PARIS_POUR_REVENIR)}</p>
      </div>
    );
  }
  return (
    <div className="rlt-bilan">
      <ViesTarte vies={moi.vies} viesMax={moi.viesMax} />
      <p>{moi.ficele ? "Ficelle\u00a0: tu passeras ton prochain tour." : vu ? `Ta loupe a montré\u00a0: ${NOM_PROJECTILE[vu].toLowerCase()}.` : <b>{points(moi.points)}</b>}</p>
    </div>
  );
}

// ---------- Rien à faire : on charge, un gadget sert, le canon tourne ----------

function TelephoneRegarde({ v, joueurDe, nomDe }: PropsJeu) {
  const { titre, texte, regle } = attente(v, nomDe);
  return (
    <div className="rlt-ecran" role="status">
      <BandeauTour variante="attente" moi={false} />
      <EcranCentre
        visuel={<div className="rlt-scene" key={`${v.mode}-${v.actifId}-${v.gadget?.type ?? ""}`} aria-hidden="true">{v.mode === "gadget" && v.gadget ? <TelephoneSceneGadget v={v} joueurDe={joueurDe} /> : v.mode === "tir" ? <TelephoneSceneTir v={v} joueurDe={joueurDe} /> : <TelephoneSceneCanon v={v} joueurDe={joueurDe} />}</div>}
        titre={titre}
      >
        {regle && <p>{regle}</p>}
        {texte && <p className="sr-only">{texte}</p>}
        {v.mode === "tir" && <TelephoneRappel v={v} />}
      </EcranCentre>
    </div>
  );
}

const TelephoneRappel = ({ v }: { v: VueJeu }) => v.pari && <p className="rlt-rappel"><DessinProjectile quoi={v.pari} />Ton pari{"\u00a0"}: {NOM_PROJECTILE[v.pari].toLowerCase()}</p>;

type PropsScene = Pick<PropsJeu, "v" | "joueurDe">;

/** On charge : le canon gobe, je compte. J’ai visé : je me cache derrière lui. */
function TelephoneSceneCanon({ v, joueurDe }: PropsScene) {
  const charge = v.mode === "charge";
  const aMoi = !charge && v.actifId === v.moi.joueurId;
  const canon = aMoi ? "rlt-droite rlt-moyen rlt-devant rlt-recule" : charge ? "rlt-droite rlt-gobe" : "rlt-gauche";
  const pion = aMoi ? "rlt-gauche rlt-grand" : charge ? "rlt-gauche rlt-moyen" : "rlt-droite rlt-petit";
  return (
    <>
      {charge && <><span className="rlt-tombe"><DessinProjectile quoi="tarte" /></span><span className="rlt-tombe"><DessinProjectile quoi="confettis" /></span></>}
      <span className={canon}><DessinCanon visee={charge ? -90 : -24} /></span>
      <span className={pion}><TelephonePion v={v} joueurDe={joueurDe} id={v.moi.joueurId} regard={charge ? "haut-droite" : aMoi ? "droite" : "haut"} /></span>
    </>
  );
}

/** Qui sort le gadget, son objet à la main ; pour la ficelle, qui la reçoit. */
function TelephoneSceneGadget({ v, joueurDe }: PropsScene) {
  const g = v.gadget!;
  const montre = g.type === "loupe" && v.actifId === v.moi.joueurId ? v.vu : g.montre;
  return (
    <>
      <span className="rlt-gauche rlt-grand rlt-surgit"><TelephonePion v={v} joueurDe={joueurDe} id={g.victimeId ?? v.actifId} regard={g.type === "ficelle" ? "surpris" : "droite"} /></span>
      {/* Ces deux-là sont tout en hauteur : à la même boîte, ils paraissent deux fois plus petits. */}
      <span className={g.type === "gouteur" || g.type === "double_creme" ? "rlt-droite rlt-devant rlt-balance" : "rlt-droite rlt-moyen rlt-devant rlt-balance"}><DessinGadget quoi={g.type} /></span>
      {montre && <span className={g.type === "loupe" ? "rlt-vu" : "rlt-avale"}><DessinProjectile quoi={montre} /></span>}
    </>
  );
}

/** Le canon et sa cible. C’est moi : sa gueule, droit sur mon pion. `part` : le coup est parti, la cible ne tremble plus, et rien ne dit encore ce qui sort. */
function TelephoneSceneTir({ v, joueurDe, part = false }: PropsScene & { part?: boolean }) {
  const moi = v.moi.joueurId;
  const cible = v.cibleId ?? v.actifId;
  // La vue du verdict porte déjà la crème de ce coup-ci : la montrer dirait le résultat.
  const recues = (v.joueurs.find((j) => j.joueurId === cible)?.tartes ?? 0) - (v.verdict?.projectile === "tarte" ? 1 : 0);
  if (cible === moi) {
    return (
      <>
        <span className={part ? "rlt-face rlt-face--part" : "rlt-face"}><DessinGueule /></span>
        <span className={part ? "rlt-centre rlt-petit rlt-devant" : "rlt-centre rlt-petit rlt-devant rlt-tremble"}><TelephonePion v={v} joueurDe={joueurDe} id={moi} tartes={recues} regard={v.actifId === moi ? "dort" : "surpris"} /></span>
      </>
    );
  }
  return (
    <>
      <span className={part ? "rlt-droite rlt-grand" : "rlt-droite rlt-grand rlt-tremble"}><TelephonePion v={v} joueurDe={joueurDe} id={cible} tartes={recues} regard="surpris" /></span>
      <span className={part ? "rlt-gauche rlt-moyen rlt-devant rlt-recule" : "rlt-gauche rlt-moyen rlt-devant"}><DessinCanon visee={-20} /></span>
    </>
  );
}

// ---------- Verdict ----------

function TelephoneVerdict(props: PropsJeu) {
  const { v, joueurDe } = props;
  const touche = useApresLaTele(IMPACT_MS);
  if (touche) return <TelephoneReaction {...props} />;
  // Le coup part à la télé. Ni vies ni tartes ici : elles diraient déjà le résultat.
  return (
    <div className="rlt-ecran" role="status">
      <BandeauTour variante="attente" moi={false} />
      <EcranCentre visuel={<div className="rlt-scene" aria-hidden="true"><TelephoneSceneTir v={v} joueurDe={joueurDe} part /></div>} titre="Le coup part…"><TelephoneRappel v={v} /></EcranCentre>
    </div>
  );
}

function TelephoneReaction({ v, joueurDe, nomDe }: PropsJeu) {
  const r = reaction(v, nomDe);
  if (!r) return null;
  const surMoi = v.verdict?.cibleId === v.moi.joueurId;
  const revenu = r.image === "retour";
  return (
    <div className={`rlt-ecran rlt-ecran--${r.image}`} role="status">
      {r.image === "creme" && <Nappe />}
      {v.verdict?.projectile === "confettis" && r.image !== "rate" && r.image !== "pschitt" && <TelephonePluie />}
      <BandeauTour variante="attente" moi={false} />
      <EcranCentre visuel={<div className="rlt-scene" aria-hidden="true"><TelephoneSceneVerdict v={v} joueurDe={joueurDe} r={r} /></div>} geant={r.titre} ton={r.ton}>
        {v.moi.vies > 0 && (r.image === "creme" || revenu) && <ViesTarte vies={v.moi.vies} viesMax={v.moi.viesMax} />}
        {/* Ce qui arrive aux autres se voit à la télé. */}
        <p className={surMoi || revenu ? undefined : "sr-only"}>{r.texte}</p>
        {v.gain !== 0 && <p className="rlt-gain">{signe(v.gain)}{"\u00a0"}{Math.abs(v.gain) > 1 ? "points" : "point"}</p>}
        {r.pari && <p>{r.pari}</p>}
        {v.moi.vies <= 0 && <TelephoneBilan moi={v.moi} />}
      </EcranCentre>
    </div>
  );
}

/** Des confettis dans l’air : places, couleurs et vitesses irrégulières, écrites une fois. */
const PAPIERS = [[3, "ciel", 2.1, 0], [10, "pomme", 2.7, 0.5], [17, "rose", 2.3, 0.12], [25, "lagon", 3, 0.9], [32, "lilas", 2.5, 0.3], [41, "pomme", 2.9, 0.05], [48, "ciel", 2.2, 0.7], [56, "rose", 2.6, 0.22], [63, "lagon", 2.4, 1.1], [71, "lilas", 3.1, 0.4], [79, "pomme", 2.3, 0.16], [86, "rose", 2.8, 0.8], [93, "ciel", 2.5, 0.02]] as const;

const TelephonePluie = () => <i className="rlt-pluie" aria-hidden="true">{PAPIERS.map(([x, couleur, duree, delai]) => <i key={x} style={{ left: `${x}%`, background: `var(--j-${couleur})`, animationDuration: `${duree}s`, animationDelay: `${delai}s` } as CSSProperties} />)}</i>;

/** Le dessin suit le mot : raté, c’est mon mauvais pari barré ; pschitt, le canon qui pend. */
function TelephoneSceneVerdict({ v, joueurDe, r }: PropsScene & { r: Reaction }) {
  const { projectile, cibleId } = v.verdict!;
  const moi = (regard: Regard, tartes?: number) => <TelephonePion v={v} joueurDe={joueurDe} id={v.moi.joueurId} regard={regard} tartes={tartes} />;
  const cible = <TelephonePion v={v} joueurDe={joueurDe} id={cibleId} regard="surpris" tartes={projectile === "tarte" ? 3 : undefined} />;
  switch (r.image) {
    case "creme": return <span className="rlt-centre rlt-grand rlt-recule">{moi("surpris", 3)}</span>;
    case "confettis": return <span className="rlt-centre rlt-grand rlt-saute">{moi("haut")}</span>;
    case "retour": return <span className="rlt-centre rlt-grand rlt-surgit">{moi("haut", 0)}</span>;
    case "mouche": return <><span className="rlt-droite rlt-grand rlt-recule">{cible}</span><span className="rlt-gauche rlt-petit rlt-devant rlt-saute">{moi("malin")}</span></>;
    case "pschitt": return <><span className="rlt-droite rlt-grand rlt-boude">{moi("decu")}</span><span className="rlt-gauche rlt-moyen rlt-devant"><DessinCanon visee={26} /></span></>;
    case "juste": return <><span className="rlt-gauche rlt-grand rlt-saute">{moi("clin")}</span><span className="rlt-droite rlt-moyen rlt-devant rlt-juge"><DessinProjectile quoi={projectile} /><TelephoneCoche /></span></>;
    case "rate": return <><span className="rlt-gauche rlt-grand rlt-boude">{moi("decu")}</span><span className="rlt-droite rlt-petit rlt-devant rlt-juge"><DessinProjectile quoi={projectile === "tarte" ? "confettis" : "tarte"} /><Rature /></span></>;
    default: return <span className="rlt-centre rlt-grand rlt-recule">{cible}</span>;
  }
}

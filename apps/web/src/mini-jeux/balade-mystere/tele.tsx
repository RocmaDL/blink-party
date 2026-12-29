"use client";

// « Balade ministère » à la télé : la balade filmée en plein écran, puis la carte du lieu et des épingles.

import { useCallback, useEffect, useRef, useState } from "react";
import type { JoueurPublic, VueTeleBaladeMystere } from "@blink/shared";
import { BandeauTour, BlocTitre, CadreMedia, Classement, Colonnes, ListeJoueurs, Minuteur } from "../../composants";
import { nombre } from "../../lib/format";
import { useCompteARebours } from "../../lib/horloge";
import { sonCoupeDepuis } from "../../lib/son";
import { useMusique } from "../../lib/use-musique";
import type { CommandesCarte } from "../../lib/use-gestes-carte";
import { ecranBalade, prochainChangement } from "../balade-rideau";
import type { PropsMiniJeuTele } from "../types";
import { lireVue } from "../vue";
import { CarteMonde, VUE_MONDE, vueSur } from "./carte";
import { chargerDetail } from "./dessin";
import { LecteurBalade, type LectureBalade } from "./lecteur";
import { MUSIQUE_BALADE } from "./musique";
import { km, nomBalade, placesReperes, pts, reperes } from "./partage";
import "./carte.css";
import "./tele-balade.css";

/** Le plus petit nom lisible du canapé (DESIGN.md, `--tv-min`). */
const TEXTE_TELE = 36;

export function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTeleBaladeMystere>(vue, ["intro", "jeu", "resultats"]);
  const ouverture = useCompteARebours(v?.etape === "jeu" && v.mode === "devinette" ? v.ouvertA : null, maintenant);
  const [lecture, setLecture] = useState<LectureBalade | null>(null);
  const joueur = (id: string) => etat.joueurs.find((j) => j.id === id);
  // Dès l’intro : la carte détaillée sera prête à la première révélation.
  useEffect(() => void chargerDetail(), []);

  if (!v || v.etape === "intro") {
    return (
      <div className="bm-tele-intro">
        <CarteMonde depart={VUE_MONDE} texte={null} />
      </div>
    );
  }

  if (v.etape === "jeu") {
    // Le lecteur reste en place de la révélation à la balade suivante : le déplacer dans la page rechargerait la vidéo.
    const video = v.mode === "devinette" ? { ...v.video, son: v.son } : v.prochaine;
    return (<>
      <div className="bm-scene" aria-hidden="true">
        {video && <LecteurBalade key={`${video.id}-${video.debut}`} id={video.id} debut={video.debut} son={video.son} ouverte={v.mode === "devinette" && ouverture === 0 && maintenant() >= v.ouvertA} coupe={sonCoupeDepuis(etat.reglages)} maintenant={maintenant} surLecture={setLecture} />}
      </div>
      {v.mode === "devinette"
        ? <TeleDevinette key={`${v.entrainement}-${v.manche}`} v={v} joueurs={etat.joueurs} maintenant={maintenant} departDans={ouverture ?? 0} litDepuis={lecture?.id === v.video.id ? lecture.litDepuis : null} />
        : <TeleRevelation key={`${v.entrainement}-${v.manche}`} v={v} joueurs={etat.joueurs} />}
    </>);
  }

  return (
    <Classement
      variante="ecran"
      etiquette="Classement de la balade"
      issue={v.issue}
      lignes={v.classement.flatMap((c) => {
        const j = joueur(c.joueurId);
        return j ? [{ joueur: j, valeur: pts(c.total) }] : [];
      })}
      surtitre={v.lieux.length > 1 ? v.lieux.map((l) => l.ville).join(", ") : undefined}
      note={v.meilleure && `Épingle la plus proche\u00a0: ${joueur(v.meilleure.joueurId)?.pseudo ?? "un joueur"}, à ${km(v.meilleure.distanceKm)} de ${v.meilleure.ville}.`}
    />
  );
}

// ---------- Révélation ----------

type VueRevelation = Extract<VueTeleBaladeMystere, { mode: "revelation" }>;

/** On cherche un instant sur le monde entier, puis la carte plonge vers le lieu. */
const PLONGEON_APRES_MS = 700;
const PLONGEON_MS = 1_800;

/** Le lieu et les épingles. Le fond est plein : la balade suivante se charge derrière. */
function TeleRevelation({ v, joueurs }: { v: VueRevelation; joueurs: JoueurPublic[] }) {
  const joueur = (id: string) => joueurs.find((j) => j.id === id);
  const sansEpingle = v.sansEpingle.flatMap((id) => joueur(id)?.pseudo ?? []);
  const carte = useRef<CommandesCarte>(null);
  const lieux = useRef([v.lieu, ...v.estimations]);
  useEffect(() => {
    const id = window.setTimeout(() => carte.current?.aller(vueSur(lieux.current, 130, 16), PLONGEON_MS), PLONGEON_APRES_MS);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <div className="bm-tele-fond">
      <div className="bm-tele-haut"><BandeauTour variante="attente" consigne={nomBalade(v)} /></div>
      <div className="bm-tele-corps">
        <Colonnes
          variante="large"
          gauche={
            <div className="bm-revelation">
              <BlocTitre variante="reponse" titre={v.lieu.ville} sousTitre={v.lieu.pays} />
              <CadreMedia variante="libre" legende={`Vidéo\u00a0: ${v.lieu.chaine} sur YouTube`}>
                <div className="bm-revelation__carte">
                  <CarteMonde etiquette={`Carte\u00a0: ${v.lieu.ville}, ${v.lieu.pays}`} depart={VUE_MONDE} texte={TEXTE_TELE} commandes={carte} surcouche={reperes(v.lieu, v.estimations, joueurs, 72)} obstacles={placesReperes(v.lieu, v.estimations, 72)} />
                </div>
              </CadreMedia>
            </div>
          }
          droite={<>
            <ListeJoueurs
              variante="compacte"
              etiquette="Épingles de la balade"
              lignes={v.estimations.flatMap((e) => {
                const j = joueur(e.joueurId);
                return j ? [{ joueur: j, statut: km(e.distanceKm), valeur: v.entrainement ? undefined : `+${nombre(e.points)}` }] : [];
              })}
            />
            {sansEpingle.length > 0 && <p className="bm-tele-doux">Sans épingle{"\u00a0"}: {sansEpingle.join(", ")}</p>}
          </>}
        />
      </div>
    </div>
  );
}

// ---------- Devinette ----------

type VueDevinette = Extract<VueTeleBaladeMystere, { mode: "devinette" }>;

const ESSAI = ["Pince la carte avec deux doigts pour zoomer.", "Touche la carte pour poser ton épingle.", "Appuie sur «\u00a0J’ai fini\u00a0»."];

/** La balade en plein écran. Si la vidéo ne se lance pas, les indices la remplacent : la manche se joue quand même. */
function TeleDevinette({ v, joueurs, maintenant, departDans, litDepuis }: { v: VueDevinette; joueurs: JoueurPublic[]; maintenant: () => number; departDans: number; litDepuis: number | null }) {
  // `departDans` vient d’un compte à rebours qui part après la première image : sans ce calcul, le rideau s’ouvrait un
  // instant sur « La vidéo ne se lance pas » et ses deux indices.
  const reste = Math.max(departDans, Math.ceil((v.ouvertA - maintenant()) / 1000));
  const enChargement = reste > 0;
  const [, redessiner] = useState(0);
  const rafraichir = useCallback(() => redessiner((n) => n + 1), []);
  const moment = { maintenant: maintenant(), ouvertA: v.ouvertA, litDepuis };
  // Le classement provisoire ne laisse sa place qu’au départ.
  const ecran = v.classement && enChargement ? "rideau" : ecranBalade(moment);
  // La vidéo ne se lance pas : la rue ne fait aucun bruit, la musique la remplace.
  useMusique(ecran === "indices" && v.son ? MUSIQUE_BALADE : null);
  const changeA = prochainChangement(moment);
  useEffect(() => {
    if (changeA === null) return;
    const id = window.setTimeout(rafraichir, Math.max(0, changeA - maintenant()) + 20);
    return () => window.clearTimeout(id);
  }, [changeA, maintenant, rafraichir]);
  return (
    <div className="bm-tele-devinette">
      {ecran === "indices" && (
        <div className="bm-tele-repli" data-repli role="status">
          <BlocTitre surtitre="La vidéo ne se lance pas. Devine avec ces deux indices." titre={"Où se passe la balade\u00a0?"} />
          <div className="bm-tele-indices">
            {v.secours.map((indice) => <p key={indice}>{indice}</p>)}
          </div>
        </div>
      )}
      {/* Rideau pendant le chargement : il cache aussi l’écran de démarrage du lecteur. */}
      <div className={`bm-tele-chargement ${ecran === "rideau" ? "" : "bm-tele-chargement--fini"}`} aria-hidden={ecran !== "rideau"}>
        {v.classement ? (
          <div className="bm-tele-chargement__classement">
            <Classement
              variante="ecran"
              etiquette="Classement provisoire"
              surtitre="Avant la dernière balade, points doubles"
              lignes={v.classement.flatMap((c) => {
                const j = joueurs.find((x) => x.id === c.joueurId);
                return j ? [{ joueur: j, valeur: pts(c.total) }] : [];
              })}
              note={`Départ dans ${Math.max(1, reste)}\u00a0s.`}
            />
          </div>
        ) : (<>
          <div className="bm-tele-chargement__carte"><CarteMonde depart={VUE_MONDE} texte={null} /></div>
          <div className="bm-tele-chargement__texte">
            <BlocTitre
              centre
              titre={v.entrainement ? "Une balade pour de faux" : "La balade commence…"}
              sousTitre={v.entrainement ? "Rien ne compte. Essaie la carte de ton téléphone." : "Regarde bien, et pose ton épingle quand tu veux. Elle compte même si tu oublies de finir."}
            />
          </div>
        </>)}
      </div>
      <div className="bm-tele-haut">
        <BandeauTour variante="tous" repondu={v.finis.length} attendus={v.finis.length + v.attendus.length} consigne={nomBalade(v)} />
      </div>
      {/* Le classement provisoire prend tout l’écran : il annonce lui-même le départ. */}
      {!(enChargement && v.classement) && (
        <div className="bm-tele-bas">
          {!enChargement && ecran !== "indices" && (v.entrainement ? (
            <ol className="bm-tele-note">{ESSAI.map((e) => <li key={e}>{e}</li>)}</ol>
          ) : v.indices.length > 0 && (
            <div className="bm-tele-note" role="status">{v.indices.map((i) => <p key={i}>{i}</p>)}</div>
          ))}
          <div className="bm-tele-barre">
            <ListeJoueurs
              variante="rangee"
              etiquette="Où en est chacun"
              lignes={joueurs.filter((j) => v.finis.includes(j.id) || v.poses.includes(j.id) || v.attendus.includes(j.id)).map((j) => {
                const fini = v.finis.includes(j.id);
                return { joueur: j, statut: fini ? "a fini" : v.poses.includes(j.id) ? "épingle posée" : "cherche", accent: fini ? "fait" : "aucun" };
              })}
            />
            <p className="bm-tele-temps">
              {enChargement && <span className="bm-tele-doux">départ dans</span>}
              {enChargement
                ? <Minuteur key="depart" variante="chiffre" finA={v.ouvertA} urgentMs={0} maintenant={maintenant} />
                : <Minuteur key="fin" discret variante="chiffre" finA={v.finMancheA} maintenant={maintenant} />}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

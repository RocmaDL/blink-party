"use client";

// Écrans du mini-jeu « Passager clandestin » (télé et téléphone). Le serveur décide de tout : on affiche la dernière
// `vue` reçue et on envoie des messages. Types : @blink/shared (mini-jeux/passager-clandestin.ts).
// Dessin propre au jeu : les étiquettes de bagage, où chacun se tient et où la télé dévoile les indices un par un.

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import {
  PC_MOT_MAX,
  type Astre,
  type EnTetePassager,
  type JoueurPublic,
  type MessagePassagerClandestin,
  type VueTelePassagerClandestin,
  type VueTelephonePassagerClandestin,
} from "@blink/shared";
import { BandeauTour, BlocTitre, Bouton, Champ, classes, Classement, Colline, EcranCentre, Gabarit, Icone, lettresMoyennes, Minuteur, PionJoueur } from "../../composants";
import type { Regard } from "../../da";
import { insecables, pluriel, rangOrdinal } from "../../lib/format";
import type { ModuleMiniJeu, PropsMiniJeuTele, PropsMiniJeuTelephone } from "../types";
import { useApresLaTele } from "../apres-la-tele";
import { useEnvoi } from "../envoi";
import { lireVue } from "../vue";
import "./tele-passager.css";
import "./telephone-passager.css";

const pts = (n: number) => pluriel(n, "point", "points");
/** « Manche 1 sur 3 », ou l’essai. */
const entete = (v: EnTetePassager) => (v.essai ? "Essai\u00a0: rien ne compte" : `Manche\u00a0${v.numero} sur\u00a0${v.manches}`);
/** L’essai et la première manche portent le même numéro : rien ne doit passer de l’un à l’autre. */
const cle = (v: EnTetePassager) => `${v.essai}-${v.numero}`;
const verdict = (role: string) => (role === "passager" ? "C’était le passager clandestin\u00a0!" : "Il faisait partie de l’équipage.");
/** À la télé, tous dévisagent l’accusé pendant ce temps-là, puis son rôle tombe. Le téléphone attend autant. */
const VERDICT_MS = 1_100;

type Joueurs = readonly JoueurPublic[];
const trouver = (joueurs: Joueurs, id: string) => joueurs.find((j) => j.id === id);

// ---------- Télé ----------

type VueTele<E> = Extract<VueTelePassagerClandestin, { etape: E }>;

function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTelePassagerClandestin>(vue, ["intro", "indices", "vote", "revelation", "chance", "bilan", "resultats"]);
  const { joueurs } = etat;

  if (!v || v.etape === "intro") return <TeleBagages />;
  if (v.etape === "revelation") return <TeleVerdict key={cle(v)} v={v} joueurs={joueurs} />;
  if (v.etape === "chance") return <TeleChance v={v} joueurs={joueurs} maintenant={maintenant} />;
  if (v.etape === "bilan") return <TeleBilan v={v} joueurs={joueurs} />;
  if (v.etape === "resultats") {
    return (
      <div className="pc-classement">
        <BlocTitre titre="Passager clandestin" />
        <Classement
          variante="ecran"
          issue={v.issue}
          lignes={v.classement.flatMap((c) => {
            const joueur = trouver(joueurs, c.joueurId);
            return joueur ? [{ joueur, valeur: c.score, detail: <span className="sr-only">{pts(c.score)}</span> }] : [];
          })}
        />
      </div>
    );
  }

  const titre = v.etape === "indices" ? "Un indice en un mot" : v.second ? "Égalité\u00a0: on revote" : "Qui est le passager clandestin\u00a0?";
  return (
    <div className="pc-scene">
      <p className="pc-repere">
        {!v.essai && <span aria-hidden="true">{v.numero}/{v.manches}</span>}
        <span className="sr-only">{entete(v)}</span>
      </p>
      <div key={titre} className="pc-titre">
        <BlocTitre centre titre={titre} />
        {v.etape === "indices" && <p className="sr-only">Le passager clandestin n’a pas le mot{"\u00a0"}: il bluffe.</p>}
      </div>
      <div className="pc-temps"><Minuteur variante="chiffre" discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} /></div>
      <TeleBord v={v} joueurs={joueurs} maintenant={maintenant} />
    </div>
  );
}

/** L’introduction : le même mot sur tous les bagages, sauf un. */
function TeleBagages() {
  return (
    <ul className="pc-bagages" aria-label="Un mot pour tout l’équipage, sauf pour le passager clandestin">
      {["Phare", "Phare", "?", "Phare"].map((mot, i) => <li key={i} className={mot === "?" ? "pc-bagage pc-bagage--sans" : "pc-bagage"}>{mot}</li>)}
    </ul>
  );
}

/** La télé ouvre une étiquette toutes les 0,8 s : le serveur attend la dernière avant de clore le vote. */
const COUP_MS = 800;
/** Tous se tournent vers l’étiquette, puis elle s’ouvre. */
const AVANCE_MS = 400;

/** Combien de coups de 0,8 s depuis `debut`, à l’heure du serveur : une télé qui recharge reprend là où en est l’étape. */
function useCoups(debut: number, maintenant: () => number): number {
  const [compte, setCompte] = useState(() => ({ debut, coups: Math.max(0, Math.floor((maintenant() - debut) / COUP_MS)) }));
  const coups = compte.debut === debut ? compte.coups : 0;
  useEffect(() => {
    const id = window.setTimeout(() => setCompte({ debut, coups: coups + 1 }), debut + (coups + 1) * COUP_MS - maintenant());
    return () => window.clearTimeout(id);
  }, [debut, coups, maintenant]);
  return coups;
}

/** Personne ne sait qui ment : chacun surveille son voisin, puis en change. */
const MEFIANCE: readonly Regard[] = ["malin", "droite", "gauche"];
/** Il cherche un mot : les yeux sur son téléphone, puis en l’air. */
const REFLEXION: readonly Regard[] = ["concentre", "haut-gauche", "concentre", "haut-droite"];
/** Personne n’a accusé personne : chacun regarde ailleurs. */
const GENE: readonly Regard[] = ["haut-gauche", "bas", "haut-droite"];

type Place = { x: number; y: number };
/** Où tourner les yeux, de `a`, pour voir `b`. */
function vers(a: Place, b: Place): Regard {
  const cote = b.x - a.x;
  if (b.y < a.y) return Math.abs(cote) < 0.6 ? "haut" : cote < 0 ? "haut-gauche" : "haut-droite";
  if (b.y > a.y && Math.abs(cote) < 0.6) return "bas";
  return cote < 0 ? "gauche" : "droite";
}

/** Un mot sous sa paupière, jusqu’à `ouvreA`. Une télé qui arrive en route a du retard : son délai est négatif, le mot est déjà ouvert. */
function TeleMot({ mot, ouvreA, maintenant }: { mot: string | null; ouvreA: number | null; maintenant: () => number }) {
  const [attente] = useState(() => (ouvreA === null ? 0 : ouvreA - maintenant()));
  const texte = mot ?? "pas d’indice";
  return <b className={`pc-etiquette__mot${mot === null ? " pc-rien" : ""}${ouvreA === null ? "" : " pc-etiquette__mot--ouvre"}`} style={{ "--signes": lettresMoyennes(texte), animationDelay: `${attente}ms` } as CSSProperties}>{texte}</b>;
}

/** L’équipage, chacun debout sur l’étiquette de son bagage. On garde sa place toute la partie : l’œil retrouve qui a dit quoi. */
function TeleBord({ v, joueurs, maintenant }: { v: VueTele<"indices"> | VueTele<"vote">; joueurs: Joueurs; maintenant: () => number }) {
  const vote = v.etape === "vote" ? v : null;
  const egaux = vote?.second ? vote.candidats : null;
  const debut = v.finA - v.dureeMs;
  const coups = useCoups(debut, maintenant);
  const faits = v.etape === "vote" ? v.ontVote : v.ontEnvoye;
  const aBord = joueurs.filter((j) => [...v.enJeu, ...v.elimines].some((x) => x.joueurId === j.id));
  // Au second vote, les ex æquo montent seuls en scène. Au-delà de trois, ou s’ils le sont tous, chacun garde sa place.
  const scene = egaux !== null && egaux.length < Math.min(4, v.enJeu.length) ? egaux : null;
  const bord = scene ? aBord.filter((j) => scene.includes(j.id)) : aBord;
  const colonnes = bord.length > 4 ? Math.ceil(bord.length / 2) : bord.length;
  const place = (id: string): Place => {
    const i = bord.findIndex((j) => j.id === id);
    const y = Math.floor(i / colonnes);
    // La seconde rangée est centrée sous la première.
    return { x: (i % colonnes) - Math.min(colonnes, bord.length - y * colonnes) / 2, y };
  };
  // Celui que tous regardent : son étiquette s’ouvre ; au second vote, les ex æquo, l’un puis l’autre.
  const cible = egaux ? egaux[(coups >> 1) % egaux.length] : vote?.enJeu[coups - 1]?.joueurId;
  const regard = (id: string, i: number): Regard => {
    if (cible === id) return egaux ? "surpris" : "bas";
    if (cible !== undefined) return vers(place(id), place(cible));
    const yeux = vote || faits.includes(id) ? MEFIANCE : REFLEXION;
    return yeux[(i + Math.floor(coups / 3)) % yeux.length]!;
  };

  return (
    <>
      <p className="sr-only">Tout le monde joue. {faits.length} sur {v.enJeu.length}</p>
      <ul className={`pc-bord${bord.length > 4 ? " pc-bord--deux" : ""}${colonnes > 4 ? " pc-bord--cinq" : ""}${scene ? " pc-bord--scene" : ""}`} style={{ "--colonnes": colonnes, "--lignes": v.essai ? 1 : v.numero - 1 } as CSSProperties} aria-label="À bord">
        {bord.map((j, i) => {
          const rang = v.enJeu.findIndex((x) => x.joueurId === j.id);
          const descendu = rang < 0;
          const donnes = [...(v.enJeu[rang]?.indices ?? [])];
          const mot = vote ? donnes.pop() : undefined;
          const fait = faits.includes(j.id);
          const statut = descendu ? "descendu" : vote ? (fait ? "a voté" : "réfléchit") : fait ? "a envoyé" : "écrit";
          return (
            <li key={j.id} className={`pc-place${descendu ? " pc-place--descendu" : ""}${fait ? " pc-place--fait" : ""}${egaux && !egaux.includes(j.id) ? " pc-place--ecartee" : ""}`}>
              <span className="pc-place__pion"><PionJoueur joueur={j} statut={statut} delai={(i * 0.37) % 1} regard={descendu ? "dort" : regard(j.id, i)} /></span>
              <div className="pc-etiquette">
                <span className="pc-etiquette__nom" aria-hidden="true">{j.pseudo}</span>
                {fait && <span className="pc-tampon" aria-hidden="true"><Icone nom="coche" /></span>}
                {descendu ? <span className="pc-etiquette__avant" aria-hidden="true">descendu</span> : (
                  <span className="pc-etiquette__place">
                    {/* Il écrit, puis un œil fermé : le mot est là, on ne le voit pas encore. */}
                    {!vote && !fait && <span className="pc-etiquette__ecrit" style={{ "--delai": `${-i * 370}ms` } as CSSProperties} aria-hidden="true"><i /><i /><i /></span>}
                    {(vote ? !egaux : fait) && (
                      <svg className="pc-paupiere" viewBox="0 0 120 54" aria-hidden="true"><path d="M7 7Q60 52 113 7M33 28 26 43M60 33V49M87 28 94 43" fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round" /></svg>
                    )}
                    {mot !== undefined && <TeleMot mot={mot} ouvreA={egaux ? null : debut + (rang + 1) * COUP_MS + AVANCE_MS} maintenant={maintenant} />}
                  </span>
                )}
                {donnes.length > 0 && <span className="pc-etiquette__avant">{donnes.map((d) => d ?? "rien").join(", ")}</span>}
              </div>
            </li>
          );
        })}
      </ul>
      {scene && (
        <Colline
          joueurs={aBord.filter((j) => !scene.includes(j.id) && v.enJeu.some((x) => x.joueurId === j.id))}
          faits={new Set(faits)}
          statut="a voté"
          attente="réfléchit"
          vers={(bord.findIndex((j) => j.id === cible) + 1) / (bord.length + 1)}
        />
      )}
    </>
  );
}

/** De combien baisser chaque dessin, en % de sa taille : d’abord ses pieds touchent la colline ; s’il descend, il n’en reste que les yeux. */
const POSES: Record<Astre, readonly [pied: number, fond: number]> = {
  anneau: [14, 40], croissant: [2, 36], comete: [5, 23], caillou: [8, 36], soleil: [0, 35], nuage: [16, 26], satellite: [15, 33], fusee: [0, 40],
  soucoupe: [4, 50], ballon: [0, 44],
};
const pose = (j: JoueurPublic) => ({ "--pied": `${POSES[j.astre][0]}%`, "--fond": `${POSES[j.astre][1]}%` }) as CSSProperties;

/** Les voix se comptent avec des têtes, une par vote. Il est secret : elles n’ont ni nom ni couleur. */
function TeleVoix({ n }: { n: number }) {
  return (
    <span className="pc-voix">
      {Array.from({ length: n }, (_, i) => <i key={i} className="pc-tete" style={{ animationDelay: `${300 + i * 110}ms` }} />)}
      <span className="sr-only">{pluriel(n, "voix", "voix")}</span>
    </span>
  );
}

/** Tous dévisagent celui qu’ils ont désigné. Un silence, son rôle tombe, et s’il était de l’équipage, il descend pour de bon. */
function TeleVerdict({ v, joueurs }: { v: VueTele<"revelation">; joueurs: Joueurs }) {
  const su = useApresLaTele(VERDICT_MS);
  const max = v.voix[0]?.voix ?? 0;
  // Égalité : les ex æquo, tant qu’ils tiennent à trois en haut de la colline.
  const tetes = max === 0 ? [] : v.voix.filter((x) => x.voix === max);
  const accuses = tetes.length > 3 ? [] : tetes;
  const enVoix = new Map<string, ReactNode>(v.voix.filter((x) => x.voix > 0).map((x) => [x.joueurId, <TeleVoix key={x.joueurId} n={x.voix} />]));
  const table = joueurs.filter((j) => v.voix.some((x) => x.joueurId === j.id) && !accuses.some((a) => a.joueurId === j.id));
  const e = v.elimine;
  const humeur: Regard = !su ? "surpris" : !e ? "clin" : e.role === "passager" ? "malin" : "decu";
  const suite: Regard | undefined = !su || !e ? undefined : e.role === "passager" ? "clin" : "surpris";
  // Ils le sont tous : personne n’est au pied de la colline, elle s’abaisse et ils la prennent en entier.
  const tous = accuses.length > 0 && table.length === 0;
  const enHaut = accuses.length > 0 && (
    <div className={classes("pc-accuses", tous && "pc-accuses--tous")}>
      {accuses.map((a, i) => {
        const joueur = trouver(joueurs, a.joueurId);
        return joueur && (
          <span key={a.joueurId} className="pc-accuse" style={pose(joueur)}>
            <span className="pc-accuse__crete"><span className={e?.role === "equipage" ? "pc-accuse__pion pc-accuse__pion--descend" : "pc-accuse__pion"}><PionJoueur joueur={joueur} regard={su && tous ? MEFIANCE[i] : humeur} /></span></span>
            <span className="pc-accuse__voix">{enVoix.get(a.joueurId)}</span>
          </span>
        );
      })}
    </div>
  );
  return (
    <div className="pc-scene">
      <p className="sr-only">{entete(v)}, résultat du vote</p>
      <div className={accuses.length > 0 ? "pc-titre" : "pc-titre pc-titre--seul"}>
        <p className="pc-designe">{e ? `${trouver(joueurs, e.joueurId)?.pseudo ?? "Un joueur"} descend` : v.egalite ? "Égalité" : "Personne n’a voté"}</p>
        <div className="pc-verdict"><BlocTitre centre titre={e ? verdict(e.role) : "Personne ne descend"} /></div>
      </div>
      <Colline
        joueurs={table}
        mots={enVoix}
        vers={accuses.length > 0 ? 0.5 : undefined}
        regard="malin"
        regards={max === 0 || suite ? new Map(table.map((j, i) => [j.id, suite ?? GENE[i % GENE.length]!])) : undefined}
        sommet={!tous && enHaut}
      />
      {tous && enHaut}
    </div>
  );
}

/** Démasqué, le passager est seul en scène. */
function TeleChance({ v, joueurs, maintenant }: { v: VueTele<"chance">; joueurs: Joueurs; maintenant: () => number }) {
  const coups = useCoups(v.finA - v.dureeMs, maintenant);
  const joueur = trouver(joueurs, v.passager);
  return (
    <div className="pc-scene">
      <BandeauTour joueur={joueur} />
      <p className="sr-only">{entete(v)}, dernière chance</p>
      <div className="pc-titre pc-titre--chance"><BlocTitre centre titre="S’il trouve le mot, il gagne" /></div>
      <div className="pc-temps pc-temps--bas"><Minuteur variante="chiffre" discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} /></div>
      <Colline joueurs={[]} />
      {joueur && <div className="pc-seul"><PionJoueur joueur={joueur} regard={REFLEXION[(coups >> 1) % REFLEXION.length]} /></div>}
    </div>
  );
}

/** La fin de la traversée : le mot en grand, le passager en haut de la colline, et ceux qui gagnent bondissent. */
function TeleBilan({ v, joueurs }: { v: VueTele<"bilan">; joueurs: Joueurs }) {
  const passager = trouver(joueurs, v.passager);
  const evade = v.gagnant === "passager";
  const gains = new Map<string, ReactNode>(v.points.filter((x) => x.gain > 0).map((x) => [x.joueurId, `+${x.gain}`]));
  const equipage = joueurs.filter((j) => j.id !== v.passager && v.points.some((x) => x.joueurId === j.id));
  return (
    <div className="pc-scene">
      <div className="pc-titre pc-titre--mot">
        <BlocTitre centre variante="reponse" surtitre={<span className="sr-only">{v.essai && "Fin de l’essai. "}Le mot était</span>} titre={v.mot} sousTitre={insecables(v.raison)} />
      </div>
      <Colline
        joueurs={equipage}
        faits={new Set(gains.keys())}
        statut="gagne"
        mots={gains}
        vers={0.5}
        regards={new Map(equipage.map((j) => [j.id, evade ? "decu" : "clin"]))}
        sommet={passager && (
          <span className={evade ? "pc-accuse pc-accuse--fin pc-accuse--gagne" : "pc-accuse pc-accuse--fin"} style={pose(passager)}>
            <span className="pc-accuse__pion"><PionJoueur joueur={passager} statut="le passager clandestin" regard={evade ? "clin" : "decu"} /></span>
            {gains.has(v.passager) && <b className="pc-accuse__voix">{gains.get(v.passager)}</b>}
          </span>
        )}
      />
    </div>
  );
}

// ---------- Téléphone ----------

type VueTel<E> = Extract<VueTelephonePassagerClandestin, { etape: E }>;
type PropsSaisie = Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer">;

/** Le mot, de la même longueur ou presque quand on n’en a pas : rien ne crie « c’est lui » au voisin. */
const monMot = (mot: string | null) => `Ton mot\u00a0: ${(mot ?? "aucun").toUpperCase()}`;

function Telephone({ vue, etat, joueur, maintenant, envoyer }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephonePassagerClandestin>(vue, ["intro", "indices", "vote", "revelation", "chance", "bilan", "resultats"]);

  if (v?.etape === "indices" && v.enJeu) return <TelephoneIndice key={cle(v)} v={v} maintenant={maintenant} envoyer={envoyer} />;
  if (v?.etape === "vote" && v.enJeu) return <TelephoneVote key={`${cle(v)}-${v.second}`} v={v} joueurs={etat.joueurs} maintenant={maintenant} envoyer={envoyer} />;
  if (v?.etape === "chance") {
    if (v.moi) return <TelephoneChance key={cle(v)} v={v} maintenant={maintenant} envoyer={envoyer} joueur={joueur} />;
    const passager = trouver(etat.joueurs, v.passager);
    return (
      <>
        <BandeauTour joueur={passager} moi={false} />
        <EcranCentre variante="intro" joueur={passager} regard="concentre" titre="S’il trouve le mot, il gagne" />
      </>
    );
  }

  return (
    <>
      <BandeauTour variante="attente" moi={false} consigne="Regarde la télé" />
      {!v || v.etape === "intro" ? (
        <EcranCentre variante="intro" titre="Passager clandestin">
          <span className="sr-only">{v?.regle ?? "Tous ont le même mot, sauf le passager clandestin."}</span>
        </EcranCentre>
      ) : v.etape === "revelation" ? (
        <TelephoneVerdict key={cle(v)} v={v} joueurs={etat.joueurs} moi={joueur.id} />
      ) : v.etape === "bilan" ? (
        <TelephoneBilan v={v} />
      ) : v.etape === "resultats" ? (
        <EcranCentre variante={v.rang === 1 ? "envoye" : "resultat"} regard={v.rang === 1 ? "clin" : "haut"} surtitre={<span className="sr-only">Ton rang</span>} geant={rangOrdinal(v.rang)} note={v.issue.gagnant ? null : v.issue.departage}>
          <b>{pts(v.score)}</b>
        </EcranCentre>
      ) : (
        <EcranCentre regard="dort" geant="Descendu">La traversée continue sans toi.</EcranCentre>
      )}
    </>
  );
}

function TelephoneIndice({ v, maintenant, envoyer }: { v: VueTel<"indices"> } & PropsSaisie) {
  const [saisie, setSaisie] = useState("");
  const [envoye, noterEnvoi] = useEnvoi(v.monIndice);
  const mot = saisie.trim();
  const plusieurs = /\s/.test(mot);
  const valide = mot.length > 0 && !plusieurs;

  if (envoye !== null) {
    return (
      <>
        <BandeauTour variante="tous" moi={false} />
        {/* En petit : le passager, à côté, n’a peut-être pas encore écrit le sien. */}
        <EcranCentre variante="envoye" coche titre="Indice envoyé">{envoye}</EcranCentre>
      </>
    );
  }
  const valider = () => {
    if (!valide) return;
    const message: MessagePassagerClandestin = { numero: v.numero, indice: mot };
    envoyer(message);
    noterEnvoi(mot);
  };
  const passager = v.role === "passager";
  return (
    <>
      <BandeauTour variante="tous" moi />
      <Gabarit
        variante="clavier"
        consigne={
          <>
            {/* Une petite ligne, un mot en capitales, et un conseil sous le champ : la même silhouette pour les deux rôles. */}
            <span className="sr-only">{passager ? "Tu es le passager clandestin" : monMot(v.mot)}. </span>
            <span aria-hidden="true">{passager ? "Tu es le passager" : "Ton mot"}</span>
            <b aria-hidden="true">{passager ? "CLANDESTIN" : v.mot?.toUpperCase()}</b>
          </>
        }
        minuteur={<Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}
      >
        <Champ
          etiquette="Ton indice, en un seul mot"
          valeur={saisie}
          surChange={setSaisie}
          surValide={valider}
          maxLength={PC_MOT_MAX}
          // Sous le champ, et pas dans la consigne : le clavier la replie, et c’est là qu’on cherche une idée.
          aide={passager ? `Bluffe. Idées\u00a0: ${v.idees.join(", ")}` : "Prouve que tu connais le mot, sans\u00a0le\u00a0dire."}
          erreur={plusieurs ? "Un seul mot, sans espace." : null}
          action={<Bouton taille="carre" aria-label="Envoyer" disabled={!valide} onClick={valider}><Icone nom="droite" /></Bouton>}
        />
      </Gabarit>
    </>
  );
}

function TelephoneVote({ v, joueurs, maintenant, envoyer }: { v: VueTel<"vote">; joueurs: Joueurs } & PropsSaisie) {
  const [choisi, noterChoix] = useEnvoi(v.monVote);
  const voter = (cible: string) => {
    if (cible === choisi) return;
    const message: MessagePassagerClandestin = { numero: v.numero, vote: cible };
    envoyer(message);
    noterChoix(cible);
  };
  const place = (i: number): Place => ({ x: i % 2, y: i >> 1 });
  const vise = v.candidats.findIndex((c) => c.joueurId === choisi);
  return (
    <>
      <BandeauTour variante="tous" moi={choisi === null} />
      <Gabarit
        envoye={choisi !== null}
        consigne={<><b>{v.second ? "Égalité\u00a0: qui bluffe\u00a0?" : "Qui bluffe\u00a0?"}</b>{choisi === null ? monMot(v.mot) : "Tu peux changer d’avis."}</>}
        minuteur={<Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}
      >
        <div className="pc-tel-votes" style={{ "--rangs": Math.ceil(v.candidats.length / 2) } as CSSProperties}>
          {v.candidats.map((c, i) => {
            const suspect = trouver(joueurs, c.joueurId);
            const indice = c.indice ?? "pas d’indice";
            return suspect && (
              // biblio-ok: une tête qui dépasse de son étiquette ; ni Ligne ni Choix n’ont de pion debout
              <button key={c.joueurId} type="button" className="pc-tel-suspect" aria-pressed={i === vise} onClick={() => voter(c.joueurId)}>
                {/* Tous se tournent vers celui qu’on accuse. */}
                <span className="pc-tel-suspect__tete" style={pose(suspect)} aria-hidden="true"><PionJoueur joueur={suspect} delai={(i * 0.37) % 1} regard={i === vise ? "surpris" : vise < 0 ? MEFIANCE[i % MEFIANCE.length] : vers(place(i), place(vise))} /></span>
                <span className="pc-tel-suspect__etiquette" style={{ "--signes": lettresMoyennes(indice) } as CSSProperties}>
                  {suspect.pseudo}
                  <b className={c.indice === null ? "pc-rien" : ""}>{indice}</b>
                  {i === vise && <><i className="pc-tete" aria-hidden="true" /><span className="sr-only">, ton vote</span></>}
                </span>
              </button>
            );
          })}
        </div>
      </Gabarit>
    </>
  );
}

function TelephoneVerdict({ v, joueurs, moi }: { v: VueTel<"revelation">; joueurs: Joueurs; moi: string }) {
  const su = useApresLaTele(VERDICT_MS);
  if (!su) return <EcranCentre geant="…" />;
  const e = v.elimine;
  if (!e) return <EcranCentre key="su" regard="malin" geant={v.egalite ? "Égalité" : "Personne"}>{v.egalite ? "Personne ne descend." : "n’a voté. La traversée continue."}</EcranCentre>;
  if (e.joueurId === moi) {
    return e.role === "passager" ? (
      <EcranCentre key="su" regard="surpris" ton="perte" geant="Démasqué">Il te reste une chance{"\u00a0"}: trouve leur mot.</EcranCentre>
    ) : (
      <EcranCentre key="su" regard="decu" ton="perte" geant="Descendu">Ils se sont trompés de coupable.</EcranCentre>
    );
  }
  const accuse = trouver(joueurs, e.joueurId);
  return <EcranCentre key="su" joueur={accuse} regard={e.role === "passager" ? "malin" : "decu"} geant={accuse?.pseudo ?? "Descendu"}>{verdict(e.role)}</EcranCentre>;
}

function TelephoneChance({ v, maintenant, envoyer, joueur }: { v: VueTel<"chance"> } & PropsSaisie & Pick<PropsMiniJeuTelephone, "joueur">) {
  const [saisie, setSaisie] = useState("");
  const [envoye, noterEnvoi] = useEnvoi(v.maProposition);
  const mot = saisie.trim();
  if (envoye !== null) {
    return (
      <>
        <BandeauTour variante="attente" moi={false} consigne="Regarde la télé" />
        <EcranCentre variante="envoye" coche geant={envoye}><span className="sr-only">Mot envoyé.</span></EcranCentre>
      </>
    );
  }
  const valider = () => {
    if (mot.length === 0) return;
    const message: MessagePassagerClandestin = { numero: v.numero, devine: mot };
    envoyer(message);
    noterEnvoi(mot);
  };
  return (
    <>
      <BandeauTour joueur={joueur} moi />
      <Gabarit variante="clavier" consigne={<b>Dernière chance</b>} minuteur={<Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}>
        <Champ
          etiquette="Le mot de l’équipage"
          valeur={saisie}
          surChange={setSaisie}
          surValide={valider}
          maxLength={PC_MOT_MAX}
          action={<Bouton taille="carre" aria-label="Envoyer" disabled={mot.length === 0} onClick={valider}><Icone nom="droite" /></Bouton>}
        />
      </Gabarit>
    </>
  );
}

/** Le mot s’ouvre d’abord à la télé. */
function TelephoneBilan({ v }: { v: VueTel<"bilan"> }) {
  const su = useApresLaTele(900);
  if (!su) return <EcranCentre geant="…" />;
  const gagne = v.gagnant === v.role;
  return (
    <EcranCentre
      key="su"
      variante={gagne ? "envoye" : "resultat"}
      regard={gagne ? "clin" : "decu"}
      ton={gagne ? "neutre" : "perte"}
      geant={v.gain > 0 ? `+${v.gain}` : gagne ? "Gagné" : "Perdu"}
      note={<span className="sr-only">{v.raison}</span>}
    >
      Le mot{"\u00a0"}: <b>{v.motSecret.toUpperCase()}</b>
      {v.essai && <span className="sr-only">. C’était un essai{"\u00a0"}: rien ne compte.</span>}
    </EcranCentre>
  );
}

export const passagerClandestin: ModuleMiniJeu = { Tele, Telephone };

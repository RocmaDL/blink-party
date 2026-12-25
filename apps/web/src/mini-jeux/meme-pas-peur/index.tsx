"use client";

// Mini-jeu « Mème pas peur » : chacun pose un texte sur un mème animé, la télé les montre, la table vote.
// Le serveur décide de tout : on affiche la dernière `vue` reçue et on envoie des messages.
// Types de la vue et des messages : @blink/shared (mini-jeux/meme-pas-peur.ts). Un mème à l’écran : ./meme.tsx.
// Règles : texte Télé 36 px au moins, cibles tactiles 48 px au moins, aucun calcul de score ici,
// mouvement en transform et opacity seulement (voir DESIGN.md).

import { useEffect, useRef, useState, type ReactNode } from "react";
import { VOTES_MEME, type MancheMeme, type MemeMontre, type MessageMemePasPeur, type SupportMeme, type VoteMeme, type VueTeleMemePasPeur, type VueTelephoneMemePasPeur } from "@blink/shared";
import { BlocTitre, Bouton, Champ, Choix, Classement, Colonnes, EcranCentre, Gabarit, Icone, ListeJoueurs, Message, Minuteur, PionJoueur } from "../../composants";
import { insecables, nombre, pluriel, rangOrdinal } from "../../lib/format";
import { useCompteARebours } from "../../lib/horloge";
import type { ModuleMiniJeu, PropsMiniJeuTele, PropsMiniJeuTelephone } from "../types";
import { lireVue } from "../vue";
import { DessinVote } from "./dessins";
import { classesZone, Meme, Precharge, styleZone, useSupport, type SuiviSupport } from "./meme";
import "./tele-meme.css";
import "./telephone-meme.css";

const NOM_VOTE = Object.fromEntries(VOTES_MEME.map((v) => [v.vote, v.nom])) as Record<VoteMeme, string>;
/** Un gain, milliers séparés. Le serveur n’envoie jamais moins de 0. */
const points = (n: number) => (n > 0 ? `+${nombre(n)}` : nombre(n));
const unite = (n: number) => (n > 1 ? "points" : "point");

/** Ce qu’on demande pendant l’écriture. */
function consigneDe(m: MancheMeme): string {
  if (m.format === "theme") return m.theme ?? "";
  if (m.format === "finale") return "Points doublés";
  return "Fais rire la table";
}

// ---------- Télé ----------

/** D’où vient le modèle, ou pourquoi c’est une autre image. */
function TeleSource({ support, suivi }: { support: SupportMeme; suivi: SuiviSupport }) {
  if (suivi.etat === "secours") return <p className="mpp-tele-source" data-repli>Modèle en panne{"\u00a0"}: image de secours.</p>;
  return support.credit ? <p className="mpp-tele-source">Images{"\u00a0"}: {support.credit}</p> : null;
}

function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTeleMemePasPeur>(vue, ["intro", "ecriture", "passage", "podium", "resultats"]);
  const joueur = (id: string | null) => etat.joueurs.find((j) => j.id === id);
  if (!v) return null;
  if (v.etape === "intro") return <TeleIntro meme={v.exemple} />;
  if (v.etape === "ecriture") return <TeleEcriture v={v} joueur={joueur} maintenant={maintenant} />;
  if (v.etape === "passage") return <TelePassage key={`${v.manche.numero}-${v.passage}`} v={v} joueur={joueur} maintenant={maintenant} />;
  if (v.etape === "podium") return <TelePodium key={v.rang} v={v} joueur={joueur} />;
  return <TeleResultats v={v} joueur={joueur} />;
}

type Trouver = (id: string | null) => PropsMiniJeuTele["etat"]["joueurs"][number] | undefined;
type VueDe<E extends VueTeleMemePasPeur["etape"]> = Extract<VueTeleMemePasPeur, { etape: E }>;

function TeleIntro({ meme }: { meme: VueDe<"intro">["exemple"] }) {
  return <div className="mpp-tele-intro"><Meme {...meme} suivi={useSupport(meme.support)} /></div>;
}

function TeleEcriture({ v, joueur, maintenant }: { v: VueDe<"ecriture">; joueur: Trouver; maintenant: () => number }) {
  const suivi = useSupport(v.modele.support);
  const auteur = joueur(v.modele.auteurId);
  // Dès qu’il y a des points, ils prennent la place du mot : la coche du pion dit déjà qui a fini.
  const lance = v.joueurs.some((j) => j.total !== 0);
  return (
    <>
      <Colonnes
        variante="large"
        gauche={
          <div className="mpp-tele-ecriture">
            <BlocTitre surtitre={v.manche.titre} titre={consigneDe(v.manche)} />
            <Meme {...v.modele} suivi={suivi} />
            <p className="mpp-tele-legende">{auteur ? <>Le meilleur jusqu’ici{"\u00a0"}: <b>{auteur.pseudo}</b>, {points(v.modele.points)}.</> : "Un exemple."} Le tien est sur ton téléphone.</p>
            <Minuteur finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />
            <TeleSource support={v.modele.support} suivi={suivi} />
          </div>
        }
        droite={
          <ListeJoueurs
            etiquette="Qui a fini"
            lignes={v.joueurs.flatMap((l) => {
              const j = joueur(l.joueurId);
              return j ? [{ joueur: j, statut: lance ? undefined : l.pret ? "prêt" : "écrit", valeur: lance ? nombre(l.total) : undefined, accent: l.pret ? "fait" as const : "aucun" as const }] : [];
            })}
          />
        }
      />
      <Precharge supports={v.aCharger} />
    </>
  );
}

/** Au-delà de cette proportion, l’état passe sous le mème ; en deçà, à sa droite. Dans les deux cas, le mème est au plus grand. */
const PROPORTION_LARGE = 1.49;

/** Le mème prend presque tout l’écran ; l’état de la manche se loge dans la place qu’il laisse. */
function TeleScene({ meme, large, parEtapes, children }: { meme: MemeMontre; large: boolean; parEtapes?: boolean; children: ReactNode }) {
  const suivi = useSupport(meme.support);
  const forme = large ? "mpp-tele-scene mpp-tele-scene--large" : "mpp-tele-scene";
  return (
    <div className={forme} style={{ ["--rapport" as string]: meme.support.largeur / meme.support.hauteur }}>
      <Meme {...meme} suivi={suivi} parEtapes={parEtapes} />
      <div className="mpp-tele-etat">{children}</div>
      <TeleSource support={meme.support} suivi={suivi} />
    </div>
  );
}
const estLarge = ({ support }: MemeMontre) => support.largeur / support.hauteur >= PROPORTION_LARGE;

function TelePassage({ v, joueur, maintenant }: { v: VueDe<"passage">; joueur: Trouver; maintenant: () => number }) {
  const auteur = joueur(v.verdict?.auteurId ?? null);
  const large = estLarge(v.meme);
  return (
    <>
      <TeleScene meme={v.meme} large={large} parEtapes>
        {v.verdict && auteur ? (
          <div className="mpp-tele-verdict">
            <PionJoueur joueur={auteur} taille={112} />
            <p className="mpp-tele-auteur">{auteur.pseudo}</p>
            <p className="mpp-tele-points">{points(v.verdict.points)}</p>
            <TeleVotes votes={v.verdict.votes} joueur={joueur} />
          </div>
        ) : (
          <>
            {/* Sous un mème large, le temps du vote prend la place du nom de la manche. */}
            {(!large || v.mode === "lecture") && <p className="mpp-tele-manche">{v.manche.theme ?? v.manche.titre}</p>}
            <BlocTitre titre={v.mode === "vote" ? "À vous de voter" : `Mème ${v.passage + 1} sur ${v.passages}`} />
            {v.finA !== null && (
              <>
                <div className="mpp-tele-temps"><Minuteur finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} /></div>
                <p className="mpp-tele-compte">{pluriel(v.votes, "vote", "votes")} sur {v.attendus}</p>
              </>
            )}
          </>
        )}
      </TeleScene>
      {v.suivant && <Precharge supports={[v.suivant]} />}
    </>
  );
}

/** Qui a voté quoi, une ligne par vote donné. */
function TeleVotes({ votes, joueur }: { votes: { joueurId: string; vote: VoteMeme }[]; joueur: Trouver }) {
  return (
    <ul className="mpp-tele-votes">
      {VOTES_MEME.flatMap(({ vote, nom }) => {
        const pions = votes.filter((x) => x.vote === vote).flatMap((x) => joueur(x.joueurId) ?? []);
        if (pions.length === 0) return [];
        return [
          <li key={vote}>
            <DessinVote vote={vote} />
            <span className="sr-only">{nom}{"\u00a0"}: </span>
            {pions.map((j) => <PionJoueur key={j.id} joueur={j} taille={votes.length > 4 ? 64 : 84} />)}
          </li>,
        ];
      })}
    </ul>
  );
}

function TelePodium({ v, joueur }: { v: VueDe<"podium">; joueur: Trouver }) {
  const auteur = joueur(v.meme.auteurId);
  return (
    <>
      <TeleScene meme={v.meme} large={estLarge(v.meme)}>
        <p className="mpp-tele-manche">Les meilleurs mèmes</p>
        <div className="mpp-tele-verdict">
          <p className="mpp-tele-points">{rangOrdinal(v.rang)}</p>
          {auteur && <PionJoueur joueur={auteur} taille={112} />}
          <p className="mpp-tele-auteur">{auteur?.pseudo}</p>
          <p className="mpp-tele-legende">{points(v.meme.points)} {unite(v.meme.points)}</p>
        </div>
      </TeleScene>
      {v.suivant && <Precharge supports={[v.suivant]} />}
    </>
  );
}

function TeleResultats({ v, joueur }: { v: VueDe<"resultats">; joueur: Trouver }) {
  const lignes = v.classement.flatMap((c) => {
    const j = joueur(c.joueurId);
    // Sans aucun mème, pas de score : un « 0 » derrière un « -250 » ne se comprendrait pas.
    return j ? [{ joueur: j, valeur: c.memes === 0 && c.score === 0 ? <span className="mpp-tele-aucun" aria-label="aucun mème">–</span> : nombre(c.score) }] : [];
  });
  if (!v.meilleur) return <Classement variante="ecran" issue={v.issue} lignes={lignes} />;
  return (
    <Colonnes
      variante="classement"
      gauche={<TeleMeilleur meme={v.meilleur} auteur={joueur(v.meilleur.auteurId)?.pseudo} departage={v.issue.departage} />}
      droite={<Classement issue={{ ...v.issue, departage: null }} lignes={lignes} />}
    />
  );
}

function TeleMeilleur({ meme, auteur, departage }: { meme: NonNullable<VueDe<"resultats">["meilleur"]>; auteur: string | undefined; departage: string | null }) {
  const suivi = useSupport(meme.support);
  return (
    <div className="mpp-tele-ecriture">
      <p className="mpp-tele-legende">Le mème de la partie{"\u00a0"}: <b>{auteur}</b>, {points(meme.points)}</p>
      <Meme {...meme} suivi={suivi} />
      {departage && <p className="mpp-tele-legende">{departage}</p>}
      <TeleSource support={meme.support} suivi={suivi} />
    </div>
  );
}

// ---------- Téléphone ----------

function Telephone({ vue, maintenant, envoyer, joueur }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephoneMemePasPeur>(vue, ["intro", "ecriture", "lecture", "vote", "verdict", "podium", "resultats"]);

  if (!v || v.etape === "intro") {
    return (
      <EcranCentre variante="intro" joueur={joueur} titre="Mème pas peur" note="Prépare ta meilleure blague">
        {v?.regle}
      </EcranCentre>
    );
  }
  if (v.etape === "ecriture") return <TelephoneEcriture key={v.manche.numero} v={v} maintenant={maintenant} envoyer={envoyer} />;
  if (v.etape === "vote") return <TelephoneVote v={v} maintenant={maintenant} envoyer={envoyer} />;

  if (v.etape === "lecture") {
    return (
      <EcranCentre surtitre={`Mème ${v.passage + 1} sur ${v.passages}`} titre="Regarde la télé">
        {v.mien ? "C’est le tien. Fais comme si de rien n’était." : "Tu votes juste après."}
      </EcranCentre>
    );
  }

  if (v.etape === "verdict") {
    const touche = v.mien || v.vote === "coeur";
    const note = `Total\u00a0: ${nombre(v.total)}`;
    if (!touche) return <EcranCentre titre="Regarde la télé" note={note}>{v.vote ? `Ton vote\u00a0: ${NOM_VOTE[v.vote].toLowerCase()}.` : "Tu n’as pas voté."}</EcranCentre>;
    return (
      <EcranCentre surtitre={v.mien ? "Ton mème" : "Ton coup de cœur"} geant={points(v.gain)} note={note}>
        {!v.mien && (v.points > 0 ? `La moitié de ses ${nombre(v.points)} points.` : "Ce mème n’a rien rapporté.")}
      </EcranCentre>
    );
  }

  if (v.etape === "podium") {
    return (
      <EcranCentre surtitre="Les meilleurs mèmes" titre={v.mien ? "C’est le tien\u00a0!" : "Regarde la télé"}>
        {v.mien && `${rangOrdinal(v.rang)} mème de la partie.`}
      </EcranCentre>
    );
  }

  return (
    <EcranCentre surtitre="Ton rang" geant={v.rang} note={v.issue.gagnant ? pluriel(v.memes, "mème fait", "mèmes faits") : v.issue.departage}>
      <b>{nombre(v.score)}</b> {unite(v.score)}
    </EcranCentre>
  );
}

type VueEcriture = Extract<VueTelephoneMemePasPeur, { etape: "ecriture" }>;
type VueVote = Extract<VueTelephoneMemePasPeur, { etape: "vote" }>;
type PropsJeu = Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer">;

const ID_SAISIE = "mpp-saisie";
const memesTextes = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((t, i) => t.trim() === b[i]?.trim());

function TelephoneEcriture({ v, maintenant, envoyer }: { v: VueEcriture } & PropsJeu) {
  // Une page rechargée reprend le mème déjà envoyé.
  const [repris, setRepris] = useState(v.envoye?.choix ?? null);
  const [brouillon, setBrouillon] = useState<readonly string[]>(v.envoye?.textes ?? []);
  const [active, setActive] = useState(0);
  const [clavier, setClavier] = useState(false);
  const saisie = useRef<HTMLInputElement>(null);

  // Sans choix de sa part, le modèle affiché est le dernier donné par le serveur.
  const choix = Math.min(repris ?? v.supports.length, v.supports.length - 1);
  const support = v.supports[choix] as SupportMeme;
  const suivi = useSupport(support);
  const secours = suivi.etat === "secours";
  const { zones } = support;
  const zone = zones[Math.min(active, zones.length - 1)] as SupportMeme["zones"][number];
  const rang = zones.indexOf(zone);
  // Un autre modèle peut avoir moins de zones, ou de plus petites : le texte se coupe, sans perdre ce qui est tapé.
  const textes = zones.map((z, i) => (brouillon[i] ?? "").slice(0, z.max));
  const vide = textes.every((t) => t.trim() === "");
  const envoye = v.envoye !== null && v.envoye.choix === choix && memesTextes(v.envoye.textes, textes);
  const suivante = zones.findIndex((_, i) => i > rang && !textes[i]);

  const envoyerMeme = () => {
    if (vide || envoye) return;
    const message: MessageMemePasPeur = { manche: v.manche.numero, choix, textes: textes.map((t) => t.trim()), secours };
    envoyer(message);
  };
  const avancer = () => {
    if (suivante > 0 && !envoye) setActive(suivante);
    else envoyerMeme();
  };

  // Cinq relances ; ensuite, le même bouton fait défiler les modèles déjà vus.
  const [nomChanger, detailChanger] = v.relances > 0 ? ["Autre mème", `encore ${v.relances}`] : ["Tes mèmes", "les revoir"];
  const changer = () => {
    if (v.relances === 0) return setRepris((choix + 1) % v.supports.length);
    setRepris(null);
    const message: MessageMemePasPeur = { manche: v.manche.numero, relance: v.supports.length };
    envoyer(message);
  };

  // Le temps est presque fini : ce qui est tapé part tout seul, personne ne perd sa blague pour une seconde.
  const reste = useCompteARebours(v.finA - 1_200, maintenant);
  const auto = useRef(envoyerMeme);
  useEffect(() => {
    auto.current = envoyerMeme;
  });
  useEffect(() => {
    if (reste === 0) auto.current();
  }, [reste]);

  return (
    <Gabarit
      variante="clavier"
      consigne={<><b>{consigneDe(v.manche)}</b>{v.manche.format === "theme" ? `, ${v.manche.titre.toLowerCase()}` : `. ${v.manche.titre}.`}</>}
      minuteur={<Minuteur finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}
      bas={
        clavier ? undefined : (
          <div className="mpp-telephone-bas">
            <Bouton variante="secondaire" taille="compact" onClick={changer}>
              <Icone nom="autre" />
              <span className="mpp-telephone-relance">{nomChanger} <small>{detailChanger}</small></span>
            </Bouton>
            {support.credit && !secours && <a className="mpp-telephone-credit" href={`https://${support.credit}`} target="_blank" rel="noreferrer">Images{"\u00a0"}: {support.credit}</a>}
          </div>
        )
      }
    >
      <Meme
        support={support}
        textes={textes}
        suivi={suivi}
        zones={zones.map((z, i) => {
          const texte = textes[i] ?? "";
          // Les espaces insécables que le serveur posera : le texte se coupe déjà comme sur la télé.
          const visible = insecables(texte) || (clavier ? "" : z.nom);
          const place = classesZone(z, secours, texte ? z.ancre : "centre");
          return (
            <label
              key={z.nom}
              htmlFor={ID_SAISIE}
              className={`${place} mpp-telephone-zone${i === rang ? " mpp-telephone-zone--active" : ""}`}
              style={styleZone(z, visible, support.largeur / support.hauteur)}
              onClick={() => setActive(i)}
            >
              <span>{visible}</span>
            </label>
          );
        })}
      />
      <div className="mpp-telephone-saisie">
        {/* Clavier ouvert, le bas de l’écran disparaît : changer de mème reste à côté du champ, comme envoyer. */}
        {clavier && (
          <Bouton variante="secondaire" taille="carre" aria-label={`${nomChanger}, ${detailChanger}`} onPointerDown={(e) => e.preventDefault()} onClick={changer}>
            <Icone nom="autre" />
          </Bouton>
        )}
        <Champ
          ref={saisie}
          id={ID_SAISIE}
          etiquette={zone.nom}
          etiquetteMasquee
          valeur={textes[rang] ?? ""}
          surChange={(t) => setBrouillon(zones.map((_, i) => (i === rang ? t : (brouillon[i] ?? ""))))}
          surValide={avancer}
          maxLength={zone.max}
          placeholder={zone.nom}
          autoCapitalize="sentences"
          enterKeyHint={suivante > 0 && !envoye ? "next" : "send"}
          onFocus={() => setClavier(true)}
          onBlur={() => setClavier(false)}
          action={
            // Garder le champ actif : si le clavier se ferme entre l’appui et le relâchement, le bouton bouge sous le doigt.
            <Bouton taille="carre" aria-label={suivante > 0 && !envoye ? `Texte suivant\u00a0: ${zones[suivante]?.nom}` : "Envoyer"} disabled={vide || envoye} onPointerDown={(e) => e.preventDefault()} onClick={avancer}>
              <Icone nom={envoye ? "coche" : suivante > 0 ? "bas" : "droite"} />
            </Bouton>
          }
        />
      </div>
      {v.prochain && <Precharge supports={[v.prochain]} />}
      {!clavier && (envoye ? <Message variante="succes">Envoyé. Tu peux encore le changer.</Message> : v.dernier ? <Message>La table n’attend plus que toi.</Message> : null)}
    </Gabarit>
  );
}

function TelephoneVote({ v, maintenant, envoyer }: { v: VueVote } & PropsJeu) {
  const voter = (vote: VoteMeme) => {
    const message: MessageMemePasPeur = { manche: v.manche.numero, passage: v.passage, vote };
    envoyer(message);
  };
  return (
    <Gabarit
      variante="plein"
      consigne={v.mien ? <><b>C’est ton mème.</b> Vote pour brouiller les pistes{"\u00a0"}: ça ne compte pas.</> : <b>Il t’a fait rire{"\u00a0"}?</b>}
      minuteur={<Minuteur finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}
      bas={<p>{v.coeur ? "Un seul coup de cœur par manche\u00a0: il te rapporte la moitié des points du mème." : v.vote ? "Tu peux encore changer d’avis." : "Regarde la télé, puis vote."}</p>}
    >
      <p className="sr-only">{v.alt}. {v.textes.filter(Boolean).join(". ")}</p>
      <div className="mpp-telephone-votes">
        <Choix
          etiquette="Ton vote"
          colonnes={2}
          valeur={v.vote}
          surChoix={voter}
          options={VOTES_MEME.map(({ vote, nom }) => ({
            valeur: vote,
            desactivee: vote === "coeur" && !v.coeur,
            libelle: (
              <span className="mpp-telephone-vote">
                <DessinVote vote={vote} />
                {nom}
              </span>
            ),
          }))}
        />
      </div>
    </Gabarit>
  );
}

export const memePasPeur: ModuleMiniJeu = { Tele, Telephone };

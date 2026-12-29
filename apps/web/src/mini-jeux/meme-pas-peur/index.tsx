"use client";

// Mini-jeu « Mème pas peur » : chacun pose un texte sur un mème animé, la télé les montre, la table vote, puis chacun donne un
// coup de cœur à son préféré de la manche.
// Le serveur décide de tout : on affiche la dernière `vue` reçue et on envoie des messages.
// Types de la vue et des messages : @blink/shared (mini-jeux/meme-pas-peur.ts). Un mème à l’écran : ./meme.tsx. La voix : ./voix.ts.
// Règles : texte Télé 36 px au moins, cibles tactiles 48 px au moins, aucun calcul de score ici,
// mouvement en transform et opacity seulement (voir DESIGN.md).

import { useCallback, useEffect, useRef, useState } from "react";
import {
  MEME_POINTS_COEUR,
  VOTES_MEME,
  type MancheMeme,
  type MemeMontre,
  type MemeSigne,
  type MessageMemePasPeur,
  type SupportMeme,
  type VoteMeme,
  type VueTeleMemePasPeur,
  type VueTelephoneMemePasPeur,
} from "@blink/shared";
import { BandeauTour, BlocTitre, Bouton, Champ, Choix, Classement, Colonnes, EcranCentre, Gabarit, Icone, ListeJoueurs, Message, Minuteur, PionJoueur } from "../../composants";
import { insecables, nombre, pluriel } from "../../lib/format";
import { useCompteARebours } from "../../lib/horloge";
import { useBrouillon } from "../brouillon";
import { useSonFin } from "../notes";
import type { ModuleMiniJeu, PropsMiniJeuTele, PropsMiniJeuTelephone } from "../types";
import { lireVue } from "../vue";
import { DessinCoeur, DessinVote } from "./dessins";
import { classesZone, Meme, MemeEnCase, MemeSansTexte, MemeSeul, Precharge, styleZone, useSupport, type SuiviSupport } from "./meme";
import "./tele-meme.css";
import "./telephone-meme.css";

const NOM_VOTE = Object.fromEntries(VOTES_MEME.map((v) => [v.vote, v.nom])) as Record<VoteMeme, string>;
/** Un gain, milliers séparés. Le serveur n’envoie jamais moins de 0. */
const points = (n: number) => (n > 0 ? `+${nombre(n)}` : nombre(n));
const unite = (n: number) => (n > 1 ? "points" : "point");
const enCoeurs = (n: number) => (n === 0 ? "Aucun coup de cœur" : pluriel(n, "coup de cœur", "coups de cœur"));

/** Ce qu’on demande pendant l’écriture. */
const consigneDe = (m: MancheMeme): string => m.theme ?? "Fais rire la table";
const nomManche = (m: MancheMeme): string => (m.essai ? m.titre : `${m.titre} sur ${m.manches}`);

// ---------- Télé ----------

/** D’où vient le modèle, ou pourquoi c’est une autre image. */
function TeleSource({ support, suivi }: { support: SupportMeme; suivi: SuiviSupport }) {
  if (suivi.etat === "secours") return <p className="mpp-tele-source" data-repli>Modèle en panne{"\u00a0"}: image de secours.</p>;
  return support.credit ? <p className="mpp-tele-source">Images{"\u00a0"}: {support.credit}</p> : null;
}

type Trouver = (id: string | null) => PropsMiniJeuTele["etat"]["joueurs"][number] | undefined;
type VueDe<E extends VueTeleMemePasPeur["etape"]> = Extract<VueTeleMemePasPeur, { etape: E }>;

function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTeleMemePasPeur>(vue, ["intro", "ecriture", "passage", "coeur", "auteurs", "resultats"]);
  useSonFin(v && "finA" in v ? v.finA : null, maintenant);
  const joueur: Trouver = (id) => etat.joueurs.find((j) => j.id === id);
  if (!v) return null;
  if (v.etape === "intro") return <div className="mpp-tele-intro"><MemeSeul meme={v.exemple} /></div>;
  if (v.etape === "resultats") return <TeleResultats v={v} joueur={joueur} />;
  return (
    <div className="mpp-tele">
      {v.etape === "ecriture" && <TeleEcriture v={v} joueur={joueur} maintenant={maintenant} />}
      {v.etape === "passage" && <TelePassage key={`${v.manche.essai}-${v.manche.numero}-${v.passage}`} v={v} maintenant={maintenant} />}
      {/* Même liste, même place : au dévoilement, les mèmes ne bougent pas. */}
      {(v.etape === "coeur" || v.etape === "auteurs") && <TeleGrille v={v} joueur={joueur} maintenant={maintenant} />}
    </div>
  );
}

function TeleEcriture({ v, joueur, maintenant }: { v: VueDe<"ecriture">; joueur: Trouver; maintenant: () => number }) {
  const suivi = useSupport(v.modele.support);
  const auteur = joueur(v.modele.auteurId);
  const prets = v.joueurs.filter((j) => j.pret).length;
  // Dès qu’il y a des points, ils prennent la place du mot : la coche du pion dit déjà qui a fini.
  const lance = v.joueurs.some((j) => j.total !== 0);
  return (
    <>
      <BandeauTour variante="tous" repondu={prets} attendus={v.attendus} consigne="Écris sur ton téléphone" />
      <Colonnes
        variante="large"
        gauche={
          <div className="mpp-tele-ecriture">
            <BlocTitre surtitre={nomManche(v.manche)} titre={consigneDe(v.manche)} />
            <Meme {...v.modele} suivi={suivi} />
            <p className="mpp-tele-legende">{auteur ? <>Le meilleur jusqu’ici{"\u00a0"}: <b>{auteur.pseudo}</b>, {points(v.modele.points)}.</> : "Un exemple. Le tien est sur ton téléphone."}</p>
            <TeleSource support={v.modele.support} suivi={suivi} />
            <Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />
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
const PROPORTION_LARGE = 1.79;

function TelePassage({ v, maintenant }: { v: VueDe<"passage">; maintenant: () => number }) {
  const suivi = useSupport(v.meme.support);
  const rapport = v.meme.support.largeur / v.meme.support.hauteur;
  return (
    <>
      {v.mode === "vote" ? (
        <BandeauTour variante="tous" repondu={v.votes} attendus={v.attendus} consigne="Vote sur ton téléphone" />
      ) : (
        <BandeauTour variante="attente" consigne={v.mode === "lecture" ? "Lisez-le à voix haute" : "La table a voté"} />
      )}
      <div className={rapport >= PROPORTION_LARGE ? "mpp-tele-scene mpp-tele-scene--large" : "mpp-tele-scene"} style={{ ["--rapport" as string]: rapport }}>
        <Meme {...v.meme} suivi={suivi} parEtapes />
        <div className="mpp-tele-etat">
          {v.verdict ? (
            <TeleVerdict {...v.verdict} />
          ) : (
            <>
              <BlocTitre surtitre={v.manche.theme ?? nomManche(v.manche)} titre={v.mode === "vote" ? "Drôle ou pas drôle\u00a0?" : `Mème\u00a0${v.passage + 1} sur\u00a0${v.passages}`} />
              {v.finA !== null && <div className="mpp-tele-temps"><Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} /></div>}
            </>
          )}
        </div>
        <TeleSource support={v.meme.support} suivi={suivi} />
      </div>
      {v.suivant && <Precharge supports={[v.suivant]} />}
    </>
  );
}

/** Ce que la table a voté, et ce que ça rapporte. L’auteur reste secret jusqu’à la fin de la manche. */
function TeleVerdict({ votes, points: gagnes }: NonNullable<VueDe<"passage">["verdict"]>) {
  return (
    <div className="mpp-tele-verdict">
      <p className="mpp-tele-points">{points(gagnes)}</p>
      <ul className="mpp-tele-votes">
        {VOTES_MEME.map(({ vote, nom }) => (
          <li key={vote} data-aucun={votes[vote] === 0 || undefined}><DessinVote vote={vote} /><b>{votes[vote]}</b> {nom}</li>
        ))}
      </ul>
    </div>
  );
}

const COLONNES = [1, 1, 2, 3, 2, 3, 3, 4, 4] as const;
/** Taille des textes dans la grille, à trois mètres (`--tv-min`). */
const TEXTE_TELE = 36;

/** Place de l’image dans sa case, en px : la largeur partagée entre les colonnes, la hauteur entre les rangées (voir tele-meme.css). */
function placeCase(n: number): { largeur: number; hauteur: number } {
  const colonnes = COLONNES[n] ?? 4;
  const rangees = Math.ceil(n / colonnes);
  return { largeur: (1728 - 24 * (colonnes - 1)) / colonnes, hauteur: n > 6 ? 310 : (796 - 24 * (rangees - 1)) / rangees - 68 };
}

/** Tous les mèmes de la manche ensemble : numérotés pendant le coup de cœur, signés ensuite. */
function TeleGrille({ v, joueur, maintenant }: { v: VueDe<"coeur"> | VueDe<"auteurs">; joueur: Trouver; maintenant: () => number }) {
  const signes: readonly (MemeMontre & Partial<MemeSigne>)[] = v.memes;
  const plus = Math.max(1, ...signes.map((m) => m.coeurs ?? 0));
  const place = placeCase(v.memes.length);
  return (
    <>
      {v.etape === "coeur" ? (
        <BandeauTour variante="tous" repondu={v.votes} attendus={v.attendus} consigne="Donne ton coup de cœur" />
      ) : (
        <BandeauTour variante="attente" consigne={`Un cœur vaut ${MEME_POINTS_COEUR}\u00a0points`} />
      )}
      <div>
        <ol className={v.memes.length > 6 ? "mpp-tele-grille mpp-tele-grille--serree" : "mpp-tele-grille"} style={{ ["--colonnes" as string]: COLONNES[v.memes.length], ["--image" as string]: `${place.hauteur}px` }}>
          {signes.map((m, i) => {
            const auteur = joueur(m.auteurId ?? null);
            return (
              <li key={i} className={auteur && m.coeurs === plus ? "mpp-tele-case mpp-tele-case--premiere" : "mpp-tele-case"} style={auteur && { ["--joueur" as string]: `var(--j-${auteur.couleur})` }}>
                <MemeEnCase meme={m} place={place} taille={TEXTE_TELE} />
                {auteur && m.coeurs !== undefined && m.points !== undefined ? (
                  <p className="mpp-tele-signature mpp-tele-signature--signee" style={{ ["--rang" as string]: i }}>
                    <span className="mpp-tele-auteur"><PionJoueur joueur={auteur} taille={44} />{auteur.pseudo}</span>
                    <span className="mpp-tele-coeurs"><DessinCoeur />{m.coeurs}</span>
                    <span className="mpp-tele-gain">{points(m.points)}</span>
                  </p>
                ) : (
                  <p className="mpp-tele-signature mpp-tele-numero">{i + 1}</p>
                )}
              </li>
            );
          })}
        </ol>
        {v.etape === "coeur" && <div className="mpp-tele-fin"><Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} /></div>}
      </div>
    </>
  );
}

function TeleResultats({ v, joueur }: { v: VueDe<"resultats">; joueur: Trouver }) {
  const lignes = v.classement.flatMap((c) => {
    const j = joueur(c.joueurId);
    // Sans aucun mème, pas de score : on n’a pas perdu, on n’a pas joué.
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

function TeleMeilleur({ meme, auteur, departage }: { meme: MemeSigne; auteur: string | undefined; departage: string | null }) {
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
  const v = lireVue<VueTelephoneMemePasPeur>(vue, ["intro", "ecriture", "lecture", "vote", "verdict", "coeur", "auteurs", "resultats"]);

  if (!v || v.etape === "intro") {
    return (
      <EcranCentre variante="intro" joueur={joueur} titre="Mème pas peur" note="Prépare ta meilleure blague">
        {v?.regle}
      </EcranCentre>
    );
  }
  if (v.etape === "ecriture") return <TelephoneEcriture key={`${v.manche.essai}-${v.manche.numero}`} v={v} maintenant={maintenant} envoyer={envoyer} />;
  if (v.etape === "vote") return <TelephoneVote v={v} maintenant={maintenant} envoyer={envoyer} />;
  if (v.etape === "coeur") return <TelephoneCoeur key={`${v.manche.essai}-${v.manche.numero}`} v={v} maintenant={maintenant} envoyer={envoyer} />;
  if (v.etape === "resultats") {
    return (
      <EcranCentre surtitre="Ton rang" geant={v.rang} note={v.issue.gagnant ? enCoeurs(v.coeurs) : v.issue.departage}>
        <b>{nombre(v.score)}</b> {unite(v.score)}
      </EcranCentre>
    );
  }
  return <><BandeauTour variante="attente" moi={false} /><TelephoneAttente v={v} /></>;
}

/** Rien à faire : la télé montre un mème, les votes, ou les auteurs. */
function TelephoneAttente({ v }: { v: Extract<VueTelephoneMemePasPeur, { etape: "lecture" | "verdict" | "auteurs" }> }) {
  if (v.etape === "lecture") {
    return (
      <EcranCentre titre={`Mème\u00a0${v.passage + 1} sur\u00a0${v.passages}`}>
        {v.mien ? "C’est le tien. Fais comme si de rien n’était." : "Tu votes juste après."}
      </EcranCentre>
    );
  }
  if (v.etape === "verdict") {
    if (v.mien) return <EcranCentre surtitre="Ton mème" geant={points(v.points)} note={"Chut\u00a0! Les auteurs se dévoilent plus tard."} />;
    return <EcranCentre surtitre={v.vote ? "Ton vote" : null} titre={v.vote ? NOM_VOTE[v.vote] : "Tu n’as pas voté"} />;
  }
  const total = v.manche.essai ? null : `Total\u00a0: ${nombre(v.total)}`;
  if (!v.mien) return <EcranCentre titre={"Qui a écrit quoi\u00a0?"} note={total} />;
  return <EcranCentre surtitre="Ton mème" geant={points(v.mien.points)} note={total}>{enCoeurs(v.mien.coeurs)}</EcranCentre>;
}

type VueEcriture = Extract<VueTelephoneMemePasPeur, { etape: "ecriture" }>;
type VueVote = Extract<VueTelephoneMemePasPeur, { etape: "vote" }>;
type VueCoeur = Extract<VueTelephoneMemePasPeur, { etape: "coeur" }>;
type PropsJeu = Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer">;

const ID_SAISIE = "mpp-saisie";
const memesTextes = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((t, i) => t.trim() === b[i]?.trim());

function TelephoneEcriture({ v, maintenant, envoyer }: { v: VueEcriture } & PropsJeu) {
  // Une page rechargée reprend le mème déjà envoyé, ou ce qui était en train de s’écrire.
  const depart = v.brouillon ?? v.envoye;
  const [repris, setRepris] = useState(depart?.choix ?? null);
  const [brouillon, setBrouillon] = useState<readonly string[]>(depart?.textes ?? []);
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
  // Tant que rien n’est validé, le serveur garde ce qui est tapé : le temps peut s’arrêter, le téléphone se verrouiller.
  const { numero } = v.manche;
  const garder = useCallback((tape: string) => {
    const [rangTape, tapes] = tape === "" ? [0, []] : (JSON.parse(tape) as [number, string[]]);
    const message: MessageMemePasPeur = { manche: numero, choix: rangTape, textes: tapes, secours, brouillon: true };
    envoyer(message);
  }, [envoyer, numero, secours]);
  useBrouillon(vide ? "" : JSON.stringify([choix, textes]), v.brouillon ? JSON.stringify([v.brouillon.choix, v.brouillon.textes]) : "", garder, v.envoye === null);

  const avancer = () => {
    if (suivante > 0 && !envoye) setActive(suivante);
    else envoyerMeme();
  };

  // Cinq relances ; ensuite, le même bouton fait défiler les modèles déjà vus.
  const [nomChanger, detailChanger] = v.relances > 0 ? ["Autre mème", `encore ${v.relances}`] : ["Tes mèmes", "les revoir"];
  const peutChanger = v.relances > 0 || v.supports.length > 1;
  const changer = () => {
    if (v.relances === 0) return setRepris((choix + 1) % v.supports.length);
    setRepris(null);
    const message: MessageMemePasPeur = { manche: v.manche.numero, relance: v.supports.length };
    envoyer(message);
  };

  // Le temps est presque fini : ce qui est tapé part tout seul, même une retouche d’un mème déjà envoyé. Regarder un autre
  // modèle après l’envoi n’est pas une retouche : le mème envoyé reste, sur son image.
  const reste = useCompteARebours(v.finA - 1_200, maintenant);
  const auto = useRef(envoyerMeme);
  useEffect(() => {
    auto.current = () => {
      if (v.envoye === null || v.envoye.choix === choix) envoyerMeme();
    };
  });
  useEffect(() => {
    if (reste === 0) auto.current();
  }, [reste]);

  return (
    <>
      <BandeauTour variante="tous" moi={!envoye} consigne={envoye ? null : v.manche.essai ? "Écris sur l’image" : "Écris ton mème"} />
      <Gabarit
        variante="clavier"
        consigne={v.manche.essai ? "Touche l’image, écris une légende, puis appuie sur la flèche." : <><b>{consigneDe(v.manche)}</b>. {nomManche(v.manche)}.</>}
        minuteur={<Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}
        bas={
          clavier ? undefined : (
            <div className="mpp-telephone-bas">
              {peutChanger ? (
                <Bouton variante="secondaire" taille="compact" onClick={changer}>
                  <Icone nom="autre" />
                  <span className="mpp-telephone-relance">{nomChanger} <small>{detailChanger}</small></span>
                </Bouton>
              ) : <span />}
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
          {clavier && peutChanger && (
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
        {!clavier && envoye && <Message variante="succes">Envoyé. Tu peux encore le changer.</Message>}
      </Gabarit>
    </>
  );
}

function TelephoneVote({ v, maintenant, envoyer }: { v: VueVote } & PropsJeu) {
  const voter = (vote: VoteMeme) => {
    const message: MessageMemePasPeur = { manche: v.manche.numero, passage: v.passage, vote };
    envoyer(message);
  };
  return (
    <>
      <BandeauTour variante="tous" moi={v.vote === null} consigne={v.vote === null ? "Vote" : null} />
      <Gabarit
        variante="plein"
        consigne={v.mien ? <><b>C’est ton mème.</b> Vote pour brouiller les pistes{"\u00a0"}: ça ne compte pas.</> : <b>Il t’a fait rire{"\u00a0"}?</b>}
        minuteur={<Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}
        bas={<p>{v.vote ? "Tu peux encore changer d’avis." : "Le mème est à la télé."}</p>}
      >
        <p className="sr-only">{v.alt}. {v.textes.filter(Boolean).join(". ")}</p>
        <div className="mpp-telephone-votes">
          <Choix
            etiquette="Ton vote"
            colonnes={1}
            valeur={v.vote}
            surChoix={voter}
            options={VOTES_MEME.map(({ vote, nom }) => ({ valeur: vote, libelle: <span className="mpp-telephone-vote"><DessinVote vote={vote} />{nom}</span> }))}
          />
        </div>
      </Gabarit>
    </>
  );
}

/** Tous les mèmes de la manche. Un appui agrandit ; le cœur se donne depuis le mème agrandi, et peut changer jusqu’à la fin. */
function TelephoneCoeur({ v, maintenant, envoyer }: { v: VueCoeur } & PropsJeu) {
  const [ouvert, setOuvert] = useState<number | null>(null);
  const grand = ouvert === null ? undefined : v.memes[ouvert];
  const bandeau = <BandeauTour variante="tous" moi={v.choix === null} consigne={v.choix === null ? "Un seul cœur" : null} />;
  const minuteur = <Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />;

  if (ouvert !== null && grand) {
    const donne = v.choix === ouvert;
    const aimer = () => {
      const message: MessageMemePasPeur = { manche: v.manche.numero, coeur: ouvert };
      envoyer(message);
      setOuvert(null);
    };
    return (
      <>
        {bandeau}
        <Gabarit
          variante="plein"
          consigne={<b>Mème{"\u00a0"}{ouvert + 1}</b>}
          minuteur={minuteur}
          bas={
            <>
              {grand.mien ? <p>C’est le tien{"\u00a0"}: ton cœur va à un autre.</p> : <Bouton large etat={donne ? "fait" : "repos"} icone={<DessinCoeur />} onClick={aimer}>{donne ? "Ton coup de cœur" : "Donner mon cœur"}</Bouton>}
              <Bouton large variante="secondaire" taille="moyen" onClick={() => setOuvert(null)}>Revoir tous les mèmes</Bouton>
            </>
          }
        >
          <MemeSeul key={ouvert} meme={grand} />
        </Gabarit>
      </>
    );
  }
  return (
    <>
      {bandeau}
      <Gabarit
        variante="plein"
        consigne={<><b>Ton préféré{"\u00a0"}?</b> Touche pour agrandir.</>}
        minuteur={minuteur}
        bas={v.choix === null ? undefined : <p>Tu peux encore changer d’avis.</p>}
      >
        <div className="mpp-telephone-galerie">
          <Choix
            variante="vignettes"
            etiquette="Les mèmes de la manche"
            valeur={v.choix}
            surChoix={setOuvert}
            options={v.memes.map((m, i) => ({
              valeur: i,
              libelle: <MemeSansTexte meme={m} />,
              detail: <>{v.choix === i && <DessinCoeur />}{i + 1}{m.mien && ", le tien"}</>,
            }))}
          />
        </div>
      </Gabarit>
    </>
  );
}

export const memePasPeur: ModuleMiniJeu = { Tele, Telephone };

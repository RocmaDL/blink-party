"use client";

// Écrans du mini-jeu « Passager clandestin » (télé et téléphone). Le serveur décide de tout : on affiche la dernière
// `vue` reçue et on envoie des messages. Types : @blink/shared (mini-jeux/passager-clandestin.ts).
// Dessin propre au jeu : les étiquettes de bagage où la télé dévoile les indices, une par une.

import { useState, type CSSProperties, type ReactNode } from "react";
import {
  PC_MOT_MAX,
  type EnTetePassager,
  type IndicesJoueur,
  type JoueurPublic,
  type MessagePassagerClandestin,
  type VueTelePassagerClandestin,
  type VueTelephonePassagerClandestin,
} from "@blink/shared";
import { BandeauTour, BlocTitre, Bouton, Champ, Classement, Colonnes, EcranCentre, Gabarit, Ligne, ListeJoueurs, Minuteur } from "../../composants";
import { insecables, pluriel } from "../../lib/format";
import type { ModuleMiniJeu, PropsMiniJeuTele, PropsMiniJeuTelephone } from "../types";
import { useEnvoi } from "../envoi";
import { lireVue } from "../vue";
import "./tele-passager.css";
import "./telephone-passager.css";

const pts = (n: number) => pluriel(n, "point", "points");
/** « Manche 1 sur 3 », ou l’essai. */
const entete = (v: EnTetePassager) => (v.essai ? "Essai\u00a0: rien ne compte" : `Manche\u00a0${v.numero} sur\u00a0${v.manches}`);
const roleEnMots = (role: string) => (role === "passager" ? "le passager clandestin" : "équipage");

type Joueurs = { joueurs: JoueurPublic[] };
const trouver = (etat: Joueurs, id: string) => etat.joueurs.find((j) => j.id === id);
const pseudo = (etat: Joueurs, id: string) => trouver(etat, id)?.pseudo ?? "Un joueur";

// ---------- Télé ----------

/** Le bandeau « à qui de jouer » en haut, l’écran du jeu dessous. */
function Ecran({ bandeau, children }: { bandeau: ReactNode; children: ReactNode }) {
  return (
    <div className="pc-tele">
      {bandeau}
      {children}
    </div>
  );
}

function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTelePassagerClandestin>(vue, ["intro", "indices", "vote", "revelation", "chance", "bilan", "resultats"]);
  const nom = (id: string) => pseudo(etat, id);

  if (!v || v.etape === "intro") return <Ecran bandeau={<BandeauTour variante="attente" consigne="La règle" />}><BlocTitre centre surtitre="Un mot pour tout l’équipage" titre="Sauf pour le passager clandestin" /></Ecran>;

  if (v.etape === "resultats") {
    return (
      <Classement
        variante="ecran"
        issue={v.issue}
        lignes={v.classement.flatMap((c) => {
          const joueur = trouver(etat, c.joueurId);
          return joueur ? [{ joueur, valeur: pts(c.score) }] : [];
        })}
      />
    );
  }

  const descendus = (elimines: { joueurId: string; role: string }[]) =>
    elimines.flatMap((e) => {
      const joueur = trouver(etat, e.joueurId);
      return joueur ? [{ joueur, statut: `descendu, ${roleEnMots(e.role)}` }] : [];
    });

  if (v.etape === "indices") {
    return (
      <Ecran bandeau={<BandeauTour variante="tous" repondu={v.ontEnvoye.length} attendus={v.enJeu.length} consigne="Un indice sur ton téléphone" />}>
      <Colonnes
        gauche={
          <>
            <BlocTitre surtitre={entete(v)} titre="Un indice en un mot" sousTitre={"Le passager clandestin n’a pas le mot\u00a0: il bluffe."} />
            <Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />
          </>
        }
        droite={
          <ListeJoueurs
            etiquette="Indices"
            lignes={[
              ...v.enJeu.flatMap((x) => {
                const joueur = trouver(etat, x.joueurId);
                const fait = v.ontEnvoye.includes(x.joueurId);
                const avant = x.indices.map((i) => i ?? "—").join(" · ");
                return joueur ? [{ joueur, statut: fait ? "a envoyé" : "écrit", valeur: avant || undefined, accent: fait ? ("fait" as const) : ("aucun" as const) }] : [];
              }),
              ...descendus(v.elimines),
            ]}
          />
        }
      />
      </Ecran>
    );
  }

  if (v.etape === "vote") {
    return (
      <Ecran bandeau={<BandeauTour variante="tous" repondu={v.ontVote.length} attendus={v.enJeu.length} consigne={v.second ? "Second vote" : "Votez sur vos téléphones"} />}>
      <Colonnes
        variante="large"
        gauche={
          <>
            <BlocTitre surtitre={entete(v)} titre={v.second ? `Égalité\u00a0: on revote entre ${v.candidats.map(nom).join(" et ")}` : "Qui est le passager clandestin\u00a0?"} />
            <Etiquettes enJeu={v.enJeu} candidats={v.candidats} second={v.second} nom={nom} cle={`${v.numero}-${v.second}`} />
            <Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />
          </>
        }
        droite={
          <ListeJoueurs
            variante="compacte"
            etiquette="Votes"
            lignes={[
              ...v.enJeu.flatMap((x) => {
                const joueur = trouver(etat, x.joueurId);
                const fait = v.ontVote.includes(x.joueurId);
                return joueur ? [{ joueur, statut: fait ? "a voté" : "réfléchit", accent: fait ? ("fait" as const) : ("aucun" as const) }] : [];
              }),
              ...descendus(v.elimines),
            ]}
          />
        }
      />
      </Ecran>
    );
  }

  if (v.etape === "revelation") {
    const e = v.elimine;
    const titre = e ? `${nom(e.joueurId)} descend` : v.egalite ? "Égalité" : "Personne n’a voté";
    const sous = e ? (e.role === "passager" ? "C’était le passager clandestin\u00a0!" : "Il faisait partie de l’équipage.") : "Personne ne descend à cette manche.";
    return (
      <Ecran bandeau={<BandeauTour variante="attente" consigne="Résultat du vote" />}>
      <Colonnes
        variante="etroite"
        gauche={<BlocTitre variante="reponse" surtitre={entete(v)} titre={titre} sousTitre={sous} />}
        droite={
          <ListeJoueurs
            variante="compacte"
            etiquette="Voix"
            lignes={v.voix.flatMap((x) => {
              const joueur = trouver(etat, x.joueurId);
              return joueur ? [{ joueur, valeur: pluriel(x.voix, "voix", "voix"), accent: e?.joueurId === x.joueurId ? ("fait" as const) : ("aucun" as const) }] : [];
            })}
          />
        }
      />
      </Ecran>
    );
  }

  if (v.etape === "chance") {
    return (
      <Ecran bandeau={<BandeauTour joueur={trouver(etat, v.passager)} consigne="Dernière chance" />}>
      <Colonnes
        gauche={
          <>
            <BlocTitre surtitre={entete(v)} titre={`Dernière chance pour ${nom(v.passager)}`} sousTitre={"Le passager tape le mot de l’équipage\u00a0: s’il trouve, il gagne."} />
            <Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />
          </>
        }
        droite={
          <ListeJoueurs
            etiquette="Joueurs"
            lignes={[trouver(etat, v.passager)].flatMap((joueur) => (joueur ? [{ joueur, statut: "cherche le mot" }] : []))}
          />
        }
      />
      </Ecran>
    );
  }

  // Bilan de la traversée : le mot, qui gagne, les points.
  return (
    <Ecran bandeau={<BandeauTour variante="attente" consigne={v.essai ? "Fin de l’essai" : "Fin de la traversée"} />}>
      <Colonnes
        variante="etroite"
        gauche={<BlocTitre variante="reponse" surtitre="Le mot était" titre={v.mot} sousTitre={insecables(v.raison)} />}
        droite={
          <ListeJoueurs
            variante="compacte"
            etiquette={v.essai ? "Essai\u00a0: aucun point" : "Points"}
            lignes={v.points.flatMap((x) => {
              const joueur = trouver(etat, x.joueurId);
              return joueur ? [{ joueur, statut: `${pts(x.total)} en tout`, valeur: x.gain > 0 ? `+${x.gain}` : undefined, accent: x.gain > 0 ? ("fait" as const) : ("aucun" as const) }] : [];
            })}
          />
        }
      />
    </Ecran>
  );
}

/** Les indices de la manche sur des étiquettes de bagage, dévoilées une par une (au second vote, déjà vues : d’un coup). */
function Etiquettes({ enJeu, candidats, second, nom, cle }: { enJeu: IndicesJoueur[]; candidats: string[]; second: boolean; nom: (id: string) => string; cle: string }) {
  return (
    <ul className="pc-tele-etiquettes" aria-label="Indices de la manche">
      {enJeu.map((x, rang) => {
        const indice = x.indices.at(-1) ?? null;
        const avant = x.indices.slice(0, -1).map((i) => i ?? "—");
        const style = { animationDelay: `${second ? 0 : rang * 0.8}s` } as CSSProperties;
        const ecarte = second && !candidats.includes(x.joueurId);
        return (
          <li key={`${cle}-${x.joueurId}`} className={`pc-tele-etiquette${ecarte ? " pc-tele-etiquette--ecartee" : ""}`} style={style}>
            <span className="pc-tele-etiquette__nom">{nom(x.joueurId)}</span>
            <b className="pc-tele-etiquette__indice">{indice ?? "—"}</b>
            {avant.length > 0 && <span className="pc-tele-etiquette__avant">avant{"\u00a0"}: {avant.join(", ")}</span>}
          </li>
        );
      })}
    </ul>
  );
}

// ---------- Téléphone ----------

type VueTel<E> = Extract<VueTelephonePassagerClandestin, { etape: E }>;

function Telephone({ vue, etat, joueur, maintenant, envoyer }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephonePassagerClandestin>(vue, ["intro", "indices", "vote", "revelation", "chance", "bilan", "resultats"]);
  const nom = (id: string) => pseudo(etat, id);

  if (!v || v.etape === "intro") {
    return (
      <EcranCentre variante="intro" joueur={joueur} titre="Passager clandestin" note="Regarde la télé">
        {v?.etape === "intro" ? v.regle : null}
      </EcranCentre>
    );
  }

  if (v.etape === "resultats") {
    return (
      <EcranCentre surtitre="Ton rang" geant={v.rang} note={v.issue.departage}>
        <b>{pts(v.score)}</b> en tout
      </EcranCentre>
    );
  }

  /** Rappel de son rôle, en haut de chaque écran de jeu. */
  const monRole = v.role === "passager" ? "Tu es le passager clandestin" : `Ton mot\u00a0: ${(v.mot ?? "").toUpperCase()}`;

  const attente = <BandeauTour variante="attente" moi={false} />;

  if (v.etape === "bilan") {
    return (
      <>
        {attente}
        <EcranCentre surtitre="Le mot était" geant={v.motSecret.toUpperCase()} note={v.essai ? "C’était un essai\u00a0: rien ne compte." : `${v.gain > 0 ? `+${pts(v.gain)} pour toi, ` : ""}${pts(v.total)} en tout`}>
          {insecables(v.raison)}
        </EcranCentre>
      </>
    );
  }

  if (v.etape === "revelation") {
    const e = v.elimine;
    return (
      <>
        {attente}
        <EcranCentre surtitre={monRole} geant={e ? nom(e.joueurId) : "Personne"} note="Regarde la télé">
          {e ? (e.joueurId === joueur.id ? "Tu descends de la navette." : e.role === "passager" ? "C’était le passager clandestin\u00a0!" : "Il faisait partie de l’équipage.") : v.egalite ? "Égalité\u00a0: personne ne descend." : "Personne n’a voté."}
        </EcranCentre>
      </>
    );
  }

  if (v.etape === "chance") {
    if (v.moi) return <TelephoneChance key={v.numero} v={v} maintenant={maintenant} envoyer={envoyer} joueur={joueur} />;
    return (
      <>
        <BandeauTour joueur={trouver(etat, v.passager)} moi={false} />
        <EcranCentre surtitre="Dernière chance" geant={nom(v.passager)} note="Regarde la télé">
          cherche ton mot. S’il le trouve, il gagne la traversée.
        </EcranCentre>
      </>
    );
  }

  if (!v.enJeu) {
    return (
      <>
        {attente}
        <EcranCentre surtitre={monRole} geant="Descendu" note="Regarde la télé">
          Tu es descendu de la navette. Suis la fin de la traversée à la télé.
        </EcranCentre>
      </>
    );
  }

  if (v.etape === "indices") return <TelephoneIndice key={v.numero} v={v} monRole={monRole} maintenant={maintenant} envoyer={envoyer} joueur={joueur} />;
  return <TelephoneVote key={`${v.numero}-${v.second}`} v={v} monRole={monRole} nom={nom} maintenant={maintenant} envoyer={envoyer} />;
}

type PropsSaisie = Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer" | "joueur">;

function TelephoneIndice({ v, monRole, maintenant, envoyer, joueur }: { v: VueTel<"indices">; monRole: string } & PropsSaisie) {
  const [saisie, setSaisie] = useState("");
  const [envoye, noterEnvoi] = useEnvoi(v.monIndice);
  const mot = saisie.trim();
  const valide = mot.length > 0 && !/\s/.test(mot);

  if (envoye !== null) {
    return (
      <>
        <BandeauTour variante="tous" moi={false} />
        <EcranCentre variante="envoye" joueur={joueur} surtitre={monRole} geant={envoye}>
          Indice envoyé. Regarde la télé.
        </EcranCentre>
      </>
    );
  }
  const valider = () => {
    if (!valide) return;
    const message: MessagePassagerClandestin = { numero: v.numero, indice: mot };
    envoyer(message);
    noterEnvoi(mot);
  };
  return (
    <>
    <BandeauTour variante="tous" moi consigne="Ton indice" />
    <Gabarit
      consigne={
        <>
          <b>{monRole}.</b> {v.role === "passager" ? "Tu n’as pas le mot\u00a0: bluffe avec un indice." : "Donne un indice d’un seul mot."}
        </>
      }
      minuteur={<Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}
    >
      <Champ
        etiquette="Ton indice (un seul mot)"
        valeur={saisie}
        surChange={setSaisie}
        surValide={valider}
        maxLength={PC_MOT_MAX}
        aide={v.idees.length > 0 ? `Idées\u00a0: ${v.idees.join(", ")}` : undefined}
        action={
          <Bouton taille="moyen" disabled={!valide} onClick={valider}>
            Envoyer
          </Bouton>
        }
      />
    </Gabarit>
    </>
  );
}

function TelephoneVote({ v, monRole, nom, maintenant, envoyer }: { v: VueTel<"vote">; monRole: string; nom: (id: string) => string } & Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer">) {
  const [choisi, noterChoix] = useEnvoi(v.monVote);
  const voter = (cible: string) => {
    if (cible === choisi) return;
    const message: MessagePassagerClandestin = { numero: v.numero, vote: cible };
    envoyer(message);
    noterChoix(cible);
  };
  const consigne = v.second ? "Égalité\u00a0: revote entre eux." : v.role === "passager" ? "Vote contre un équipier, sans te trahir." : "Qui est le passager clandestin\u00a0?";
  return (
    <>
    <BandeauTour variante="tous" moi={choisi === null} consigne={choisi === null ? "Ton vote" : null} />
    <Gabarit
      consigne={
        <>
          <b>{consigne}</b> {monRole}.
        </>
      }
      minuteur={<Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}
      bas={<p className="pc-tel-note">{choisi ? "Tu peux changer d’avis jusqu’à la fin." : "Touche un joueur pour voter."}</p>}
    >
      <div className={`pc-tel-votes${v.candidats.length > 4 ? " pc-tel-votes--deux" : ""}`}>
        {v.candidats.map((c) => (
          <Ligne key={c.joueurId} titre={nom(c.joueurId)} detail={c.indice ?? "pas d’indice"} surAppui={() => voter(c.joueurId)} choisie={choisi === c.joueurId} fin={choisi === c.joueurId ? "ton vote" : undefined} />
        ))}
      </div>
    </Gabarit>
    </>
  );
}

function TelephoneChance({ v, maintenant, envoyer, joueur }: { v: VueTel<"chance"> } & PropsSaisie) {
  const [saisie, setSaisie] = useState("");
  const [envoye, noterEnvoi] = useEnvoi(v.maProposition);
  const mot = saisie.trim();
  if (envoye !== null) {
    return (
      <>
        <BandeauTour variante="attente" moi={false} />
        <EcranCentre variante="envoye" joueur={joueur} geant={envoye}>
          Mot envoyé. Regarde la télé.
        </EcranCentre>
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
    <BandeauTour joueur={joueur} moi consigne="Dernière chance" />
    <Gabarit consigne={<><b>Dernière chance{"\u00a0"}!</b> Devine le mot de l’équipage pour gagner.</>} minuteur={<Minuteur discret finA={v.finA} dureeMs={v.dureeMs} maintenant={maintenant} />}>
      <Champ
        etiquette="Le mot de l’équipage"
        valeur={saisie}
        surChange={setSaisie}
        surValide={valider}
        maxLength={PC_MOT_MAX}
        action={
          <Bouton taille="moyen" disabled={mot.length === 0} onClick={valider}>
            Deviner
          </Bouton>
        }
      />
    </Gabarit>
    </>
  );
}

export const passagerClandestin: ModuleMiniJeu = { Tele, Telephone };

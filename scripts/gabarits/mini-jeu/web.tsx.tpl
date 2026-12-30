"use client";

// Créé par « npm run nouveau-mini-jeu » : écrans web du mini-jeu « __NOM__ » (Télé et téléphone).
// Le serveur décide de tout : on affiche la dernière `vue` reçue et on envoie des messages.
// Types de la vue et des messages : @blink/shared (mini-jeux/__ID__.ts). Guide : docs/ajouter-un-mini-jeu.md.
//
// Interface : la bibliothèque partagée, src/composants. La règle, dans l’ordre :
//   1. chercher : npm run composants -- --chercher <mot>, puis src/composants/REGISTRE.md ;
//   2. il existe : l’importer ; il manque peu de chose : l’améliorer ou lui ajouter une variante, dans la bibliothèque ;
//   3. rien ne convient : npm run composants -- --nouveau <nom-en-kebab>.
// Ici, seulement le dessin propre à ce jeu (son .css : jetons de src/styles/tokens.css, transform et opacity).
//
// Un écran dit une seule chose, en grand. Ce que le dessin ou l’autre écran montre déjà passe en `sr-only` : les lecteurs
// d’écran et les essais le lisent encore. Les pions jouent la scène : où regardent-ils, que ressentent-ils ?

import { Fragment, useState } from "react";
import {
  __UPPER___MAX,
  __UPPER___MIN,
  type Message__PASCAL__,
  type Tour__PASCAL__,
  type VueTele__PASCAL__,
  type VueTelephone__PASCAL__,
} from "@blink/shared";
import { BandeauTour, BlocTitre, Bouton, Champ, Classement, Colline, EcranCentre, Gabarit, Minuteur } from "../../composants";
import { rangOrdinal } from "../../lib/format";
import type { ModuleMiniJeu, PropsMiniJeuTele, PropsMiniJeuTelephone } from "../types";
import { useEnvoi } from "../envoi";
import { lireVue } from "../vue";

/** « Question 2 sur 6 », « Dernière question, points doubles ». L’entraînement n’a qu’une question : pas de numéro. */
const nomQuestion = (v: Tour__PASCAL__) => (v.derniere ? "Dernière question, points doubles" : v.manches > 1 ? `Question\u00a0${v.manche} sur ${v.manches}` : "Question d’essai");
const pts = (n: number) => `${n}\u00a0${n > 1 ? "points" : "point"}`;

// ---------- Télé ----------

function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTele__PASCAL__>(vue, ["intro", "jeu", "revelation", "resultats"]);

  // L’hôte a déjà mis le nom, la règle et l’équipe autour de ce cadre. TODO : une illustration de ton jeu.
  if (!v || v.etape === "intro") return <BlocTitre centre variante="chiffre" titre={<>7 + 12<br />={"\u00a0"}?</>} />;

  if (v.etape === "resultats") {
    return (
      <Classement
        variante="ecran"
        issue={v.issue}
        lignes={v.classement.flatMap((c) => {
          const joueur = etat.joueurs.find((j) => j.id === c.joueurId);
          return joueur ? [{ joueur, valeur: c.score }] : [];
        })}
      />
    );
  }

  // De la question à la réponse, l’équipe reste debout en bas, chacun à sa place, et regarde ce qui change au-dessus d’elle.
  if (v.etape === "jeu") {
    return (
      <>
        <BlocTitre
          centre
          surtitre={
            <>
              {v.manches > 1 && <span aria-hidden="true">{v.manche}/{v.manches}{v.derniere && " ×2"}</span>}
              <span className="sr-only">{nomQuestion(v)}</span>
            </>
          }
          titre="Additionnez"
        />
        {/* Un seul compte à rebours : celui de la question. `discret` : il ne se montre que dans les 10 dernières secondes. */}
        <Minuteur discret finA={v.finA} maintenant={maintenant} />
        <Colline
          // Les joueurs de la vue, pas tous ceux de la partie : un nouveau venu ne joue qu’au mini-jeu suivant.
          joueurs={etat.joueurs.filter((j) => v.repondus.includes(j.id) || v.attendus.includes(j.id))}
          faits={new Set(v.repondus)}
          attente="calcule"
          mots={new Map()}
          vers={0.5}
          // TODO : dessiner ton jeu. Ici, trois nombres par ligne.
          sommet={<BlocTitre centre variante="chiffre" titre={v.nombres.map((n, i) => <Fragment key={i}>{i === 3 && <br />}{i > 0 && "+\u00a0"}{n} </Fragment>)} />}
        />
      </>
    );
  }

  // La réponse s’ouvre en grand, puis chacun réagit, ses points au-dessus de la tête.
  return (
    <>
      <BlocTitre centre titre={v.nombres.join(" + ")} />
      <p className="sr-only">{v.reponses.map((r) => `${etat.joueurs.find((j) => j.id === r.joueurId)?.pseudo}, ${r.valeur ?? "pas de réponse"}`).join(". ")}</p>
      <Colline
        joueurs={etat.joueurs.filter((j) => v.reponses.some((r) => r.joueurId === j.id))}
        faits={new Set(v.reponses.filter((r) => r.points > 0).map((r) => r.joueurId))}
        mots={new Map(v.reponses.filter((r) => r.points > 0).map((r) => [r.joueurId, `+${r.points}`]))}
        regards={new Map(v.reponses.map((r) => [r.joueurId, r.points > 0 ? "clin" : "decu"]))}
        sommet={<BlocTitre centre variante="chiffre" titre={v.total} />}
      />
    </>
  );
}

// ---------- Téléphone ----------

function Telephone({ vue, maintenant, envoyer }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephone__PASCAL__>(vue, ["intro", "saisie", "revelation", "resultats"]);
  if (v?.etape === "saisie") return <TelephoneSaisie key={v.manche} v={v} maintenant={maintenant} envoyer={envoyer} />;

  let ecran = (
    <EcranCentre variante="intro" titre="__NOM__">
      <span className="sr-only">{v?.etape === "intro" && v.regle}</span>
    </EcranCentre>
  );
  if (v?.etape === "revelation") {
    const gagne = v.points > 0;
    ecran = (
      <EcranCentre
        variante={gagne ? "envoye" : "resultat"}
        regard={gagne ? "clin" : "decu"}
        surtitre={gagne ? null : "Il fallait trouver"}
        geant={gagne ? `+${v.points}` : v.total}
        note={`Total\u00a0: ${pts(v.score)}`}
      >
        {v.ecart === null ? "Tu n’as pas répondu." : v.ecart === 0 ? <b>Juste{"\u00a0"}!</b> : `Écart de ${v.ecart}`}
      </EcranCentre>
    );
  }
  if (v?.etape === "resultats") {
    ecran = (
      <EcranCentre variante={v.rang === 1 ? "envoye" : "resultat"} regard={v.rang === 1 ? "clin" : "haut"} surtitre={<span className="sr-only">Ton rang</span>} geant={rangOrdinal(v.rang)} note={v.issue.gagnant ? null : v.issue.departage}>
        <b>{pts(v.score)}</b>
      </EcranCentre>
    );
  }
  // À qui de jouer : toujours dit, tout en haut du téléphone (variante `tour` si c’est chacun le sien).
  return <><BandeauTour variante="attente" moi={false} consigne="Regarde la télé" />{ecran}</>;
}

// TODO : remplacer la saisie par l’interaction de ton jeu (Choix, plusieurs Bouton, un dessin tactile…).
function TelephoneSaisie({ v, maintenant, envoyer }: { v: Extract<VueTelephone__PASCAL__, { etape: "saisie" }> } & Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer">) {
  const [saisie, setSaisie] = useState("");
  const [valeurEnvoyee, noterEnvoi] = useEnvoi(v.valeurEnvoyee);

  const nombre = Number(saisie);
  const min = Math.max(v.min, __UPPER___MIN);
  const max = Math.min(v.max, __UPPER___MAX);
  const valide = saisie !== "" && Number.isInteger(nombre) && nombre >= min && nombre <= max;

  const valider = () => {
    if (!valide || valeurEnvoyee !== null) return;
    const message: Message__PASCAL__ = { manche: v.manche, valeur: nombre };
    envoyer(message);
    noterEnvoi(nombre);
  };

  if (valeurEnvoyee !== null) {
    return (
      <>
        <BandeauTour variante="tous" moi={false} />
        <EcranCentre variante="envoye" coche geant={valeurEnvoyee}><span className="sr-only">Réponse envoyée.</span></EcranCentre>
      </>
    );
  }

  return (
    <>
      <BandeauTour variante="tous" moi />
      <Gabarit
        variante="clavier"
        consigne={<><b>Additionne les nombres de la télé</b><span className="sr-only">. {nomQuestion(v)}.</span></>}
        minuteur={<Minuteur discret finA={v.finA} maintenant={maintenant} />}
        bas={<Bouton large disabled={!valide} onClick={valider}>Envoyer</Bouton>}
      >
        <Champ variante="nombre" etiquette={`Ton total (${min} à ${max})`} etiquetteMasquee valeur={saisie} surChange={setSaisie} surValide={valider} maxLength={3} />
      </Gabarit>
    </>
  );
}

// `sol` : sa couleur à la télé (ciel, menthe, peche, rose, lilas). Chargé en différé, le jeu la donne dans le registre (README.md).
export const __CAMEL__: ModuleMiniJeu = { Tele, Telephone, sol: "menthe" };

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

import { Fragment, useState } from "react";
import {
  __UPPER___MAX,
  __UPPER___MIN,
  type Message__PASCAL__,
  type Tour__PASCAL__,
  type VueTele__PASCAL__,
  type VueTelephone__PASCAL__,
} from "@blink/shared";
import { BandeauTour, BlocTitre, Bouton, Champ, Classement, Colonnes, EcranCentre, Gabarit, ListeJoueurs, Minuteur } from "../../composants";
import type { ModuleMiniJeu, PropsMiniJeuTele, PropsMiniJeuTelephone } from "../types";
import { useEnvoi } from "../envoi";
import { lireVue } from "../vue";

/** « Question 2 sur 6 », « Dernière question, points doubles ». L’entraînement n’a qu’une question : pas de numéro. */
const nomQuestion = (v: Tour__PASCAL__) => (v.derniere ? "Dernière question, points doubles" : v.manches > 1 ? `Question\u00a0${v.manche} sur ${v.manches}` : "Question d’essai");
const pts = (n: number) => `${n}\u00a0${n > 1 ? "points" : "point"}`;

// ---------- Télé ----------

function Tele({ vue, etat, maintenant }: PropsMiniJeuTele) {
  const v = lireVue<VueTele__PASCAL__>(vue, ["intro", "jeu", "revelation", "resultats"]);

  // L’hôte affiche déjà le nom et la règle à côté de ce cadre. TODO : une illustration de ton jeu.
  if (!v || v.etape === "intro") return <BlocTitre centre variante="chiffre" surtitre="Combien font" titre={"7 + 12\u00a0?"} />;

  // TODO : dessiner ton jeu. Un seul compte à rebours : celui de la question.
  if (v.etape === "jeu") {
    // Une ligne par nombre, comme une addition posée.
    const calcul = v.nombres.map((n, i) => <Fragment key={i}>{i > 0 && <><br />+ </>}{n}</Fragment>);
    return (
      <Colonnes
        // À qui de jouer : toujours dit, télé et téléphone, du début à la fin du jeu (variante « tour » si c’est chacun le sien).
        gauche={
          <>
            <BandeauTour variante="tous" repondu={v.repondus.length} attendus={v.repondus.length + v.attendus.length} />
            <BlocTitre variante="chiffre" surtitre={nomQuestion(v)} titre={calcul} />
            {/* `discret` : le temps ne se montre que dans les 10 dernières secondes. */}
            <Minuteur discret finA={v.finA} maintenant={maintenant} />
          </>
        }
        droite={
          <ListeJoueurs
            etiquette="Réponses"
            // Les joueurs de la vue, pas tous ceux de la partie : un nouveau venu ne joue qu’au mini-jeu suivant.
            lignes={etat.joueurs.filter((j) => v.repondus.includes(j.id) || v.attendus.includes(j.id)).map((joueur) => {
              const repondu = v.repondus.includes(joueur.id);
              return { joueur, statut: repondu ? "a répondu" : "calcule", accent: repondu ? "fait" : "aucun" };
            })}
          />
        }
      />
    );
  }

  if (v.etape === "revelation") {
    return (
      <Colonnes
        variante="etroite"
        gauche={<BlocTitre variante="chiffre" surtitre={v.nombres.join(" + ")} titre={v.total} />}
        droite={
          <ListeJoueurs
            etiquette="Points de la question"
            lignes={v.reponses.flatMap((r) => {
              const joueur = etat.joueurs.find((j) => j.id === r.joueurId);
              const statut = r.valeur === null ? "pas de réponse" : `${r.valeur}${r.ecart ? ` (écart ${r.ecart})` : " (juste)"}`;
              return joueur ? [{ joueur, statut, valeur: r.points > 0 ? `+${r.points}` : undefined }] : [];
            })}
          />
        }
      />
    );
  }

  return (
    <Classement
      variante="ecran"
      issue={v.issue}
      lignes={v.classement.flatMap((c) => {
        const joueur = etat.joueurs.find((j) => j.id === c.joueurId);
        return joueur ? [{ joueur, valeur: pts(c.score) }] : [];
      })}
    />
  );
}

// ---------- Téléphone ----------

function Telephone({ vue, maintenant, envoyer, joueur }: PropsMiniJeuTelephone) {
  const v = lireVue<VueTelephone__PASCAL__>(vue, ["intro", "saisie", "revelation", "resultats"]);

  if (!v || v.etape === "intro") {
    return (
      <EcranCentre variante="intro" joueur={joueur} titre="__NOM__" note="Regarde la télé">
        {v?.etape === "intro" ? v.regle : null}
      </EcranCentre>
    );
  }

  if (v.etape === "revelation") {
    return (
      <EcranCentre surtitre={nomQuestion(v)} geant={v.total} note={`${pts(v.score)} en tout`}>
        {v.ecart === null ? "Tu n’as pas répondu." : `${v.ecart === 0 ? "Juste" : `Écart ${v.ecart}`}, ${v.points > 0 ? `+${pts(v.points)}` : "rien marqué"}.`}
      </EcranCentre>
    );
  }

  if (v.etape === "resultats") {
    return (
      <EcranCentre surtitre="Ton rang" geant={v.rang} note={v.issue.gagnant ? null : v.issue.departage}>
        <b>{pts(v.score)}</b> en tout
      </EcranCentre>
    );
  }

  return <TelephoneSaisie key={v.manche} v={v} maintenant={maintenant} envoyer={envoyer} joueur={joueur} />;
}

// TODO : remplacer la saisie par l’interaction de ton jeu (Choix, plusieurs Bouton, un dessin tactile…).
function TelephoneSaisie({ v, maintenant, envoyer, joueur }: { v: Extract<VueTelephone__PASCAL__, { etape: "saisie" }> } & Pick<PropsMiniJeuTelephone, "maintenant" | "envoyer" | "joueur">) {
  const [saisie, setSaisie] = useState("");
  const [valeurEnvoyee, noterEnvoi] = useEnvoi(v.valeurEnvoyee);

  const envoye = valeurEnvoyee !== null;
  const nombre = Number(saisie);
  const min = Math.max(v.min, __UPPER___MIN);
  const max = Math.min(v.max, __UPPER___MAX);
  const valide = saisie !== "" && Number.isInteger(nombre) && nombre >= min && nombre <= max;

  const valider = () => {
    if (!valide || envoye) return;
    const message: Message__PASCAL__ = { manche: v.manche, valeur: nombre };
    envoyer(message);
    noterEnvoi(nombre);
  };

  return (
    <Gabarit
      consigne={<><BandeauTour variante="tous" moi={!envoye} consigne={envoye ? undefined : "Additionne les nombres de la télé."} />{nomQuestion(v)}</>}
      minuteur={<Minuteur discret finA={v.finA} maintenant={maintenant} />}
      bas={
        <Bouton large etat={envoye ? "fait" : "repos"} disabled={!valide} onClick={valider}>
          {envoye ? "Envoyé" : "Envoyer"}
        </Bouton>
      }
    >
      {envoye ? (
        <EcranCentre variante="envoye" joueur={joueur} geant={valeurEnvoyee}>
          Réponse envoyée. Regarde la télé.
        </EcranCentre>
      ) : (
        <Champ variante="nombre" etiquette={`Ton total (${min} à ${max})`} valeur={saisie} surChange={setSaisie} surValide={valider} maxLength={3} />
      )}
    </Gabarit>
  );
}

export const __CAMEL__: ModuleMiniJeu = { Tele, Telephone };

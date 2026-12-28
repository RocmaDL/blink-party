"use client";

import { useMemo, useState } from "react";
import { ASTRES, COULEURS, COULEUR_PAR_DEFAUT, type Astre, type Couleur, type EtatPrive, type EtatPublic } from "@blink/shared";
import { Bouton, Champ } from "../composants";
import { Pion } from "../da";
import { NOM_ASTRE, NOM_COULEUR } from "../lib/libelles";
import { styleJoueur, vibrer } from "./commun";

const PSEUDO_MAX_TEL = 12;

/** Profil en un geste : pseudo, astre, couleur, un seul bouton. */
export function Profil({
  etat,
  prive,
  envoyer,
  moi,
  titre = "Ton profil",
  bouton = "Embarquer",
  surValide,
}: {
  etat: EtatPublic;
  prive: EtatPrive;
  envoyer: (profil: { pseudo: string; astre: Astre; couleur: Couleur }) => void;
  moi?: { astre: Astre; couleur: Couleur; pseudo: string } | null;
  titre?: string;
  bouton?: string;
  surValide?: () => void;
}) {
  const pris = useMemo(() => {
    const parAstre = new Map<Astre, string>();
    etat.joueurs.forEach((j) => {
      if (j.id !== prive.joueurId) parAstre.set(j.astre, j.pseudo);
    });
    prive.astresPris.forEach((a) => {
      if (!parAstre.has(a) && a !== moi?.astre) parAstre.set(a, "pris");
    });
    const couleurs = new Set<Couleur>(prive.couleursPrises.filter((c) => c !== moi?.couleur));
    etat.joueurs.forEach((j) => {
      if (j.id !== prive.joueurId) couleurs.add(j.couleur);
    });
    return { parAstre, couleurs };
  }, [etat.joueurs, prive, moi]);

  const depart = useMemo(() => {
    const base = moi ?? prive.profilPropose;
    const libreA = (a: Astre) => !pris.parAstre.has(a);
    const libreC = (c: Couleur) => !pris.couleurs.has(c);
    let astre: Astre = base?.astre ?? ASTRES.find(libreA) ?? ASTRES[0];
    if (!libreA(astre)) astre = ASTRES.find(libreA) ?? astre;
    let couleur: Couleur = base?.couleur ?? COULEUR_PAR_DEFAUT[astre];
    if (!libreC(couleur)) {
      const defaut = COULEUR_PAR_DEFAUT[astre];
      couleur = libreC(defaut) ? defaut : ((Object.keys(COULEURS) as Couleur[]).find(libreC) ?? couleur);
    }
    return { pseudo: base?.pseudo ?? "", astre, couleur };
  }, [moi, prive.profilPropose, pris]);

  const [pseudo, setPseudo] = useState(depart.pseudo.slice(0, PSEUDO_MAX_TEL));
  const [astre, setAstre] = useState<Astre>(depart.astre);
  const [couleur, setCouleur] = useState<Couleur>(depart.couleur);
  const [envoye, setEnvoye] = useState(false);

  const propre = pseudo.trim();
  const valide = propre.length >= 1;

  const valider = () => {
    if (!valide) return;
    setEnvoye(true);
    envoyer({ pseudo: propre, astre, couleur });
    surValide?.();
    setTimeout(() => setEnvoye(false), 1500);
  };

  return (
    <div className="tel__corps profil" style={styleJoueur(couleur)}>
      <div className="action__question profil__haut">
        <h1>{titre}</h1>
        <div className="profil__identite">
          <Pion astre={astre} couleur={couleur} taille={72} />
          <Champ
            id="pseudo"
            // Un outil de navigateur peut injecter un attribut sur le champ avant l’hydratation.
            suppressHydrationWarning
            etiquette="Ton pseudo"
            etiquetteMasquee
            placeholder="Ton pseudo"
            valeur={pseudo}
            surChange={setPseudo}
            // La touche du clavier le referme : le joueur retrouve son astre, sa couleur et « Embarquer ».
            surValide={() => (document.activeElement as HTMLElement | null)?.blur()}
            maxLength={PSEUDO_MAX_TEL}
            autoCapitalize="words"
            enterKeyHint="done"
          />
        </div>
      </div>

      <div className="astres" role="group" aria-label="Choisis ton astre">
        {ASTRES.map((a) => {
          const par = pris.parAstre.get(a);
          return (
            <button
              key={a}
              type="button"
              className="astre"
              aria-pressed={astre === a}
              disabled={!!par}
              aria-label={par ? `${NOM_ASTRE[a]}, pris par ${par}` : NOM_ASTRE[a]}
              onClick={() => { vibrer(10); setAstre(a); }}
            >
              <Pion astre={a} couleur={couleur} taille={44} vivant={false} estompe={!!par} />
              <small>{par ?? NOM_ASTRE[a]}</small>
            </button>
          );
        })}
      </div>

      <div className="couleurs" role="group" aria-label="Choisis ta couleur">
        {(Object.keys(COULEURS) as Couleur[]).map((c) => (
          <button
            key={c}
            type="button"
            className="pastille-c"
            style={{ ["--teinte" as string]: `var(--j-${c})` }}
            aria-pressed={couleur === c}
            disabled={pris.couleurs.has(c)}
            aria-label={pris.couleurs.has(c) ? `${NOM_COULEUR[c]}, prise` : NOM_COULEUR[c]}
            onClick={() => { vibrer(10); setCouleur(c); }}
          />
        ))}
      </div>

      <div className="profil__bas">
        <Bouton large etat={envoye ? "attente" : "repos"} disabled={!valide} onClick={valider}>{bouton}</Bouton>
      </div>
    </div>
  );
}

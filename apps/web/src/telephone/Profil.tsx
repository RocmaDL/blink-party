"use client";

// Choisir son personnage : on le voit en grand, comme on l’aura toute la soirée. Un pseudo, un astre, une couleur, un bouton.

import { useEffect, useMemo, useState } from "react";
import { ASTRES, COULEURS, COULEUR_PAR_DEFAUT, type Astre, type Couleur, type EtatPrive, type EtatPublic } from "@blink/shared";
import { Bouton, Champ, Icone, PionJoueur } from "../composants";
import { NOM_ASTRE, NOM_COULEUR } from "../lib/libelles";
import { styleJoueur, vibrer } from "./commun";

const PSEUDO_MAX_TEL = 12;
const LISTE_COULEURS = Object.keys(COULEURS) as Couleur[];
/** Le temps de son clin d’œil, saut compris. */
const CLIN_MS = 900;

/** La barre du navigateur suit la couleur qu’on essaie : le haut de l’écran est d’un seul tenant. */
function useBarre(couleur: Couleur, aBord: boolean) {
  useEffect(() => {
    const barre = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const ecran = document.querySelector(".profil");
    if (!barre || !ecran) return;
    const avant = barre.content;
    const page = ecran.closest(".bp-tel");
    barre.content = getComputedStyle(ecran).backgroundColor;
    return () => {
      // Déjà à bord, sa couleur a pu changer entre-temps : on relit celle de la page.
      barre.content = aBord && page ? getComputedStyle(page).backgroundColor : avant;
    };
  }, [couleur, aBord]);
}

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
    const astres = new Map<Astre, { pseudo: string; couleur: Couleur }>();
    const couleurs = new Set<Couleur>(prive.couleursPrises.filter((c) => c !== moi?.couleur));
    etat.joueurs.forEach((j) => {
      if (j.id === prive.joueurId) return;
      astres.set(j.astre, j);
      couleurs.add(j.couleur);
    });
    prive.astresPris.forEach((a) => {
      if (!astres.has(a) && a !== moi?.astre) astres.set(a, { pseudo: "pris", couleur: COULEUR_PAR_DEFAUT[a] });
    });
    return { astres, couleurs };
  }, [etat.joueurs, prive, moi]);

  const base = moi ?? prive.profilPropose;
  const [pseudo, setPseudo] = useState((base?.pseudo ?? "").slice(0, PSEUDO_MAX_TEL));
  const [astreVoulu, setAstre] = useState<Astre>(base?.astre ?? ASTRES[0]);
  // Chaque astre arrive avec sa couleur. Qui en a choisi une autre la garde en changeant d’astre.
  const [couleurVoulue, setCouleur] = useState<Couleur | null>(base && base.couleur !== COULEUR_PAR_DEFAUT[base.astre] ? base.couleur : null);
  const [clin, setClin] = useState(false);
  const [envoye, setEnvoye] = useState(false);

  // Pris par un autre pendant qu’on hésitait : on passe au premier libre.
  const astre = pris.astres.has(astreVoulu) ? (ASTRES.find((a) => !pris.astres.has(a)) ?? astreVoulu) : astreVoulu;
  const couleurDe = (a: Astre): Couleur => [...(couleurVoulue ? [couleurVoulue] : []), COULEUR_PAR_DEFAUT[a], ...LISTE_COULEURS].find((c) => !pris.couleurs.has(c)) ?? COULEUR_PAR_DEFAUT[a];
  const couleur = couleurDe(astre);
  useBarre(couleur, !!moi);

  useEffect(() => {
    if (!clin) return;
    const t = setTimeout(() => setClin(false), CLIN_MS);
    return () => clearTimeout(t);
  }, [clin, astre, couleur]);

  const choisir = (faire: () => void) => {
    vibrer(10);
    setClin(true);
    faire();
  };

  const propre = pseudo.trim();
  const valider = () => {
    if (!propre) return;
    setEnvoye(true);
    setClin(true);
    envoyer({ pseudo: propre, astre, couleur });
    surValide?.();
    setTimeout(() => setEnvoye(false), 1500);
  };

  return (
    <div className="tel__corps profil" style={styleJoueur(couleur)}>
      <h1 className="sr-only">{titre}</h1>
      {/* `key` : un autre astre, il saute à sa place. */}
      <span key={astre} className="profil__pion" aria-hidden="true"><PionJoueur joueur={{ pseudo: propre, astre, couleur }} regard={clin ? "clin" : "bas"} /></span>

      <div className="bp-tel-feuille bp-papier profil__feuille">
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

        <div className="astres" role="group" aria-label="Choisis ton astre">
          {ASTRES.map((a, i) => {
            const par = pris.astres.get(a);
            return (
              <button
                key={a}
                type="button"
                className="astre"
                style={styleJoueur(couleurDe(a))}
                aria-pressed={astre === a}
                disabled={!!par}
                aria-label={par ? `${NOM_ASTRE[a]}, pris par ${par.pseudo}` : NOM_ASTRE[a]}
                onClick={() => choisir(() => setAstre(a))}
              >
                <PionJoueur joueur={{ pseudo: "", astre: a, couleur: par?.couleur ?? couleurDe(a), connecte: !par }} delai={(i * 0.37) % 1} />
                {par && <small>{par.pseudo}</small>}
                {astre === a && <Icone nom="coche" />}
              </button>
            );
          })}
        </div>

        <div className="couleurs" role="group" aria-label="Choisis ta couleur">
          {LISTE_COULEURS.map((c) => (
            <button
              key={c}
              type="button"
              className="couleur"
              style={styleJoueur(c)}
              aria-pressed={couleur === c}
              disabled={pris.couleurs.has(c)}
              aria-label={pris.couleurs.has(c) ? `${NOM_COULEUR[c]}, prise` : NOM_COULEUR[c]}
              onClick={() => choisir(() => setCouleur(c))}
            >
              {couleur === c && <Icone nom="coche" />}
            </button>
          ))}
        </div>

        <Bouton large etat={envoye ? "attente" : "repos"} disabled={!propre} onClick={valider}>{bouton}</Bouton>
      </div>
    </div>
  );
}

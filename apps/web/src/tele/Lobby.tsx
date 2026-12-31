"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { JOUEURS_MIN, type EtatPublic, type JoueurPublic } from "@blink/shared";
import { PionJoueur } from "../composants";
import { Blink, Casquette, coiffe, Logo } from "../da";
import { ligneEtatLobby, morceauxReglagesLobby } from "../lib/lobby";
import { nomDuChoix } from "../lib/plateaux";
import { jouerSon } from "../lib/sons";
import { useQrSvg } from "../lib/use-qr";

/** Un joueur qui embarque prend la carte d’état pour lui seul, puis elle redit ce qu’on attend. */
const ARRIVEE_MS = 1900;

function useArrivant(joueurs: readonly JoueurPublic[]): JoueurPublic | undefined {
  const [suivi, setSuivi] = useState({ joueurs, id: undefined as string | undefined });
  if (suivi.joueurs !== joueurs) {
    const nouveau = joueurs.find((j) => !suivi.joueurs.some((k) => k.id === j.id));
    setSuivi({ joueurs, id: nouveau?.id ?? suivi.id });
  }
  useEffect(() => {
    if (suivi.id === undefined) return;
    jouerSon("rejoindre");
    const t = setTimeout(() => setSuivi((s) => ({ ...s, id: undefined })), ARRIVEE_MS);
    return () => clearTimeout(t);
  }, [suivi.id]);
  return joueurs.find((j) => j.id === suivi.id);
}

export function Lobby({ etat, urlPublique, godotPret }: { etat: EtatPublic; urlPublique: string; godotPret: boolean }) {
  const base = urlPublique.replace(/\/$/, "");
  const adresse = `${base.replace(/^https?:\/\//, "")}/j`;
  const qr = useQrSvg(`${base}/j/${etat.code}`);
  // Comme le serveur (participantsPrevus) : les joueurs en orbite ne comptent pas.
  const aBord = etat.joueurs.filter((j) => j.estBot || j.connecte);
  const capitaine = etat.joueurs.find((j) => j.id === etat.capitaineId);
  const arrivant = useArrivant(etat.joueurs);
  const vedette = arrivant ?? (aBord.length >= JOUEURS_MIN ? capitaine : undefined);
  const reglages = morceauxReglagesLobby(etat.reglages.dureeMinutes, etat.reglages.preset, etat.heureFinEstimee, nomDuChoix(etat.reglages.plateau));

  // Deux lignes : qui, puis quoi.
  const ligne = ligneEtatLobby(aBord.length, capitaine?.pseudo ?? null);
  const coupe = Math.max(ligne.lastIndexOf(" pour "), ligne.lastIndexOf(" peut "));

  return (
    <div className={godotPret ? "tele-ecran lobby" : "tele-ecran tele-ecran--sol lobby"} data-sol="ciel">
      {!godotPret && <div className="bp-fond" aria-hidden="true"><i /><i /></div>}
      <section className="lobby__carte" aria-label="Rejoindre la partie">
        <Logo variante="horizontal" largeur={440} />
        <h1 className="sr-only">Scannez pour embarquer</h1>
        {qr ? (
          <div className="lobby__qr" role="img" aria-label={`QR code pour rejoindre la partie ${etat.code}`} dangerouslySetInnerHTML={{ __html: qr }} />
        ) : (
          <div className="lobby__qr" aria-hidden="true" />
        )}
        <p className="lobby__ou">ou<span className="sr-only"> dans votre navigateur{"\u00A0"}:</span></p>
        <p className="lobby__adresse" style={{ "--signes": adresse.length } as CSSProperties}>{adresse}</p>
        <span className="sr-only">puis tapez le code</span>
        <span className="bp-code lobby__code" role="img" aria-label={`Code ${etat.code.split("").join(" ")}`}>{etat.code}</span>
      </section>

      <div className="lobby__etat" role="status">
        <div className="lobby__carton" key={arrivant ? `+${arrivant.id}` : (vedette?.id ?? aBord.length)} style={vedette && ({ background: `var(--j-${vedette.couleur})` })}>
          {/* Sans plateau, les places vides sont déjà dessinées en grand. */}
          {(vedette || godotPret) && (
            <span className={vedette ? "lobby__vedette" : "lobby__places"} aria-hidden="true">
              {vedette
                ? <PionJoueur joueur={vedette} regard={arrivant ? "clin" : "droite"} />
                : Array.from({ length: JOUEURS_MIN }, (_, i) => {
                    const j = aBord[i];
                    return j ? <PionJoueur key={i} joueur={j} regard="droite" delai={i * 0.3} /> : <i key={i} className="lobby__place" />;
                  })}
            </span>
          )}
          <p className="lobby__phrase">
            <b>{arrivant ? arrivant.pseudo : ligne.slice(0, coupe)}</b>{" "}
            <span>{arrivant ? "embarque" : ligne.slice(coupe + 1)}</span>
          </p>
        </div>
      </div>

      <div className="lobby__reglages" role="group" aria-label="Réglages de la partie">
        <span className="sr-only">{reglages.duree} · {reglages.esprit}</span>
        {/* Le plateau choisi par le Capitaine, puis l’heure de fin : chacun cligne quand il change. */}
        {(reglages.plateau !== null || reglages.fin !== null) && (
          <p className="lobby__fin">
            {reglages.plateau !== null && <span className="bp-chiffre" key={reglages.plateau}>{reglages.plateau}</span>}
            {reglages.plateau !== null && reglages.fin !== null && " · "}
            {reglages.fin !== null && <span className="bp-chiffre" key={reglages.fin}>{reglages.fin}</span>}
          </p>
        )}
      </div>

      {!godotPret && (
        <div className="lobby__repli" aria-hidden="true" style={{ "--signes": Math.max(1, ...etat.joueurs.map((j) => j.pseudo.length)) } as CSSProperties}>
          {/* Une seule rangée : il reste tout le ciel. */}
          {etat.joueurs.length < 5 && <span className="lobby__blink"><Blink largeur={380} demo /></span>}
          {/* Les places de ceux qu’on attend encore, au pointillé. */}
          {Array.from({ length: Math.max(0, JOUEURS_MIN - etat.joueurs.length) }, (_, i) => <i key={i} className="lobby__place lobby__repli-joueur" style={{ order: 1 }} />)}
          {etat.joueurs.map((j, i) => (
            <div className="lobby__repli-joueur" key={j.id}>
              <span className="lobby__repli-pion" style={{ "--delai": `${(i * 370) % 900}ms`, ...coiffe(j.astre) } as CSSProperties}>
                <PionJoueur joueur={j} delai={(i * 0.37) % 1} regard={etat.joueurs.length < 5 ? "haut" : undefined} />
                {etat.capitaineId === j.id && <Casquette taille={120} />}
              </span>
              <b className="lobby__repli-nom">{j.pseudo}</b>
            </div>
          ))}
        </div>
      )}

      <ul className="lobby__liste sr-only" aria-label="Joueurs à bord">
        {etat.joueurs.map((joueur) => (
          <li key={joueur.id}>
            {joueur.pseudo}
            {etat.capitaineId === joueur.id ? ", Capitaine" : ""}
            {!joueur.connecte ? ", en orbite" : ""}
          </li>
        ))}
      </ul>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import QRCode from "qrcode";
import type { EtatPublic } from "@blink/shared";
import { Casquette, Logo, Pion } from "../da";
import { jouerSon } from "../lib/sons";
import { ligneEtatLobby, morceauxReglagesLobby } from "../lib/lobby";

function useQrSvg(texte: string): string {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let actif = true;
    QRCode.toString(texte, {
      type: "svg",
      margin: 4,
      errorCorrectionLevel: "M",
      color: { dark: "#000000", light: "#FFFFFF" },
    }).then((resultat) => {
      if (actif) setSvg(resultat);
    }).catch((erreur: unknown) => {
      console.error("Impossible de générer le QR code du lobby.", erreur);
    });
    return () => {
      actif = false;
    };
  }, [texte]);
  return svg;
}

/** Affiche une valeur ; quand elle change, l’ancienne s’efface et la nouvelle rebondit (pas au premier affichage). */
function ValeurAnimee({ texte, classe }: { texte: string; classe?: string }) {
  const [suivi, setSuivi] = useState({ texte, ancien: null as string | null, n: 0 });
  if (suivi.texte !== texte) {
    setSuivi({ texte, ancien: suivi.texte, n: suivi.n + 1 });
  }
  useEffect(() => {
    if (suivi.ancien === null) return;
    const minuteur = setTimeout(() => setSuivi((v) => (v.n === suivi.n ? { ...v, ancien: null } : v)), 700);
    return () => clearTimeout(minuteur);
  }, [suivi.n, suivi.ancien]);
  return (
    <span className={`valeur ${classe ?? ""}`}>
      <span className={suivi.n > 0 ? "valeur__nouvelle valeur__nouvelle--change" : "valeur__nouvelle"} key={`n${suivi.n}`}>{texte}</span>
      {suivi.ancien !== null && (
        <span className="valeur__ancienne" aria-hidden="true" key={`a${suivi.n}`}>{suivi.ancien}</span>
      )}
    </span>
  );
}

export function Lobby({ etat, urlPublique, godotPret }: { etat: EtatPublic; urlPublique: string; godotPret: boolean }) {
  const base = urlPublique.replace(/\/$/, "");
  const lien = `${base}/j/${etat.code}`;
  const adresseCourte = `${urlPublique.replace(/^https?:\/\//, "").replace(/\/$/, "")}/j`;
  const tailleAdresse = 660 / (adresseCourte.length * 0.64);
  const qr = useQrSvg(lien);
  // Comme le serveur (participantsPrevus) : les joueurs en orbite ne comptent pas.
  const nb = etat.joueurs.filter((j) => j.estBot || j.connecte).length;
  const connus = useRef(new Set(etat.joueurs.map((j) => j.id)));

  useEffect(() => {
    const nouveaux = etat.joueurs.filter((j) => !connus.current.has(j.id));
    if (nouveaux.length === 0) return;
    nouveaux.forEach((j) => connus.current.add(j.id));
    nouveaux.forEach(() => jouerSon("rejoindre"));
  }, [etat.joueurs]);

  const reglages = morceauxReglagesLobby(etat.reglages.dureeMinutes, etat.reglages.preset, etat.heureFinEstimee);
  const capitaine = etat.joueurs.find((j) => j.id === etat.capitaineId);

  return (
    <div className="tele-ecran lobby">
      <div className="lobby__gauche">
        <div className="lobby__logo">
          <Logo variante="horizontal" largeur={360} />
        </div>
        <section className="lobby__carte" aria-label="Rejoindre la partie">
          <h1 className="lobby__consigne">Scanne pour embarquer</h1>
          <div className="lobby__qr">
            {qr ? (
              <div
                className="lobby__qr-svg"
                role="img"
                aria-label={`QR code pour rejoindre la partie ${etat.code}`}
                dangerouslySetInnerHTML={{ __html: qr }}
              />
            ) : (
              <div className="lobby__qr-svg" aria-hidden="true" />
            )}
          </div>
          <span className="lobby__code-invite">Sinon, dans ton navigateur :</span>
          <span className="lobby__adresse" style={{ fontSize: `clamp(var(--tv-min), ${tailleAdresse}px, var(--tv-texte))` }}>{adresseCourte}</span>
          <span className="lobby__code-invite">puis tape le code</span>
          <span className="bp-code lobby__code" role="img" aria-label={`Code ${etat.code.split("").join(" ")}`}>{etat.code}</span>
        </section>
      </div>

      <div className="lobby__bandeau">
        <p className="lobby__etat" role="status">{ligneEtatLobby(nb, capitaine?.pseudo ?? null)}</p>
        <div className="lobby__reglages" role="group" aria-label="Réglages de la partie">
          <ValeurAnimee texte={reglages.duree} />
          <span aria-hidden="true"> · </span>
          <ValeurAnimee texte={reglages.esprit} />
          {reglages.fin !== null && (
            <>
              <span aria-hidden="true"> · </span>
              <ValeurAnimee texte={reglages.fin} />
            </>
          )}
        </div>
      </div>

      {!godotPret && (
        <div className="lobby__repli" aria-hidden="true">
          {etat.joueurs.map((joueur) => (
            <div className="lobby__repli-joueur" key={joueur.id}>
              {etat.capitaineId === joueur.id && <Casquette taille={56} />}
              <Pion astre={joueur.astre} couleur={joueur.couleur} taille={120} estompe={!joueur.connecte} />
              <span className="lobby__repli-pseudo" style={{ "--joueur": `var(--j-${joueur.couleur})` } as CSSProperties} title={joueur.pseudo}>{joueur.pseudo}</span>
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

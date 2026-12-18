"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { JOUEURS_MAX, JOUEURS_MIN, type EtatPublic } from "@blink/shared";
import { Casquette, Logo, Pion } from "../da";
import { formaterHeure } from "../lib/format";
import { jouer } from "../lib/son";

function useQr(texte: string): string {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let ok = true;
    QRCode.toDataURL(texte, { margin: 4, width: 420, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#FFFFFF" } })
      .then((u) => ok && setUrl(u))
      .catch(() => ok && setUrl(""));
    return () => {
      ok = false;
    };
  }, [texte]);
  return url;
}

export function Lobby({ etat, urlPublique }: { etat: EtatPublic; urlPublique: string }) {
  const lien = `${urlPublique.replace(/\/$/, "")}/j/${etat.code}`;
  const qr = useQr(lien);
  const adresseCourte = `${urlPublique.replace(/^https?:\/\//, "").replace(/\/$/, "")}/j`;
  const nb = etat.joueurs.length;
  const [arrivees, setArrivees] = useState<Set<string>>(new Set());
  const connus = useRef(new Set(etat.joueurs.map((j) => j.id)));

  useEffect(() => {
    const neufs = etat.joueurs.filter((j) => !connus.current.has(j.id)).map((j) => j.id);
    if (neufs.length === 0) return;
    neufs.forEach((id) => connus.current.add(id));
    setArrivees((s) => new Set([...s, ...neufs]));
    jouer("arrivee");
  }, [etat.joueurs, nb]);

  const places = Array.from({ length: JOUEURS_MAX }, (_, i) => etat.joueurs[i] ?? null);
  const libres = JOUEURS_MAX - nb;
  const { dureeMinutes, toursTotal } = etat.reglages;
  const competition = etat.reglages.preset === "competition";

  return (
    <div className="tele-ecran lobby">
      <div className="lobby__gauche">
        <div className="lobby__logo">
          <Logo variante="empile" largeur={250} />
          <h1 className="t-titre" style={{ maxWidth: 780 }}>Scanne pour embarquer</h1>
        </div>
        <div className="lobby__invite">
          <div className="lobby__qr">
            {qr ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt={`QR code pour rejoindre la partie ${etat.code}`} width={420} height={420} />
            ) : (
              <div style={{ width: 420, height: 420 }} />
            )}
          </div>
          <div className="lobby__code">
            <span className="t-consigne t-doux">ou tape ce code</span>
            <span className="bp-code" aria-label={`Code ${etat.code.split("").join(" ")}`}>{etat.code}</span>
            <span className="t-consigne t-doux" style={{ marginTop: 10 }}>sur</span>
            <span className="lobby__adresse">{adresseCourte}</span>
          </div>
        </div>
      </div>

      <section className="lobby__liste" aria-label="Joueurs à bord">
        <h2>
          À bord <span>{nb}{" "}sur{" "}{JOUEURS_MAX}</span>
        </h2>
        {places.map((j, i) =>
          j ? (
            <div key={j.id} className={`place ${arrivees.has(j.id) ? "place--arrivee" : ""}`}>
              <Pion astre={j.astre} couleur={j.couleur} taille={72} delai={(i * 0.37) % 1} estompe={!j.connecte} />
              <span className="place__nom">{j.pseudo}</span>
              <span style={{ display: "flex", gap: 12, alignItems: "center" }}>
                {j.estBot && <span className="badge-bot">bot</span>}
                {etat.capitaineId === j.id && <Casquette taille={56} />}
              </span>
            </div>
          ) : (
            <div key={`libre-${i}`} className="place place--libre">
              <span className="place__rond">{i + 1}</span>
              <span className="place__nom">place libre</span>
              <span />
            </div>
          ),
        )}
      </section>

      <div className="lobby__bas">
        <div className="lobby__duree">
          <span className="t-pastille">
            {dureeMinutes}{" "}min · {toursTotal}{" "}tours
            {etat.heureFinEstimee ? ` · fin vers ${formaterHeure(etat.heureFinEstimee)}` : ""}
          </span>
          <span className="t-pastille" data-preset={competition ? "competition" : "fete"}>
            {competition ? "Compétition, sans rattrapage" : "Fête, avec rattrapage"}
          </span>
          <span className="t-consigne t-doux">
            {nb < JOUEURS_MIN
              ? `Il faut ${JOUEURS_MIN} participants au moins`
              : libres > 0
                ? `${libres} ${libres > 1 ? "places libres" : "place libre"}`
                : "Tout le monde est là"}
          </span>
        </div>
        {etat.categoriesBlinksFilants.length > 0 && (
          <div className="lobby__filants">
            <b>Blinks filants possibles :</b>
            {etat.categoriesBlinksFilants.map((c) => (
              <span key={c.id}>
                {" "}
                <span className="chip">{c.libelle}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import type { Evenement, EtatPublic, JoueurPublic } from "@blink/shared";
import { Blink, Mira, Piece, Pion } from "../da";
import { signe } from "../lib/format";
import { jouerSon } from "../lib/sons";

// ---------- Récompenses du mini-jeu ----------

export function Recompenses({ etat, journal }: { etat: EtatPublic; journal: Evenement[] }) {
  const lignes = useMemo(() => {
    const gains = new Map<string, number>();
    const objets = new Set<string>();
    for (const e of journal) {
      if (e.type === "pieces" && e.tour === etat.tour && /mini|clin|rang|récomp|recomp/i.test(e.raison)) gains.set(e.joueurId, (gains.get(e.joueurId) ?? 0) + e.delta);
      if (e.type === "objet_gagne" && e.source === "mini_jeu" && e.tour === etat.tour) objets.add(e.joueurId);
    }
    // Sans raison reconnue, on retombe sur tous les gains du tour.
    if (gains.size === 0) {
      for (const e of journal) if (e.type === "pieces" && e.tour === etat.tour && e.delta > 0) gains.set(e.joueurId, (gains.get(e.joueurId) ?? 0) + e.delta);
    }
    return etat.joueurs
      .map((j) => ({ j, gain: gains.get(j.id) ?? 0, objet: objets.has(j.id) }))
      .sort((a, b) => b.gain - a.gain || (a.objet === b.objet ? 0 : a.objet ? -1 : 1));
  }, [etat.joueurs, etat.tour, journal]);

  return (
    <div className="tele-ecran tele-ecran--releve">
      <div className="recomp">
        <h1 className="t-titre" style={{ textAlign: "center", marginBottom: 12 }}>Les gains du clin d’œil</h1>
        {lignes.map(({ j, gain, objet }, i) => (
          <div key={j.id} className={`recomp__ligne ${i === 0 ? "recomp__ligne--premier" : ""}`} style={{ animationDelay: `${[0, 160, 330, 480, 690, 840, 1010, 1180][i % 8]}ms` }}>
            <span className="recomp__rang">{i + 1}</span>
            <Pion astre={j.astre} couleur={j.couleur} taille={i === 0 ? 100 : 72} />
            <span className="recomp__nom">{j.pseudo}</span>
            {objet ? (
              <span className="recomp__objet">objet offert</span>
            ) : (
              <span />
            )}
            <span className="recomp__gain">
              {signe(gain)}
              <Piece taille={52} />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- Blinks filants ----------

const DUREE_SCENE_FILANT_MS = 8000;

export function BlinksFilants({ etat }: { etat: EtatPublic }) {
  const liste = etat.fin?.blinksFilants ?? [];
  return <SceneFilants key={liste.map((b) => b.categorie).join("|")} etat={etat} />;
}

function SceneFilants({ etat }: { etat: EtatPublic }) {
  const liste = etat.fin?.blinksFilants ?? [];
  const [i, setI] = useState(0);
  useEffect(() => {
    if (liste.length < 2) return;
    const id = setInterval(() => setI((x) => Math.min(liste.length - 1, x + 1)), DUREE_SCENE_FILANT_MS);
    return () => clearInterval(id);
  }, [liste.length]);
  useEffect(() => {
    jouerSon("mini_jeu_fin");
  }, [i]);

  const courante = liste[i];
  const gagnants = (courante?.gagnants ?? []).map((id) => etat.joueurs.find((j) => j.id === id)).filter((j): j is JoueurPublic => !!j);
  return (
    <div className="tele-ecran tele-ecran--releve">
      <div className="filant" key={i}>
        <p className="filant__cat">Un Blink filant va tomber</p>
        {courante ? (
          <>
            <h1 className="filant__titre">{courante.libelle}</h1>
            <div className="filant__gagnants">
              {gagnants.length === 0 && <span className="t-consigne t-doux">Personne ne s’est démarqué</span>}
              {gagnants.map((j) => (
                <div key={j.id} className="filant__gagnant">
                  <Blink largeur={120} clin={1} className="blink-grand" />
                  <Pion astre={j.astre} couleur={j.couleur} taille={200} />
                  <span className="recomp__nom">{j.pseudo}</span>
                  <span className="t-chiffre">+1</span>
                </div>
              ))}
            </div>
            <i className="filant__etoile" aria-hidden="true" />
          </>
        ) : (
          <h1 className="filant__titre">Les Blinks filants arrivent</h1>
        )}
        <div style={{ position: "absolute", left: 0, bottom: 0 }}><Mira taille={140} /></div>
      </div>
    </div>
  );
}

// ---------- Podium ----------

export function Podium({ etat }: { etat: EtatPublic }) {
  const fin = etat.fin;
  useEffect(() => {
    jouerSon("podium_fanfare");
  }, []);
  const classement = fin?.classement ?? etat.classement.map((id, k) => {
    const j = etat.joueurs.find((x) => x.id === id);
    return { joueurId: id, rang: k + 1, blinks: j?.blinks ?? 0, pieces: j?.pieces ?? 0 };
  });
  const rangs = classement.map((c) => ({ c, j: etat.joueurs.find((x) => x.id === c.joueurId) })).filter((x): x is { c: (typeof classement)[number]; j: JoueurPublic } => !!x.j);
  const [premier, second, troisieme] = rangs;
  const autres = rangs.slice(3);
  const ordreMarches = [second, premier, troisieme];
  const hauteurs = [200, 280, 150];

  return (
    <div className="tele-ecran tele-ecran--releve">
      <div className="podium">
        <h1 className="t-titre podium__titre">
          {premier ? <>L’Étoile de la soirée, c’est {premier.j.pseudo}</> : "Fin de la partie"}
        </h1>
        {fin?.tirage && <p className="t-consigne t-doux podium__titre" style={{ top: 110 }}>Égalité parfaite, le ciel tranche</p>}
        <div className="podium__marches">
          {ordreMarches.map((m, k) => {
            if (!m) return <div key={k} />;
            const rang = m.c.rang;
            const gagnant = rang === 1;
            return (
              <div key={m.j.id} className="marche">
                <Pion astre={m.j.astre} couleur={m.j.couleur} taille={gagnant ? 240 : 160} />
                <span className="marche__nom">{m.j.pseudo}</span>
                <span className="marche__score">
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><Blink largeur={50} />{m.c.blinks}</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><Piece taille={40} />{m.c.pieces}</span>
                </span>
                <div className="marche__bloc" style={{ height: hauteurs[k] }}>{rang}</div>
              </div>
            );
          })}
        </div>
        {autres.length > 0 && (
          <div className="podium__autres">
            {autres.map(({ c, j }) => (
              <div key={j.id} className="autre">
                <b>{c.rang}</b>
                <Pion astre={j.astre} couleur={j.couleur} taille={56} />
                {j.pseudo}
                <span style={{ color: "var(--c-brume)" }}>{c.blinks}{" "}B · {c.pieces}{" "}p</span>
              </div>
            ))}
          </div>
        )}
        <div className="pluie" aria-hidden="true">
          {Array.from({ length: 30 }, (_, i) => (
            <i key={i} style={{ left: `${(i * 137) % 1920}px`, ["--d" as string]: `${((i * 53) % 70) / 10}s`, ["--du" as string]: `${5 + (i % 5)}s` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

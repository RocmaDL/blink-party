"use client";

import { useEffect, useMemo, useState } from "react";
import type { Evenement, EtatPublic, JoueurPublic } from "@blink/shared";
import { Blink, Mira, Piece, Pion } from "../da";
import { nombre, signe } from "../lib/format";
import { dureeFilantsMs, etapeFilants, marchesVisibles } from "../lib/filants";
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

  const choisit = etat.joueurs.find((j) => j.id === etat.objetAChoisir);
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
            ) : choisit?.id === j.id ? (
              <span className="recomp__objet">choisit un objet</span>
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
// Séquence calée sur l’horloge du serveur (`lib/filants.ts`) : introduction de 4 s, puis pour chaque catégorie sa
// phrase de règle, le podium des trois premiers et le gagnant (+1 Blink, ajouté au même instant par le serveur).

/** Comme le podium : jouée en 3D par Godot (`parLePlateau`), la page n’en garde que le texte, sans un son. */
export function BlinksFilants({ etat, maintenant, parLePlateau = false }: { etat: EtatPublic; maintenant: () => number; parLePlateau?: boolean }) {
  const liste = etat.fin?.blinksFilants ?? [];
  return <SceneFilants key={liste.map((b) => b.categorie).join("|")} etat={etat} maintenant={maintenant} parLePlateau={parLePlateau} />;
}

function useEcoule(debutMs: number | null, maintenant: () => number): number {
  const [ecoule, setEcoule] = useState(() => (debutMs === null ? 0 : maintenant() - debutMs));
  useEffect(() => {
    if (debutMs === null) return;
    const id = setInterval(() => setEcoule(maintenant() - debutMs), 200);
    return () => clearInterval(id);
  }, [debutMs, maintenant]);
  return ecoule;
}

function SceneFilants({ etat, maintenant, parLePlateau }: { etat: EtatPublic; maintenant: () => number; parLePlateau: boolean }) {
  const liste = etat.fin?.blinksFilants ?? [];
  const total = dureeFilantsMs(liste.length, etat.fin?.tirage ?? false);
  const debut = etat.phaseFinA === null ? null : etat.phaseFinA - total;
  const etape = etapeFilants(useEcoule(debut, maintenant), liste.length);
  const courante = etape.moment === "intro" ? undefined : liste[etape.index];
  const cle = `${etape.moment}-${etape.index}`;

  useEffect(() => {
    if (parLePlateau) return;
    if (etape.moment === "gagnant") jouerSon("blink_filant");
    else if (etape.moment === "regle" || etape.moment === "intro") jouerSon("transition");
  }, [cle, etape.moment, parLePlateau]);

  const joueur = (id: string) => etat.joueurs.find((j) => j.id === id);
  const gagnants = (courante?.gagnants ?? []).map(joueur).filter((j): j is JoueurPublic => !!j);
  const top = (courante?.top ?? []).flatMap((t) => {
    const j = joueur(t.joueurId);
    return j ? [{ j, valeur: t.valeur }] : [];
  });
  const visibles = etape.moment === "podium" ? marchesVisibles(etape.dansMoment, top.length) : top.length;

  return (
    <div className={parLePlateau ? "sr-only" : "tele-ecran tele-ecran--releve"}>
      <div className="filant" key={cle}>
        {etape.moment === "intro" || !courante ? (
          <>
            <h1 className="filant__titre">Les Blinks filants</h1>
            <p className="t-consigne filant__regle">
              {liste.length > 0 ? `${liste.length === 1 ? "Une catégorie offre" : `${liste.length} catégories offrent`} un Blink de plus au meilleur joueur.` : "Aucune catégorie ce soir."}
            </p>
          </>
        ) : (
          <>
            <p className="filant__cat">
              Blink filant {etape.index + 1} sur {liste.length}
            </p>
            <h1 className={`filant__titre ${etape.moment === "regle" ? "" : "filant__titre--petit"}`}>{courante.libelle}</h1>
            {courante.statistique && <p className="t-consigne filant__regle">{courante.statistique}</p>}
            {etape.moment === "podium" && (
              <ol className="filant__podium" aria-label="Les trois premiers">
                {top.map(({ j, valeur }, k) => (
                  <li key={j.id} className={`filant__marche ${top.length - k <= visibles ? "filant__marche--vue" : ""}`} style={{ order: [1, 0, 2][k] ?? k }}>
                    <Pion astre={j.astre} couleur={j.couleur} taille={k === 0 ? 150 : 110} />
                    <span className="recomp__nom">{j.pseudo}</span>
                    <span className="t-chiffre">{nombre(valeur)}</span>
                    <span className="filant__rang">{k + 1}</span>
                  </li>
                ))}
              </ol>
            )}
            {etape.moment === "gagnant" && (
              <div className="filant__gagnants">
                {gagnants.length === 0 && <span className="t-consigne t-doux">Personne ne s’est démarqué</span>}
                {gagnants.map((j) => (
                  <div key={j.id} className="filant__gagnant">
                    <Blink largeur={120} clin={1} className="blink-grand" />
                    <Pion astre={j.astre} couleur={j.couleur} taille={200} />
                    <span className="recomp__nom">{j.pseudo}</span>
                    <span className="t-chiffre">+1 Blink</span>
                  </div>
                ))}
                <i className="filant__etoile" aria-hidden="true" />
              </div>
            )}
          </>
        )}
        <div style={{ position: "absolute", left: 0, bottom: 0 }}><Mira taille={140} /></div>
      </div>
    </div>
  );
}

// ---------- Podium ----------

/** Le podium est joué en 3D par Godot (`scene_podium.gd`), avec sa fanfare : la page n’en garde alors que le texte, pour
 * les lecteurs d’écran. Sans Godot, elle l’affiche elle-même. */
export function Podium({ etat, plateauPret = false }: { etat: EtatPublic; plateauPret?: boolean }) {
  const fin = etat.fin;
  useEffect(() => {
    if (!plateauPret) jouerSon("podium_fanfare");
  }, [plateauPret]);
  const classement = fin?.classement ?? etat.classement.map((id, k) => {
    const j = etat.joueurs.find((x) => x.id === id);
    return { joueurId: id, rang: k + 1, blinks: j?.blinks ?? 0, pieces: j?.pieces ?? 0 };
  });
  const rangs = classement.map((c) => ({ c, j: etat.joueurs.find((x) => x.id === c.joueurId) })).filter((x): x is { c: (typeof classement)[number]; j: JoueurPublic } => !!x.j);
  const [premier, second, troisieme] = rangs;
  const autres = rangs.slice(3);
  const ordreMarches = [second, premier, troisieme];
  // Au-delà de six joueurs, les suivants prennent deux ou trois rangées : les marches, moins hautes, se posent juste au-dessus.
  const serre = autres.length > 3;
  const hauteurs = serre ? [170, 190, 150] : [200, 280, 150];

  return (
    <div className={plateauPret ? "sr-only" : "tele-ecran tele-ecran--releve"}>
      <div className={`podium ${serre ? "podium--serre" : ""}`}>
        <div className="podium__titre">
          <h1 className="t-titre">
            {premier ? <>L’Étoile de la soirée, c’est {premier.j.pseudo}</> : "Fin de la partie"}
          </h1>
          {fin?.tirage && <p className="t-consigne t-doux">Égalité parfaite, le ciel tranche</p>}
        </div>
        <div className="podium__marches">
          {ordreMarches.map((m, k) => {
            if (!m) return <div key={k} />;
            const rang = m.c.rang;
            const gagnant = rang === 1;
            return (
              <div key={m.j.id} className="marche">
                <Pion astre={m.j.astre} couleur={m.j.couleur} taille={!gagnant ? 160 : serre ? 180 : 240} />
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
                <span className="autre__score" role="img" aria-label={`Blinks\u00A0: ${c.blinks}, pièces\u00A0: ${c.pieces}`}><Blink largeur={44} />{c.blinks}<Piece taille={34} />{c.pieces}</span>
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

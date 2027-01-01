"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import type { Evenement, EtatPublic, JoueurPublic } from "@blink/shared";
import { Annonce, Colline, lettresMoyennes, PionJoueur } from "../composants";
import { Blink } from "../da";
import { nombre, pluriel, signe } from "../lib/format";
import { dureeFilantsMs, etapeFilants, marchesVisibles, phrasesFilants } from "../lib/filants";
import { jouerSon } from "../lib/sons";
import { useQrSvg } from "../lib/use-qr";
import { trouverMiniJeu } from "../mini-jeux";
import { Avoir, Rangee, surPied } from "./Rangee";

// ---------- Récompenses du mini-jeu ----------

/** La plus haute pile s’arrête sous le titre. Dès sept, sur deux rangs, le fond part de plus haut. */
const PILE_MAX_PX = { unRang: 280, deuxRangs: 240 };

/** Les pièces tombent sous les pions, une à une : la plus haute pile a gagné. Le classement, lui, est déjà passé. */
export function Recompenses({ etat, journal }: { etat: EtatPublic; journal: Evenement[] }) {
  const { gains, objets } = useMemo(() => {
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
    return { gains, objets };
  }, [etat.tour, journal]);

  const max = Math.max(1, ...gains.values());
  // Une pièce soulève son pion de 24 px ; de 34 dès sept, où les pions sont plus petits : l’écran reste plein.
  const cran = etat.joueurs.length > 6 ? Math.min(34, PILE_MAX_PX.deuxRangs / max) : Math.min(24, PILE_MAX_PX.unRang / max);
  const choisit = etat.joueurs.find((j) => j.id === etat.objetAChoisir);
  // Tous regardent celui qui choisit, sinon le plus haut perché.
  const vedette = etat.joueurs.findIndex((j) => (choisit ? j === choisit : gains.get(j.id) === max));
  return (
    <div className="tele-ecran tele-ecran--sol" data-sol={(etat.miniJeu && trouverMiniJeu(etat.miniJeu.id)?.sol) || "ciel"} style={{ "--pile": `${max * cran}px` } as CSSProperties}>
      <h1 className="tele-titre tele-titre--moyen" key={choisit?.id}>{choisit ? `${choisit.pseudo} choisit un objet` : "Les gains"}</h1>
      <Rangee joueurs={etat.joueurs}>
        {(j, i) => {
          const gain = gains.get(j.id) ?? 0;
          const paquets = j === choisit ? 3 : objets.has(j.id) ? 1 : 0;
          return (
            <>
              <span className="pile" style={{ "--nb": Math.max(0, gain), "--cran": `${cran}px` } as CSSProperties}>
                {Array.from({ length: Math.max(0, gain) }, (_, k) => <i key={k} style={{ "--k": k } as CSSProperties} />)}
                <span className="pile__pion">
                  <span aria-hidden="true"><PionJoueur joueur={j} regard={i === vedette ? (choisit ? "haut" : "clin") : i < vedette ? "haut-droite" : "haut-gauche"} delai={(i * 0.37) % 1} /></span>
                  {paquets > 0 && (
                    <span className={paquets > 1 ? "pile__paquets pile__paquets--choix" : "pile__paquets"}>
                      {Array.from({ length: paquets }, (_, k) => (
                        // eslint-disable-next-line @next/next/no-img-element -- fichier local de 10 Ko
                        <img key={k} src="/objets/paquet.webp" width={120} height={120} alt={k === 0 && !choisit ? "Objet offert" : ""} />
                      ))}
                    </span>
                  )}
                </span>
              </span>
              <b className="pile__gain">{signe(gain)}<span className="sr-only"> pièces</span></b>
            </>
          );
        }}
      </Rangee>
    </div>
  );
}

// ---------- Blinks filants ----------
// Séquence calée sur l’horloge du serveur (`lib/filants.ts`) : introduction de 4 s, puis pour chaque catégorie sa
// phrase de règle, le podium des trois premiers et le gagnant (+1 Blink, ajouté au même instant par le serveur).

/** Comme le podium : jouée en 3D par Godot (`parLePlateau`), la page n’en garde que le texte, sans un son. */
export function BlinksFilants({ etat, journal, maintenant, parLePlateau = false }: { etat: EtatPublic; journal: Evenement[]; maintenant: () => number; parLePlateau?: boolean }) {
  const liste = etat.fin?.blinksFilants ?? [];
  return <SceneFilants key={liste.map((b) => b.categorie).join("|")} etat={etat} journal={journal} maintenant={maintenant} parLePlateau={parLePlateau} />;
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

/** Le nom de la catégorie, ou celui de la séquence : le titre de l’écran, où qu’il soit posé. */
const TitreFilant = ({ children }: { children: string }) => <span className="filant__titre" role="heading" aria-level={1}>{children}</span>;

function SceneFilants({ etat, journal, maintenant, parLePlateau }: { etat: EtatPublic; journal: Evenement[]; maintenant: () => number; parLePlateau: boolean }) {
  const liste = etat.fin?.blinksFilants ?? [];
  const phrases = useMemo(() => phrasesFilants(journal), [journal]);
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
  // La raison va avec le gagnant : il n’est pas toujours le premier de la catégorie.
  const pourquoi = courante ? phrases.get(courante.categorie) : undefined;
  const annonce = liste.length > 0 ? `${pluriel(liste.length, "catégorie", "catégories")}, ${pluriel(liste.length, "Blink", "Blinks")}` : "Aucune catégorie ce soir";
  const titre = <TitreFilant>{courante?.libelle ?? "Les Blinks filants"}</TitreFilant>;
  const [gagnant] = gagnants;
  const place = top.findIndex(({ j }) => j.id === gagnant?.id);
  const devant = gagnant ? top.slice(0, place < 0 ? top.length : place) : [];

  if (parLePlateau) {
    return (
      <div className="sr-only" key={cle}>
        {titre}
        <p>{!courante ? annonce : etape.moment === "gagnant" ? [gagnants.map((j) => `${j.pseudo} +1 Blink`).join(", "), pourquoi].filter(Boolean).join(". ") : courante.statistique}</p>
        {etape.moment === "podium" && <ol>{top.map(({ j, valeur }) => <li key={j.id}>{j.pseudo} {nombre(valeur)}</li>)}</ol>}
      </div>
    );
  }
  return (
    <div className="tele-ecran tele-ecran--sol filant" data-sol={["lilas", "peche", "ciel"][etape.index % 3]} key={cle}>
      {!courante && (
        <Annonce variante="carton" titre={titre} equipe={etat.joueurs}>
          {/* Autant d’yeux que de catégories : on voit d’avance combien de Blinks vont tomber. */}
          <span className="filant__blinks" aria-hidden="true">{liste.map((b) => <Blink key={b.categorie} largeur={170} demo />)}</span>
          <span className={liste.length > 0 ? "sr-only" : undefined}>{annonce}</span>
        </Annonce>
      )}
      {courante && etape.moment === "regle" && (
        <>
          <p className="sr-only">Blink filant {etape.index + 1} sur {liste.length}</p>
          <p className="filant__question">{titre}</p>
          <p className="tele-consigne">{courante.statistique}</p>
          <span className="filant__cherche" aria-hidden="true"><Blink largeur={230} demo /></span>
          <Colline joueurs={etat.joueurs} regard="haut" />
        </>
      )}
      {courante && etape.moment === "podium" && (
        <>
          <p className="filant__rappel">{titre}</p>
          <div className="rangee__colline rangee__colline--basse" aria-hidden="true" />
          <ol className="filant__podium" aria-label="Les trois premiers">
            {top.map(({ j, valeur }, k) => {
              const vue = top.length - k <= marchesVisibles(etape.dansMoment, top.length);
              return (
                <li key={j.id} className={vue ? "colonne colonne--vue" : "colonne"} style={{ ...surPied(j), "--haut": `${[470, 370, 290][k] ?? 290}px`, order: [1, 0, 2][k] } as CSSProperties}>
                  <span aria-hidden="true"><PionJoueur joueur={j} regard={k === 0 ? "clin" : k === 1 ? "haut-droite" : "haut-gauche"} /></span>
                  <span className="colonne__barre"><b className="colonne__rang">{k + 1}</b><b className="colonne__valeur">{nombre(valeur)}</b></span>
                  <b className="colonne__nom">{j.pseudo}</b>
                </li>
              );
            })}
          </ol>
        </>
      )}
      {courante && etape.moment === "gagnant" && (
        <>
          <Colline joueurs={etat.joueurs} regard="haut" regards={new Map(gagnants.map((j) => [j.id, "clin"]))} />
          {gagnant ? (
            <Annonce variante="lentille" joueur={gagnant} surtitre={titre} titre={gagnants.map((j) => j.pseudo).join(" et ")}>
              <span className="filant__plus" aria-hidden="true">+1<Blink largeur={150} clin={1} /></span>
              <span className="sr-only">+1 Blink. {pourquoi}</span>
            </Annonce>
          ) : (
            <Annonce variante="lentille" surtitre={titre} titre="Personne ne s’est démarqué" />
          )}
          {/* Il n’était pas premier : ceux d’avant ont déjà le leur. */}
          {devant[0] && (
            <p className="filant__deja" aria-hidden="true">
              {devant.map(({ j }) => <PionJoueur key={j.id} joueur={j} regard="droite" />)}
              {devant.length > 1 ? "en ont" : `${devant[0].j.pseudo} en a`} déjà un
            </p>
          )}
        </>
      )}
    </div>
  );
}

// ---------- Podium ----------

/** Du premier au huitième : assez pour voir l’ordre d’un coup, sans jamais manger le nom du premier (px). */
const HAUTEURS = [330, 262, 234, 214, 200, 188, 180, 174, 169, 165];

/** Le podium est joué en 3D par Godot (`scene_podium.gd`), avec sa fanfare : la page n’en garde alors que le texte, pour
 * les lecteurs d’écran. Sans Godot, elle l’affiche elle-même. */
export function Podium({ etat, urlPublique, plateauPret = false }: { etat: EtatPublic; urlPublique: string; plateauPret?: boolean }) {
  const fin = etat.fin;
  useEffect(() => {
    if (!plateauPret) jouerSon("podium_fanfare");
  }, [plateauPret]);
  const classement = fin?.classement ?? etat.classement.map((id, k) => {
    const j = etat.joueurs.find((x) => x.id === id);
    return { joueurId: id, rang: k + 1, blinks: j?.blinks ?? 0, pieces: j?.pieces ?? 0 };
  });
  const rangs = classement.map((c) => ({ c, j: etat.joueurs.find((x) => x.id === c.joueurId) })).filter((x): x is { c: (typeof classement)[number]; j: JoueurPublic } => !!x.j);
  const premier = rangs[0]?.j;
  const album = etat.souvenirs && etat.souvenirs.nombre > 0 ? etat.souvenirs : null;
  // Un nom plus large que sa colonne (22 px par lettre moyenne) : un sur deux descend alors d’une ligne.
  const colonne = (album ? 1160 : 1650) / (rangs.length + 0.7);
  const deuxLignes = rangs.some(({ j }) => lettresMoyennes(j.pseudo) * 22 > colonne);
  const serre = deuxLignes || rangs.length > (album ? 4 : 6);

  return (
    <>
      <div className={plateauPret ? "sr-only" : `tele-ecran tele-ecran--sol podium${album ? " podium--album" : ""}`} data-sol="ciel">
        {!plateauPret && (
          <div className="confettis" aria-hidden="true">
            <div className="rangee__colline rangee__colline--basse" />
            {Array.from({ length: 14 }, (_, i) => (
              <i key={i} style={{ left: `${(i * 137 + 40) % 1900}px`, background: `var(--j-${rangs[i % rangs.length]?.j.couleur ?? "rose"})`, "--retard": `${((i * 53) % 60) / -10}s`, "--duree": `${5 + (i % 5) * 0.7}s` } as CSSProperties} />
            ))}
          </div>
        )}
        <h1 className="podium__titre">
          {premier ? <>L’Étoile de la soirée, c’est <b style={{ "--signes": premier.pseudo.length } as CSSProperties}>{premier.pseudo}</b></> : "Fin de la partie"}
        </h1>
        {fin?.tirage && <p className="podium__tirage">Égalité parfaite, le ciel tranche</p>}
        <ol className={serre ? "podium__marches podium__marches--serrees" : "podium__marches"} style={{ "--n": rangs.length } as CSSProperties}>
          {rangs.map(({ c, j }, k) => {
            // Le premier au milieu, puis un à gauche, un à droite : une montagne, et tout le monde regarde son sommet.
            const cote = k === 0 ? 0 : k % 2 === 1 ? -(k + 1) / 2 : k / 2;
            return (
              <li key={j.id} className={`marche${k === 0 ? " marche--premiere" : ""}${deuxLignes && (cote + rangs.length) % 2 === 0 ? " marche--basse" : ""}${["", " marche--milieu", " marche--fond"][(cote + 9) % 3]}`} style={{ ...surPied(j), "--haut": `${HAUTEURS[k] ?? 165}px`, "--k": k, order: cote } as CSSProperties}>
                {!plateauPret && <span aria-hidden="true" className="marche__pion"><PionJoueur joueur={j} regard={k === 0 ? "clin" : cote < 0 ? "haut-droite" : "haut-gauche"} delai={(k * 0.37) % 1} /></span>}
                <span className="marche__barre">
                  <b className="marche__bloc">{c.rang}</b>
                  <Avoir blinks={c.blinks} pieces={c.pieces} />
                </span>
                <b className="marche__nom">{j.pseudo}</b>
              </li>
            );
          })}
        </ol>
      </div>
      {album && <QrSouvenirs sousTitre={plateauPret} adresse={`${urlPublique.replace(/\/$/, "")}/souvenirs/${album.jeton}`} />}
    </>
  );
}

/** Les dessins et les mèmes de la partie, à retrouver sur son téléphone. Il attend que le gagnant soit couronné. `sousTitre` : sous le cartouche du podium 3D. */
function QrSouvenirs({ adresse, sousTitre }: { adresse: string; sousTitre: boolean }) {
  const qr = useQrSvg(adresse);
  return (
    <aside className={sousTitre ? "qr-souvenirs qr-souvenirs--sous-titre" : "qr-souvenirs"}>
      <div className="qr-souvenirs__code" role="img" aria-label={`QR code de l’album\u00A0: ${adresse}`} dangerouslySetInnerHTML={{ __html: qr }} />
      <p>Scannez{"\u00A0"}: nos dessins et nos mèmes</p>
    </aside>
  );
}

"use client";

// Vitrine (/dev/vitrine) : tout ce que voient et entendent les joueurs, sur une page, chaque élément avec sa fiche.
// Les données viennent du disque (donnees.ts) ; ce composant ne fait que les montrer. Règle : DESIGN.md, « Vitrine ».

import Link from "next/link";
import { createElement, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { IdObjet, TypeCase } from "@blink/shared";
import { Champ, Icone, NOMS_ICONES } from "../../composants";
import { IconeObjet } from "../../da";
import { FORMES_CASE, SymboleCase } from "../../da/cases";
import { insecables } from "../../lib/format";
import { OBJET } from "../../lib/libelles";
import { NOM_CASE } from "../../telephone/IconeCase";
import { apercuModele } from "./apercu-modele";
import type { Fiche } from "./fiches";
import type { Fichier, Jeton } from "./inventaire";
import "./vitrine.css";

export interface DonneesVitrine {
  jetons: (Jeton & { finale: string; contrastes: { encre: number | null; papier: number | null }; fiche: Fiche | null })[];
  fichiers: (Fichier & { fiche: Fiche | null })[];
  fichesIcones: Record<string, Fiche>;
  ecrans: { id: string; type: "tele" | "tel"; titre: string; famille: string }[];
}

const SECTIONS = [
  ["couleurs", "Couleurs, polices, contours, mouvement"],
  ["icones", "Icônes et pictos"],
  ["objets", "Objets"],
  ["modeles", "Modèles 3D"],
  ["ecrans", "Écrans, modales, alertes"],
  ["images", "Images des mini-jeux"],
  ["sons", "Sons"],
] as const;

const sansAccent = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const correspond = (mots: string[], ...textes: (string | undefined)[]) => {
  const t = sansAccent(textes.join(" "));
  return mots.every((m) => t.includes(m));
};
const rapport = (c: number) => `${c.toFixed(2).replace(".", ",")}:1`;
const ko = (octets: number) => (octets < 1024 * 1024 ? `${Math.max(1, Math.round(octets / 1024))} Ko` : `${(octets / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`);

function Carte({ apercu, fiche, chemin, copies = [], large = false, surClic }: { apercu: ReactNode; fiche: Fiche | null; chemin: string; copies?: string[]; large?: boolean; surClic?: () => void }) {
  const corps = (
    <>
      <div className={`vt-carte__apercu${large ? " vt-carte__apercu--large" : ""}`}>{apercu}</div>
      {fiche ? (
        <>
          <h3>{insecables(fiche.nom)}</h3>
          <p>{insecables(fiche.role)}</p>
          {fiche.ou && <p className="vt-doux">{insecables(`Où : ${fiche.ou}`)}</p>}
        </>
      ) : (
        <p className="vt-manque">Fiche manquante{"\u00a0"}: l’ajouter dans <code>apps/web/src/dev/vitrine/fiches.ts</code></p>
      )}
      <code className="vt-chemin">{chemin}</code>
      {copies.length > 0 && <small className="vt-doux">Copies identiques{"\u00a0"}: {copies.join(", ")}</small>}
    </>
  );
  return surClic ? (
    <button type="button" className={`vt-carte vt-carte--bouton${fiche ? "" : " vt-carte--sans-fiche"}`} onClick={surClic}>{corps}</button>
  ) : (
    <article className={`vt-carte${fiche ? "" : " vt-carte--sans-fiche"}`}>{corps}</article>
  );
}

function ApercuJeton({ j }: { j: DonneesVitrine["jetons"][number] }) {
  const v = `var(${j.nom})`;
  if (/^(#|rgb)/.test(j.finale)) return <span className="vt-pastille" style={{ background: v }} />;
  if (j.nom.startsWith("--police")) return <span style={{ fontFamily: v, fontSize: 28 }}>Blink Party 0123</span>;
  if (j.nom.startsWith("--ombre")) return <span className="vt-boite" style={{ boxShadow: v }} />;
  if (j.nom.startsWith("--r-")) return <span className="vt-boite" style={{ borderRadius: v }} />;
  if (j.nom === "--trait-pion") return <span className="vt-boite" style={{ boxSizing: "border-box", border: `${v} solid var(--encre)` }} />;
  if (/^--(tv|tel)-(min|texte|chiffre|titre|affiche|code|label|bouton|geant)$/.test(j.nom)) return <span className="vt-texte-taille" style={{ fontSize: `min(${v}, 150px)` }}>Aa</span>;
  if (/(ms|cubic-bezier\(.*\))$/.test(j.finale)) {
    const style = j.nom.startsWith("--courbe") ? { transitionTimingFunction: v, transitionDuration: "900ms" } : { transitionDuration: v };
    return <span className="vt-mouvement" title="Survoler pour lancer"><span style={style} /></span>;
  }
  if (/^\d+px$/.test(j.finale)) return <span className="vt-barre" style={{ width: `min(${v}, 100%)` }} />;
  return <code className="vt-valeur">{j.finale}</code>;
}

function SectionJetons({ jetons, mots }: { jetons: DonneesVitrine["jetons"]; mots: string[] }) {
  const groupes = [...new Set(jetons.map((j) => j.groupe))];
  return groupes.map((g) => {
    const liste = jetons.filter((j) => j.groupe === g && correspond(mots, j.nom, j.valeur, j.fiche?.nom, j.fiche?.role, j.fiche?.ou));
    if (liste.length === 0) return null;
    return (
      <div key={g} className="vt-groupe">
        <h3 className="vt-sous-titre">{g}</h3>
        <div className="vt-grille">
          {liste.map((j) => (
            <Carte
              key={j.nom}
              chemin={`${j.nom}: ${j.valeur}`}
              fiche={j.fiche}
              apercu={
                <div className="vt-jeton">
                  <ApercuJeton j={j} />
                  {j.contrastes.encre !== null && j.contrastes.papier !== null && (
                    <small>{j.finale.toUpperCase()}<br />encre {rapport(j.contrastes.encre)}, papier {rapport(j.contrastes.papier)}</small>
                  )}
                </div>
              }
            />
          ))}
        </div>
      </div>
    );
  });
}

/** Image d’un fichier, chargée seulement quand elle approche de l’écran. Les logos « ciel » et les étoiles sont clairs : fond de nuit. */
function ImageFichier({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- fichiers de développement servis tels quels.
  return <img src={src} alt="" loading="lazy" decoding="async" className={`vt-image${/(logo-\w+-ciel|ciel-tuile)\.svg/.test(src) ? " vt-image--nuit" : ""}`} />;
}

function Grille({ fichiers, mots, apercu, large }: { fichiers: DonneesVitrine["fichiers"]; mots: string[]; apercu: (f: DonneesVitrine["fichiers"][number]) => ReactNode; large?: boolean }) {
  const liste = fichiers.filter((f) => correspond(mots, f.chemin, f.fiche?.nom, f.fiche?.role, f.fiche?.ou));
  if (liste.length === 0) return <p className="vt-doux">Rien ne correspond.</p>;
  return (
    <div className={`vt-grille${large ? " vt-grille--large" : ""}`}>
      {liste.map((f) => <Carte key={f.chemin} chemin={f.chemin} copies={f.copies} fiche={f.fiche} apercu={apercu(f)} large={large} />)}
    </div>
  );
}

function SectionIcones({ fichiers, fiches, mots }: { fichiers: DonneesVitrine["fichiers"]; fiches: Record<string, Fiche>; mots: string[] }) {
  const glyphes = NOMS_ICONES.filter((n) => correspond(mots, n, fiches[`icone:${n}`]?.nom, fiches[`icone:${n}`]?.role));
  const objets = Object.entries(OBJET).filter(([id, o]) => correspond(mots, id, o.nom, o.effet, "objet"));
  const cases = (Object.keys(FORMES_CASE) as TypeCase[]).filter((t) => correspond(mots, t, NOM_CASE[t], "case"));
  return (
    <>
      <h3 className="vt-sous-titre">Composant Icone (au trait, couleur du texte)</h3>
      <div className="vt-grille">
        {glyphes.map((n) => (
          <Carte key={n} chemin={`<Icone nom="${n}" />`} fiche={fiches[`icone:${n}`] ?? null} apercu={<Icone nom={n} taille={56} />} />
        ))}
      </div>
      <h3 className="vt-sous-titre">Icônes d’objets dessinées en code (src/da, IconeObjet)</h3>
      <div className="vt-grille">
        {objets.map(([id, o]) => (
          <Carte key={id} chemin={`<IconeObjet id="${id}" />`} fiche={{ nom: o.nom, role: o.effet, ou: "Téléphone, quand l’image de l’objet manque" }} apercu={<IconeObjet id={id as IdObjet} taille={64} />} />
        ))}
      </div>
      <h3 className="vt-sous-titre">Cases dessinées en code (src/da/cases.tsx)</h3>
      <div className="vt-grille">
        {cases.map((t) => (
          <Carte
            key={t}
            chemin={`FORMES_CASE.${t}`}
            fiche={{ nom: NOM_CASE[t], role: "Forme, couleur et symbole de la case (DESIGN.md, section 7).", ou: "Téléphone : carte du plateau, icônes de case" }}
            apercu={
              <svg viewBox="-16 -16 32 32" width={72} height={72} aria-hidden="true">
                <path d={FORMES_CASE[t].d} fill={FORMES_CASE[t].fond} stroke="var(--encre)" strokeWidth={1.6} />
                <SymboleCase type={t} />
              </svg>
            }
          />
        ))}
      </div>
      <h3 className="vt-sous-titre">Fichiers SVG et icônes d’app</h3>
      <Grille fichiers={fichiers} mots={mots} apercu={(f) => <ImageFichier src={f.url} />} />
    </>
  );
}

function Visionneuse({ modeles, index, surIndex }: { modeles: DonneesVitrine["fichiers"]; index: number | null; surIndex: (i: number | null) => void }) {
  const dialogue = useRef<HTMLDialogElement>(null);
  const [pret, setPret] = useState(false);
  useEffect(() => {
    if (index === null) return;
    // Chargé à la première ouverture seulement : le reste du site ne le télécharge jamais.
    void import("@google/model-viewer").then(() => setPret(true));
    if (!dialogue.current?.open) dialogue.current?.showModal();
  }, [index]);
  const m = index === null ? null : modeles[index];
  const aller = (pas: number) => index !== null && surIndex((index + pas + modeles.length) % modeles.length);
  return (
    <dialog
      ref={dialogue}
      className="vt-visionneuse"
      onClose={() => surIndex(null)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") aller(1);
        if (e.key === "ArrowLeft") aller(-1);
      }}
    >
      {m && (
        <>
          <div className="vt-visionneuse__tete">
            <strong>{m.fiche?.nom ?? m.chemin}</strong>
            <span className="vt-doux">{index! + 1} sur {modeles.length}</span>
            <button type="button" onClick={() => aller(-1)} aria-label="Modèle précédent"><Icone nom="gauche" /></button>
            <button type="button" onClick={() => aller(1)} aria-label="Modèle suivant"><Icone nom="droite" /></button>
            <button type="button" onClick={() => dialogue.current?.close()} aria-label="Fermer"><Icone nom="croix" /></button>
          </div>
          {pret ? (
            createElement("model-viewer", {
              key: m.url,
              src: m.url,
              alt: m.fiche?.nom ?? m.chemin,
              "camera-controls": "",
              "auto-rotate": "",
              "touch-action": "pan-y",
              "shadow-intensity": "1",
              exposure: "1.1",
              className: "vt-modele",
            })
          ) : (
            <p className="vt-modele">Chargement de la visionneuse…</p>
          )}
          {m.fiche && <p>{insecables(m.fiche.role)}</p>}
          {m.fiche?.ou && <p className="vt-doux">{insecables(`Où : ${m.fiche.ou}`)}</p>}
          <p className="vt-doux">Glisser pour tourner, pincer ou molette pour zoomer. Flèches du clavier{"\u00a0"}: modèle suivant ou précédent.</p>
          <code className="vt-chemin">{m.chemin} · {ko(m.octets)}</code>
        </>
      )}
    </dialog>
  );
}

/** Image du modèle, rendue quand la carte approche de l’écran (« 3D » en attendant, ou si le rendu échoue). */
function ApercuModele({ url, octets }: { url: string; octets: number }) {
  const boite = useRef<HTMLSpanElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    const el = boite.current;
    if (!el) return;
    let actif = true;
    const obs = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      obs.disconnect();
      void apercuModele(url, octets).then((s) => actif && setSrc(s));
    }, { rootMargin: "400px" });
    obs.observe(el);
    return () => {
      actif = false;
      obs.disconnect();
    };
  }, [url, octets]);
  return (
    <span ref={boite} className="vt-apercu-modele">
      {/* eslint-disable-next-line @next/next/no-img-element -- image produite dans le navigateur (blob:). */}
      {src ? <img src={src} alt="" className="vt-image" /> : <span className="vt-cube" aria-hidden="true">3D</span>}
    </span>
  );
}

function SectionModeles({ fichiers, mots }: { fichiers: DonneesVitrine["fichiers"]; mots: string[] }) {
  const [index, setIndex] = useState<number | null>(null);
  const liste = fichiers.filter((f) => correspond(mots, f.chemin, f.fiche?.nom, f.fiche?.role, f.fiche?.ou));
  const groupes: [string, DonneesVitrine["fichiers"]][] = [
    ["Modèles de Blink Party (outils/blender/modeles)", liste.filter((f) => !f.chemin.includes("/tiers/"))],
    ["Modèles tiers (kits Kenney, CC0)", liste.filter((f) => f.chemin.includes("/tiers/"))],
  ];
  return (
    <>
      {groupes.map(([titre, groupe]) => (
        <div key={titre} className="vt-groupe">
          <h3 className="vt-sous-titre">{titre} · {groupe.length}</h3>
          <div className="vt-grille">
            {groupe.map((f) => (
              <Carte
                key={f.chemin}
                chemin={`${f.chemin} · ${ko(f.octets)}`}
                fiche={f.fiche}
                surClic={() => setIndex(liste.indexOf(f))}
                apercu={<ApercuModele url={f.url} octets={f.octets} />}
              />
            ))}
          </div>
        </div>
      ))}
      <Visionneuse modeles={liste} index={index} surIndex={setIndex} />
    </>
  );
}

/** Vignette d’un écran : la vraie page /apercu dans une iframe réduite, montée seulement quand elle est à l’écran. */
function Vignette({ url, type, titre }: { url: string; type: "tele" | "tel"; titre: string }) {
  const boite = useRef<HTMLAnchorElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => setVisible(Boolean(e?.isIntersecting)), { rootMargin: "300px 0px" });
    if (boite.current) obs.observe(boite.current);
    return () => obs.disconnect();
  }, []);
  const [l, h, echelle] = type === "tele" ? [1920, 1080, 0.17] : [390, 844, 0.42];
  return (
    <a ref={boite} href={url} target="_blank" rel="noreferrer" className="vt-vignette" title="Ouvrir en grand">
      <span className="vt-vignette__cadre" style={{ width: l * echelle, height: h * echelle } as CSSProperties}>
        {visible && <iframe src={url} title={titre} width={l} height={h} loading="lazy" tabIndex={-1} style={{ transform: `scale(${echelle})` }} />}
      </span>
      <span>{titre}</span>
    </a>
  );
}

const A_PART = "Pages d’aperçu à part";
const ancre = (famille: string) => `ecrans-${sansAccent(famille).replace(/[^a-z0-9]+/g, "-")}`;

/** Pages d’aperçu qui ne sont pas des scénarios de scenarios.ts. */
const HORS_SCENARIOS: { url: string; type: "tele" | "tel"; titre: string }[] = [
  { url: "/hors-ligne.html", type: "tel", titre: "Téléphone : page hors ligne (service worker, public/hors-ligne.html)" },
  { url: "/apercu/plateau-godot", type: "tele", titre: "Télé : plateau Godot piloté par une suite scénarisée" },
  { url: "/apercu/plein-ecran?plateforme=ios-safari", type: "tel", titre: "Téléphone : feuille plein écran (iPhone, Safari)" },
  { url: "/apercu/plein-ecran?plateforme=android-chrome", type: "tel", titre: "Téléphone : bouton plein écran (Android, Chrome)" },
  { url: "/apercu/souvenirs", type: "tel", titre: "Téléphone : album de souvenirs de fin de partie" },
];

function SectionEcrans({ ecrans, mots }: { ecrans: DonneesVitrine["ecrans"]; mots: string[] }) {
  const [surface, setSurface] = useState<"toutes" | "tele" | "tel">("toutes");
  const liste = ecrans.filter((e) => (surface === "toutes" || e.type === surface) && correspond(mots, e.id, e.titre, e.famille));
  const familles = [...new Set(liste.map((e) => e.famille))];
  return (
    <>
      <p>
        Chaque écran est un scénario de <Link href="/apercu">/apercu</Link> (<code>apps/web/src/apercu/scenarios.ts</code>){"\u00a0"}: un état figé, sans serveur. Un nouvel écran, une modale ou une alerte s’y ajoute en scénario et apparaît ici tout seul.
      </p>
      <div className="vt-onglets" role="group" aria-label="Surface">
        {(["toutes", "tele", "tel"] as const).map((s) => (
          <button key={s} type="button" aria-pressed={surface === s} onClick={() => setSurface(s)}>{s === "toutes" ? "Tous" : s === "tele" ? "Télé" : "Téléphone"}</button>
        ))}
      </div>
      {familles.length === 0 && <p>Aucun scénario ne correspond.</p>}
      {familles.map((fam) => (
        <div key={fam} id={ancre(fam)} className="vt-groupe">
          <h3 className="vt-sous-titre">{fam} · {liste.filter((e) => e.famille === fam).length}</h3>
          <div className="vt-vignettes">
            {liste.filter((e) => e.famille === fam).map((e) => <Vignette key={e.id} url={`/apercu/${e.id}`} type={e.type} titre={e.titre} />)}
          </div>
        </div>
      ))}
      {HORS_SCENARIOS.some((e) => (surface === "toutes" || e.type === surface) && correspond(mots, e.url, e.titre)) && (
        <div id={ancre(A_PART)} className="vt-groupe">
          <h3 className="vt-sous-titre">{A_PART}</h3>
          <div className="vt-vignettes">
            {HORS_SCENARIOS.filter((e) => (surface === "toutes" || e.type === surface) && correspond(mots, e.url, e.titre)).map((e) => <Vignette key={e.url} {...e} />)}
          </div>
        </div>
      )}
    </>
  );
}

function SectionSons({ fichiers, mots }: { fichiers: DonneesVitrine["fichiers"]; mots: string[] }) {
  const liste = fichiers.filter((f) => correspond(mots, f.chemin, f.fiche?.nom, f.fiche?.role, f.fiche?.ou));
  return (
    <>
      <p>Fiche d’un son{"\u00a0"}: son entrée dans <code>apps/web/public/son/manifeste.json</code> (champ <code>usage</code>).</p>
      <div className="vt-grille vt-grille--large">
        {liste.map((f) => (
          <Carte key={f.chemin} chemin={`${f.chemin} · ${ko(f.octets)}`} fiche={f.fiche} apercu={<audio controls preload="none" src={f.url} />} />
        ))}
      </div>
    </>
  );
}

/** « ressources » : /dev/vitrine, tout sauf les écrans (les composants ont leur onglet, /dev/composants) ; « ecrans » : /dev/ecrans. */
export function Vitrine({ donnees, onglet }: { donnees: DonneesVitrine; onglet: "ressources" | "ecrans" }) {
  const sections = SECTIONS.filter(([id]) => (onglet === "ecrans") === (id === "ecrans"));
  const [recherche, setRecherche] = useState("");
  const mots = useMemo(() => sansAccent(recherche).split(/\s+/).filter(Boolean), [recherche]);
  const de = (s: string) => donnees.fichiers.filter((f) => f.section === s);
  const manquantes = donnees.jetons.filter((j) => !j.fiche).length + donnees.fichiers.filter((f) => !f.fiche).length;
  const nombres: Record<string, number> = {
    couleurs: donnees.jetons.length,
    icones: NOMS_ICONES.length + Object.keys(OBJET).length + Object.keys(FORMES_CASE).length + de("icones").length,
    objets: de("objets").length,
    modeles: de("modeles").length,
    ecrans: donnees.ecrans.length + HORS_SCENARIOS.length,
    images: de("images").length,
    sons: de("sons").length,
  };
  const contenu: Record<string, ReactNode> = {
    couleurs: <SectionJetons jetons={donnees.jetons} mots={mots} />,
    icones: <SectionIcones fichiers={de("icones")} fiches={donnees.fichesIcones} mots={mots} />,
    objets: <Grille fichiers={de("objets")} mots={mots} apercu={(f) => <ImageFichier src={f.url} />} />,
    modeles: <SectionModeles fichiers={de("modeles")} mots={mots} />,
    ecrans: <SectionEcrans ecrans={donnees.ecrans} mots={mots} />,
    images: <Grille fichiers={de("images")} mots={mots} apercu={(f) => <ImageFichier src={f.url} />} large />,
    sons: <SectionSons fichiers={de("sons")} mots={mots} />,
  };
  return (
    <div className="vt bp-tel bp-papier">
      <nav className="vt-nav" aria-label="Sections">
        <strong>{onglet === "ecrans" ? "Écrans" : "Vitrine"}</strong>
        {onglet === "ecrans"
          ? [...new Set(donnees.ecrans.map((e) => e.famille)), A_PART].map((fam) => (
              <a key={fam} href={`#${ancre(fam)}`}>{fam} <small>{fam === A_PART ? HORS_SCENARIOS.length : donnees.ecrans.filter((e) => e.famille === fam).length}</small></a>
            ))
          : sections.map(([id, titre]) => (
              <a key={id} href={`#${id}`}>{titre} <small>{nombres[id]}</small></a>
            ))}
      </nav>
      <main className="vt-page">
        <header className="vt-tete">
          <h1>{onglet === "ecrans" ? "Écrans, modales, alertes" : "Vitrine de Blink Party"}</h1>
          {onglet === "ressources" && <p>
            Tout ce que voient et entendent les joueurs, avec sa fiche{"\u00a0"}: nom, rôle, où le joueur le voit, fichier. Tout est relu sur le disque à chaque affichage. Règle{"\u00a0"}: <code>DESIGN.md</code>, section «{"\u00a0"}Vitrine{"\u00a0"}».
          </p>}
          {onglet === "ressources" && manquantes > 0 && <p className="vt-manque">{manquantes} élément{manquantes > 1 ? "s" : ""} sans fiche (aperçus encadrés en rouge).</p>}
          <Champ className="vt-recherche" etiquette="Chercher" valeur={recherche} surChange={setRecherche} placeholder="blink, pion, station, roulette…" />
        </header>
        {sections.map(([id, titre]) => (
          <section key={id} id={id} className="vt-section">
            {onglet === "ressources" && <h2>{titre}</h2>}
            {contenu[id]}
          </section>
        ))}
      </main>
    </div>
  );
}

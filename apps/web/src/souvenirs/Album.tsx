"use client";

// « Nos souvenirs » : les dessins et les mèmes d’une partie, sur n’importe quel téléphone du même Wi-Fi, sans être en partie.

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import type { AlbumSouvenirs, Souvenir } from "@blink/shared";
import { Bouton, EcranCentre, Icone, Message, Presence } from "../composants";
import { Mira } from "../da";
import { chargerConfig, urlServeurHttp } from "../lib/config";
import { modeleDuSouvenir, pngSouvenirMeme, SouvenirMeme } from "../mini-jeux/meme-pas-peur/SouvenirMeme";
import { pngSouvenirDessin, SouvenirDessin } from "../mini-jeux/trait-pour-trait/SouvenirDessin";
import { styleJoueur } from "../telephone/commun";
import { decrireSouvenir, lireAlbum, nomDeFichier, sousTitreAlbum, type LectureAlbum } from "./lecture-album";
import "./souvenirs.css";

/** L’image d’un modèle de mème passe par le serveur de jeu : sans lui, le téléphone ne pourrait pas l’enregistrer. */
function imageDe(s: Souvenir, serveur: string): string | undefined {
  const id = modeleDuSouvenir(s);
  return id === null ? undefined : `${serveur}/souvenirs/image/${id}`;
}

function UnSouvenir({ souvenir: s, serveur, fige }: { souvenir: Souvenir; serveur: string; fige?: boolean }) {
  return s.genre === "dessin" ? <SouvenirDessin souvenir={s} /> : <SouvenirMeme souvenir={s} image={imageDe(s, serveur)} fige={fige} />;
}

async function enImage(s: Souvenir, rang: number, serveur: string): Promise<File> {
  const png = await (s.genre === "dessin" ? pngSouvenirDessin(s) : pngSouvenirMeme(s, imageDe(s, serveur)));
  return new File([png], nomDeFichier(s, rang), { type: "image/png" });
}

/** Le menu du téléphone d’abord (« Enregistrer l’image » va dans les photos) ; sans lui, un téléchargement. Faux : menu refermé. */
async function garder(fichiers: File[]): Promise<boolean> {
  if (navigator.canShare?.({ files: fichiers })) {
    try {
      await navigator.share({ files: fichiers });
      return true;
    } catch (e) {
      if ((e as { name?: string }).name === "AbortError") return false;
    }
  }
  for (const [i, f] of fichiers.entries()) {
    // Trop rapprochés, les téléchargements suivants sont ignorés par le navigateur.
    if (i > 0) await new Promise((suite) => setTimeout(suite, 350));
    const adresse = URL.createObjectURL(f);
    const lien = Object.assign(document.createElement("a"), { href: adresse, download: f.name });
    document.body.append(lien);
    lien.click();
    lien.remove();
    setTimeout(() => URL.revokeObjectURL(adresse), 60_000);
  }
  return true;
}

/** L’album est au ciel du jeu tant qu’aucun auteur n’y a mis sa couleur. */
const CIEL = { ["--joueur" as string]: "var(--sol)" } as CSSProperties;

/** Rien à montrer, ou pas encore : Mira, et ce qui se passe. */
function SansImage({ titre, bas, children }: { titre: string; bas?: ReactNode; children?: ReactNode }) {
  return (
    <main className="tel bp-tel" style={CIEL}>
      <EcranCentre visuel={<Mira taille={200} />} titre={titre} bas={bas}>{children}</EcranCentre>
    </main>
  );
}

export function Album({ jeton }: { jeton: string }) {
  const [serveur, setServeur] = useState("");
  const [lecture, setLecture] = useState<LectureAlbum>({ etat: "attente" });
  const [essai, setEssai] = useState(0);
  useEffect(() => {
    let actif = true;
    void chargerConfig().then(async ({ portServeur }) => {
      const base = urlServeurHttp(portServeur);
      const lu = await lireAlbum(base, jeton);
      if (!actif) return;
      setServeur(base);
      setLecture(lu);
    });
    return () => {
      actif = false;
    };
  }, [jeton, essai]);
  if (lecture.etat === "pret") return <PagesAlbum album={lecture.album} serveur={serveur} />;
  if (lecture.etat === "attente") return <SansImage titre="On ouvre l’album…" />;
  if (lecture.etat === "introuvable") return <SansImage titre="Cet album n’existe pas">Reprends le lien sur la télé, ou sur ton téléphone à la fin de la partie.</SansImage>;
  return (
    <SansImage titre="L’album ne répond pas" bas={<Bouton large onClick={() => { setLecture({ etat: "attente" }); setEssai((n) => n + 1); }}>Réessayer</Bouton>}>
      Il faut être sur le même Wi-Fi que la télé, avec le jeu allumé.
    </SansImage>
  );
}

/** L’album ouvert. `serveur` : adresse du serveur de jeu, d’où viennent les images des mèmes. */
export function PagesAlbum({ album, serveur }: { album: AlbumSouvenirs; serveur: string }) {
  const liste = useRef<HTMLUListElement>(null);
  const [grand, setGrand] = useState<number | null>(null);
  /** Ce qui s’enregistre, puis ce qui vient de l’être : un numéro, ou « tout ». */
  const [enCours, setEnCours] = useState<number | "tout" | null>(null);
  const [fini, setFini] = useState<number | "tout" | null>(null);
  const [fait, setFait] = useState(0);
  const [rate, setRate] = useState<string | null>(null);
  const { souvenirs } = album;

  const enregistrer = async (quoi: number | "tout") => {
    if (enCours !== null) return;
    setEnCours(quoi);
    setFini(null);
    setRate(null);
    setFait(0);
    const rangs = quoi === "tout" ? souvenirs.map((_, i) => i) : [quoi];
    const fichiers: File[] = [];
    // Une par une : préparer trente images d’un coup viderait la mémoire d’un petit téléphone.
    for (const i of rangs) {
      const f = await enImage(souvenirs[i]!, i, serveur).catch(() => null);
      if (f) fichiers.push(f);
      setFait((n) => n + 1);
    }
    const parti = fichiers.length > 0 && (await garder(fichiers).catch(() => false));
    const rates = rangs.length - fichiers.length;
    if (rates > 0) setRate(rangs.length === 1 ? "Cette image n’a pas pu être préparée. Réessaie, ou fais une capture d’écran." : `${rates} image${rates > 1 ? "s" : ""} sur ${rangs.length} n’${rates > 1 ? "ont" : "a"} pas pu être préparée${rates > 1 ? "s" : ""}.`);
    else if (parti) setFini(quoi);
    setEnCours(null);
  };
  const etatDe = (quoi: number | "tout") => (enCours === quoi ? "attente" : fini === quoi ? "fait" : "repos");
  useEffect(() => {
    if (fini === null) return;
    const id = setTimeout(() => setFini(null), 2000);
    return () => clearTimeout(id);
  }, [fini]);
  useEffect(() => {
    if (!rate) return;
    const id = setTimeout(() => setRate(null), 6000);
    return () => clearTimeout(id);
  }, [rate]);

  // Chaque image s’ouvre la première fois qu’on arrive dessus.
  useEffect(() => {
    const vue = new IntersectionObserver((entrees) => {
      for (const e of entrees) if (e.isIntersecting) (e.target as HTMLElement).dataset.vu = "";
    });
    for (const page of liste.current?.children ?? []) vue.observe(page);
    return () => vue.disconnect();
  }, [souvenirs]);

  // L’album attend, derrière, au souvenir qu’on regardait en dernier. Le focus y revient quand la boîte est partie, s’il en
  // venait : au doigt, un iPhone n’en donne pas, et l’image se retrouverait encadrée.
  const auFocus = useRef(false);
  const ouvrir = (rang: number, image: HTMLElement) => {
    auFocus.current = document.activeElement === image;
    setGrand(rang);
  };
  const fermer = (rang: number) => {
    setGrand(null);
    const page = liste.current?.children[rang];
    page?.scrollIntoView({ block: "center" });
    if (auFocus.current) setTimeout(() => page?.querySelector<HTMLElement>(".souvenir__voir")?.focus({ preventScroll: true }), 300);
  };

  const avis = <Presence>{rate && <Message variante="erreur">{rate}</Message>}</Presence>;
  if (souvenirs.length === 0) return <SansImage titre="Album vide">Personne n’a dessiné ni écrit de mème pendant cette partie.</SansImage>;
  return (
    <main className="souvenirs" style={CIEL}>
      <header className="souvenirs__tete">
        <h1>Nos souvenirs</h1>
        <p>{sousTitreAlbum(album)}</p>
        <span className="souvenirs__mira"><Mira taille={156} /></span>
      </header>
      {souvenirs.length > 1 && (
        <div className="souvenirs__tout bp-papier">
          <Bouton large etat={etatDe("tout")} icone={<Icone nom="enregistrer" />} onClick={() => void enregistrer("tout")}>
            {enCours === "tout" ? `${fait} sur ${souvenirs.length}` : fini === "tout" ? "C’est fait" : "Tout enregistrer"}
          </Bouton>
        </div>
      )}
      <ul ref={liste} className="souvenirs__liste">
        {souvenirs.map((s, i) => (
          <li key={s.id} className={`souvenir souvenir--${s.genre}`} style={styleJoueur(s.auteur.couleur)}>
            <div className="souvenir__cadre">
              <UnSouvenir souvenir={s} serveur={serveur} fige />
              <button type="button" className="souvenir__voir" aria-label={`Agrandir. ${decrireSouvenir(s)}`} onClick={(e) => ouvrir(i, e.currentTarget)} />
              <Bouton variante="secondaire" taille="carre" className="souvenir__garder" aria-label={`Enregistrer. ${decrireSouvenir(s)}`} etat={etatDe(i)} onClick={() => void enregistrer(i)}>
                {etatDe(i) === "repos" && <Icone nom="enregistrer" taille={30} />}
              </Bouton>
            </div>
          </li>
        ))}
      </ul>
      <Presence>
        {grand !== null && <EnGrand souvenirs={souvenirs} depart={grand} serveur={serveur} fermer={fermer} etatDe={etatDe} garder={(rang) => void enregistrer(rang)} message={avis} />}
      </Presence>
      <div className="souvenirs__message">{grand === null && avis}</div>
    </main>
  );
}

interface PropsEnGrand {
  souvenirs: AlbumSouvenirs["souvenirs"];
  depart: number;
  serveur: string;
  fermer: (rang: number) => void;
  etatDe: (rang: number) => "repos" | "attente" | "fait";
  garder: (rang: number) => void;
  message: ReactNode;
}

/** Tirée de plus que ça vers le bas, la page se ferme. */
const COURSE_PX = 90;

/** Un souvenir seul, en grand, animé. On passe au suivant du doigt ou par les flèches ; tiré vers le bas, il se referme. */
function EnGrand({ souvenirs, depart, serveur, fermer, etatDe, garder: enregistrer, message }: PropsEnGrand) {
  const boite = useRef<HTMLDialogElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const piste = useRef<HTMLUListElement>(null);
  const prise = useRef<number | null>(null);
  const [rang, setRang] = useState(depart);
  const dernier = souvenirs.length - 1;

  useEffect(() => {
    if (!boite.current || boite.current.open) return;
    boite.current.showModal();
    page.current?.focus({ preventScroll: true });
    piste.current?.scrollTo({ left: depart * piste.current.clientWidth, behavior: "instant" });
  }, [depart]);

  const aller = (cible: number) => piste.current?.scrollTo({ left: Math.min(dernier, Math.max(0, cible)) * piste.current.clientWidth });

  // De côté, c’est la piste qui défile : le navigateur annule alors ce geste (`touch-action: pan-x`). Vers le bas, il est à nous.
  const tirer = (e: PointerEvent<HTMLDivElement>) => {
    const p = page.current;
    if (!p || e.pointerType === "mouse" || !e.isPrimary) return;
    if (e.type === "pointerdown") prise.current = e.clientY;
    if (prise.current === null) return;
    const course = Math.max(0, e.clientY - prise.current);
    if (e.type === "pointermove") {
      p.dataset.tenue = "";
      p.style.translate = `0 ${course}px`;
    }
    if (e.type === "pointerup" || e.type === "pointercancel") {
      prise.current = null;
      delete p.dataset.tenue;
      p.style.translate = "";
      if (e.type === "pointerup" && course > COURSE_PX) fermer(rang);
    }
  };

  return (
    <dialog
      ref={boite}
      className="souvenir-grand"
      aria-label={decrireSouvenir(souvenirs[rang]!)}
      onCancel={(e) => {
        e.preventDefault();
        fermer(rang);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") aller(rang + 1);
        if (e.key === "ArrowLeft") aller(rang - 1);
      }}
    >
      <div className="souvenir-grand__voile" />
      <div ref={page} className="souvenir-grand__page" tabIndex={-1} onPointerDown={tirer} onPointerMove={tirer} onPointerUp={tirer} onPointerCancel={tirer}>
        {/* Le rang est borné : sur un iPhone, la piste se tire au-delà de ses bouts. */}
        <ul ref={piste} className="souvenir-grand__piste" onScroll={(e) => setRang(Math.min(dernier, Math.max(0, Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))))}>
          {souvenirs.map((s, i) => (
            <li key={s.id} className={`souvenir--${s.genre}`} style={styleJoueur(s.auteur.couleur)} inert={i !== rang}>
              {/* Les voisins sont déjà là quand le doigt les amène ; les autres ne coûtent rien. */}
              {Math.abs(i - rang) <= 1 && <UnSouvenir souvenir={s} serveur={serveur} />}
            </li>
          ))}
        </ul>
        <div className="souvenir-grand__tete">
          <span>{souvenirs.length > 1 && <>{rang + 1}<span className="sr-only"> sur </span><span aria-hidden="true">/</span>{souvenirs.length}</>}</span>
          <button type="button" className="bouton-entete" aria-label="Fermer" onClick={() => fermer(rang)}><Icone nom="croix" taille={30} /></button>
        </div>
        {/* Ici, et pas dans la page : une boîte modale recouvre tout le reste. */}
        <div className="souvenir-grand__message">{message}</div>
        <div className="souvenir-grand__bas">
          {dernier > 0 && <Bouton variante="secondaire" taille="carre" aria-label="Précédent" disabled={rang === 0} onClick={() => aller(rang - 1)}><Icone nom="gauche" /></Bouton>}
          <Bouton large variante="secondaire" taille="moyen" etat={etatDe(rang)} onClick={() => enregistrer(rang)}>{etatDe(rang) === "fait" ? "C’est fait" : "Enregistrer"}</Bouton>
          {dernier > 0 && <Bouton variante="secondaire" taille="carre" aria-label="Suivant" disabled={rang === dernier} onClick={() => aller(rang + 1)}><Icone nom="droite" /></Bouton>}
        </div>
      </div>
    </dialog>
  );
}

// Aperçus des modèles 3D de la vitrine : une seule visionneuse cachée les rend l’un après l’autre (un seul contexte
// WebGL pour 219 modèles), et les images restent dans IndexedDB d’une visite à l’autre. Clé : chemin et taille du
// fichier, donc un modèle refait est rendu de nouveau.

type Rendu = HTMLElement & { src: string; toBlob(options?: { mimeType?: string }): Promise<Blob> };

const memoire = new Map<string, Promise<string | null>>();
const file: (() => Promise<void>)[] = [];
let occupe = false;
let rendu: Rendu | null = null;

function base(): Promise<IDBDatabase | null> {
  return new Promise((resoudre) => {
    const ouverture = indexedDB.open("vitrine-apercus", 1);
    ouverture.onupgradeneeded = () => ouverture.result.createObjectStore("images");
    ouverture.onsuccess = () => resoudre(ouverture.result);
    ouverture.onerror = () => resoudre(null);
  });
}

async function lire(cle: string): Promise<Blob | null> {
  const db = await base();
  if (!db) return null;
  return new Promise((resoudre) => {
    const req = db.transaction("images").objectStore("images").get(cle);
    req.onsuccess = () => resoudre(req.result instanceof Blob ? req.result : null);
    req.onerror = () => resoudre(null);
  });
}

async function ecrire(cle: string, image: Blob): Promise<void> {
  const db = await base();
  db?.transaction("images", "readwrite").objectStore("images").put(image, cle);
}

async function visionneuse(): Promise<Rendu> {
  if (rendu) return rendu;
  await import("@google/model-viewer");
  const mv = document.createElement("model-viewer") as Rendu;
  // Visible pour le navigateur (sinon model-viewer ne dessine rien), invisible pour l’œil.
  mv.setAttribute("style", "position:fixed;right:0;bottom:0;width:320px;height:320px;opacity:0;pointer-events:none;z-index:-1");
  mv.setAttribute("aria-hidden", "true");
  mv.setAttribute("interaction-prompt", "none");
  mv.setAttribute("shadow-intensity", "1");
  mv.setAttribute("exposure", "1.1");
  document.body.append(mv);
  rendu = mv;
  return mv;
}

async function rendre(url: string): Promise<Blob | null> {
  const mv = await visionneuse();
  const charge = new Promise<boolean>((resoudre) => {
    const fin = (ok: boolean) => {
      mv.removeEventListener("load", oui);
      mv.removeEventListener("error", non);
      clearTimeout(minuteur);
      resoudre(ok);
    };
    const oui = () => fin(true);
    const non = () => fin(false);
    const minuteur = setTimeout(() => fin(false), 20_000);
    mv.addEventListener("load", oui);
    mv.addEventListener("error", non);
  });
  mv.src = url;
  if (!(await charge)) return null;
  // Laisser passer deux images à l’écran : le modèle chargé n’est dessiné qu’à la suivante.
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  return mv.toBlob({ mimeType: "image/webp" }).catch(() => null);
}

async function suivant(): Promise<void> {
  if (occupe) return;
  const tache = file.shift();
  if (!tache) return;
  occupe = true;
  try {
    await tache();
  } finally {
    occupe = false;
    void suivant();
  }
}

/** Adresse d’une image de l’aperçu du modèle (`null` s’il n’a pas pu être rendu). */
export function apercuModele(url: string, octets: number): Promise<string | null> {
  const cle = `${url}#${octets}`;
  let promesse = memoire.get(cle);
  if (!promesse) {
    promesse = (async () => {
      const deja = await lire(cle);
      if (deja) return URL.createObjectURL(deja);
      return new Promise<string | null>((resoudre) => {
        file.push(async () => {
          const image = await rendre(url);
          if (image) void ecrire(cle, image);
          resoudre(image ? URL.createObjectURL(image) : null);
        });
        void suivant();
      });
    })();
    memoire.set(cle, promesse);
  }
  return promesse;
}

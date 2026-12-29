// Un souvenir (dessin, mème) en image PNG, pour l’enregistrer sur le téléphone. Tout se dessine dans un canvas, sur le téléphone :
// le serveur ne fabrique aucune image.

/** Largeur de l’image. Celle d’un écran de téléphone, en pleine définition. */
export const LARGEUR_PNG = 1080;
/** La ligne du bas : qui l’a fait, et à quel jeu. */
export const PIED_PNG = 96;

/** Couleurs et polices du jeu, lues dans la page : un canvas ne connaît pas `var(…)`. */
export function jeton(nom: `--${string}`): string {
  return getComputedStyle(document.documentElement).getPropertyValue(nom).trim();
}

/** Prépare une image de cette hauteur, plus le pied. Les polices sont chargées : sans elles, le canvas écrit en Arial sans prévenir. */
export async function preparerPng(hauteur: number): Promise<{ toile: HTMLCanvasElement; dessin: CanvasRenderingContext2D }> {
  const toile = document.createElement("canvas");
  toile.width = LARGEUR_PNG;
  toile.height = Math.round(hauteur) + PIED_PNG;
  const dessin = toile.getContext("2d");
  if (!dessin) throw new Error("Ce téléphone ne sait pas préparer l’image.");
  await Promise.all([document.fonts.load(`800 40px ${jeton("--police-texte")}`), document.fonts.load(`800 40px ${jeton("--police-titre")}`)]).catch(() => undefined);
  return { toile, dessin };
}

/** Écrit la ligne du bas, puis rend l’image. */
export function finirPng(toile: HTMLCanvasElement, dessin: CanvasRenderingContext2D, gauche: string): Promise<Blob> {
  const milieu = toile.height - PIED_PNG / 2;
  dessin.fillStyle = jeton("--c-nuit");
  dessin.fillRect(0, toile.height - PIED_PNG, toile.width, PIED_PNG);
  dessin.fillStyle = jeton("--c-lampe");
  dessin.textBaseline = "middle";
  dessin.textAlign = "right";
  dessin.font = `800 30px ${jeton("--police-titre")}`;
  const marque = "Blink Party";
  dessin.fillText(marque, toile.width - 36, milieu);
  const place = toile.width - 36 - dessin.measureText(marque).width - 36 - 36;
  dessin.textAlign = "left";
  dessin.font = `700 38px ${jeton("--police-texte")}`;
  // `maxWidth` resserre un texte trop long au lieu de le couper.
  dessin.fillText(gauche, 36, milieu, place);
  return new Promise((ok, non) => toile.toBlob((image) => (image ? ok(image) : non(new Error("L’image n’a pas pu être préparée."))), "image/png"));
}

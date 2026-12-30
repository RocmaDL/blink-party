// Un souvenir (dessin, mème) en image PNG, pour l’enregistrer sur le téléphone. Tout se dessine dans un canvas, sur le téléphone :
// le serveur ne fabrique aucune image.

/** Largeur de l’image. Celle d’un écran de téléphone, en pleine définition. */
export const LARGEUR_PNG = 1080;
/** Le bas de l’image : qui l’a fait, et le logo du jeu. */
export const PIED_PNG = 132;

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

/** Le logo du jeu, ou rien : sans lui, son nom s’écrit à la place. */
function chargerLogo(): Promise<HTMLImageElement | null> {
  return new Promise((ok) => {
    const logo = new Image();
    logo.onload = () => ok(logo);
    logo.onerror = () => ok(null);
    logo.src = "/da/logo-horizontal-lampe.svg";
  });
}

/** Écrit le bas de l’image, puis la rend. */
export async function finirPng(toile: HTMLCanvasElement, dessin: CanvasRenderingContext2D, gauche: string): Promise<Blob> {
  const milieu = toile.height - PIED_PNG / 2;
  dessin.fillStyle = jeton("--sol");
  dessin.fillRect(0, toile.height - PIED_PNG, toile.width, PIED_PNG);
  dessin.fillStyle = jeton("--encre");
  dessin.textBaseline = "middle";
  const logo = await chargerLogo();
  const [l, h] = [330, 72];
  if (logo) dessin.drawImage(logo, toile.width - 40 - l, milieu - h / 2, l, h);
  else {
    dessin.textAlign = "right";
    dessin.font = `800 48px ${jeton("--police-titre")}`;
    dessin.fillText("Blink Party", toile.width - 40, milieu, l);
  }
  dessin.textAlign = "left";
  // Un long mot rapetisse d’abord ; `maxWidth` resserre ce qui dépasse encore, au lieu de le couper.
  const place = toile.width - l - 120;
  let corps = 48;
  do dessin.font = `800 ${corps}px ${jeton("--police-titre")}`;
  while (dessin.measureText(gauche).width > place && (corps -= 2) > 34);
  dessin.fillText(gauche, 40, milieu, place);
  return new Promise((ok, non) => toile.toBlob((image) => (image ? ok(image) : non(new Error("L’image n’a pas pu être préparée."))), "image/png"));
}

// Les annonces de l’outil de secours, une à la fois : la télé n’est pas un journal.

import { useEffect, useState } from "react";

/**
 * Les phrases arrivées depuis la dernière fois. Le serveur en garde trois au plus, quelques secondes chacune : la liste glisse, une
 * place n’y veut donc rien dire, et la même phrase peut revenir.
 */
export function nouvelles(avant: readonly string[], apres: readonly string[]): string[] {
  let depuis = 0;
  let connues = 0;
  while (connues < apres.length) {
    const j = avant.indexOf(apres[connues]!, depuis);
    if (j < 0) break;
    depuis = j + 1;
    connues += 1;
  }
  return apres.slice(connues);
}

/** Le temps de lire une phrase depuis le canapé : 1 s, puis 60 ms par signe. */
export const lectureMs = (texte: string): number => Math.min(7000, Math.max(2400, 1000 + 60 * texte.length));

/** L’œil met 420 ms à s’ouvrir ; il lui en faut 400 pour se fermer avant l’annonce suivante. */
const OUVERTURE_MS = 420;
const FERMETURE_MS = 400;

interface UneAnnonce { id: number; texte: string }

/** L’annonce à montrer, ou rien. Elle reste tant que le serveur la garde, sauf si une autre attend et qu’on a eu le temps de la lire. */
export function useFileAnnonces(liste: readonly string[]): UneAnnonce | undefined {
  const [s, setS] = useState<{ vues: readonly string[]; file: UneAnnonce[]; n: number }>({ vues: [], file: [], n: 0 });
  if (liste.join("\n") !== s.vues.join("\n")) {
    const neuves = nouvelles(s.vues, liste).map((texte, i) => ({ id: s.n + i, texte }));
    setS({ vues: liste, file: [...s.file, ...neuves], n: s.n + neuves.length });
  }
  const tete = s.file[0];
  const [lue, setLue] = useState(-1);
  const part = tete !== undefined && lue === tete.id && (s.file.length > 1 || !liste.includes(tete.texte));
  useEffect(() => {
    if (!tete) return;
    const t = setTimeout(() => setLue(tete.id), OUVERTURE_MS + lectureMs(tete.texte));
    return () => clearTimeout(t);
  }, [tete]);
  useEffect(() => {
    if (!part) return;
    const t = setTimeout(() => setS((x) => ({ ...x, file: x.file.slice(1) })), FERMETURE_MS);
    return () => clearTimeout(t);
  }, [part]);
  return part ? undefined : tete;
}

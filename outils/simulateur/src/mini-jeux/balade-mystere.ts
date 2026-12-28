import type { MessageBaladeMystere, VueTelephoneBaladeMystere } from "@blink/shared";
import type { ModuleReponseMiniJeu } from "./registre.js";

function devinette(vue: unknown): Extract<VueTelephoneBaladeMystere, { etape: "devinette" }> | null {
  const v = vue as VueTelephoneBaladeMystere | null;
  return v?.etape === "devinette" ? v : null;
}

export const baladeMystere: ModuleReponseMiniJeu = {
  id: "balade-mystere",
  manche: (vue) => devinette(vue)?.manche ?? 0,
  // La carte n’ouvre qu’une fois la vidéo chargée (`ouvertA`, heure du serveur : la même que celle du simulateur en local).
  // Une réponse trop rapide couperait la vidéo : on la laisse tourner, comme un joueur qui cherche des indices.
  attenteMs: (vue) => Math.max(0, (devinette(vue)?.ouvertA ?? 0) - Date.now()) + 12_000 + Math.random() * 8000,
  creerMessage(vue): MessageBaladeMystere | null {
    const v = devinette(vue);
    return v ? { manche: v.manche, lat: Math.random() * 100 - 40, lon: Math.random() * 300 - 150 } : null;
  },
};

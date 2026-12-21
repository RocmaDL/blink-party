// Les mini-jeux d’exemple (iframe) passent le même banc de conformité que ceux du registre de production.
import { MODULES_EXEMPLES, REGISTRE_MINI_JEUX } from "../src/mini-jeux/index.js";
import type { ModuleMiniJeu } from "../src/mini-jeux/contrat.js";
import { verifierConformiteMiniJeu } from "./conformite/banc.js";
import { brancherDesignWeb } from "./conformite/design-web.js";

brancherDesignWeb();

// Les exemples ne sont pas au registre de production : on les y ajoute le temps de ce fichier de test.
for (const module of MODULES_EXEMPLES) {
  (REGISTRE_MINI_JEUX as Map<string, ModuleMiniJeu>).set(module.declaration.id, module);
  verifierConformiteMiniJeu(module);
}

// Banc de conformité : une suite par module du registre (voir tests/conformite/banc.ts).
import { REGISTRE_MINI_JEUX } from "../src/mini-jeux/index.js";
import { verifierConformiteMiniJeu } from "./conformite/banc.js";

for (const module of [...REGISTRE_MINI_JEUX.values()]) verifierConformiteMiniJeu(module);

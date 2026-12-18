import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = dirname(fileURLToPath(import.meta.url));
const themes = [
  "france",
  "cinema-series",
  "musique",
  "sport",
  "jeux",
  "cuisine-du-monde",
  "sciences-quotidien",
  "art",
  "records-amusants",
  "expressions-francaises",
];
const specifications = [
  {
    file: "quiz-eclair.json",
    minimum: 144,
    themeMinimum: 14,
    themeMaximum: 15,
    textFields: ["question"],
    max: { question: 120, choix: 36 },
    validate: (item) =>
      required(item, ["question", "choix", "bonneReponse", "source", "difficulte", "theme", "verifie"]) &&
      typeof item.question === "string" &&
      Array.isArray(item.choix) &&
      item.choix.length === 4 &&
      item.choix.every((choice) => typeof choice === "string" && choice.trim()) &&
      new Set(item.choix.map((choice) => choice.normalize("NFC").toLocaleLowerCase("fr").trim())).size === 4 &&
      Number.isInteger(item.bonneReponse) &&
      item.bonneReponse >= 0 &&
      item.bonneReponse < 4 &&
      item.verifie === true &&
      validFact(item),
  },
  {
    file: "faux-fait.json",
    minimum: 48,
    themeMinimum: 4,
    themeMaximum: 5,
    textFields: ["question"],
    max: { question: 120, reponse: 64 },
    validate: (item) =>
      required(item, ["question", "reponse", "source", "difficulte", "theme", "verifie"]) &&
      typeof item.question === "string" &&
      typeof item.reponse === "string" &&
      item.verifie === true &&
      validFact(item),
  },
  {
    file: "mot-de-travers.json",
    minimum: 72,
    textFields: ["motA", "motB"],
    max: { motA: 24, motB: 24 },
    validate: (item) =>
      required(item, ["motA", "motB"]) &&
      typeof item.motA === "string" &&
      typeof item.motB === "string",
  },
  {
    file: "vente-aux-encheres.json",
    minimum: 48,
    textFields: ["objet"],
    max: { objet: 64 },
    validate: (item) => required(item, ["objet"]) && typeof item.objet === "string",
  },
  {
    file: "legende-truquee.json",
    minimum: 48,
    textFields: ["consigne"],
    max: { consigne: 100 },
    validate: (item) =>
      required(item, ["consigne"]) && typeof item.consigne === "string",
  },
];

function required(item, fields) {
  return fields.every(
    (field) =>
      Object.hasOwn(item, field) &&
      (typeof item[field] === "string"
        ? item[field].trim().length > 0
        : item[field] !== null),
  );
}

function validFact(item) {
  return (
    Number.isInteger(item.difficulte) &&
    item.difficulte >= 1 &&
    item.difficulte <= 3 &&
    typeof item.source === "string" &&
    URL.canParse(item.source) &&
    item.source.startsWith("https://")
  );
}

function normalize(text) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("fr")
    .replace(/[’']/gu, "")
    .replace(/[^\p{Letter}\p{Number}]+/gu, " ")
    .trim();
}

const errors = [];
const seenIds = new Set();
const seenTexts = new Map();
const summary = [];

for (const spec of specifications) {
  let data;
  try {
    data = JSON.parse(await readFile(resolve(root, spec.file), "utf8"));
  } catch (error) {
    errors.push(`${spec.file}: JSON illisible (${error.message})`);
    continue;
  }

  if (!data || typeof data !== "object" || !data.version?.trim?.()) {
    errors.push(`${spec.file}: champ "version" manquant ou invalide`);
  }
  if (!Array.isArray(data?.elements)) {
    errors.push(`${spec.file}: champ "elements" doit être un tableau`);
    continue;
  }
  if (data.elements.length < spec.minimum) {
    errors.push(
      `${spec.file}: ${data.elements.length} éléments, minimum ${spec.minimum}`,
    );
  }

  if (spec.themeMinimum !== undefined) {
    const themeCounts = Object.fromEntries(themes.map((theme) => [theme, 0]));
    for (const [index, item] of data.elements.entries()) {
      if (!themes.includes(item?.theme)) {
        errors.push(`${spec.file} élément ${index + 1}: thème invalide "${item?.theme}"`);
      } else {
        themeCounts[item.theme]++;
      }
    }
    for (const [theme, count] of Object.entries(themeCounts)) {
      if (count < spec.themeMinimum || count > spec.themeMaximum) {
        errors.push(
          `${spec.file}: thème "${theme}" présent ${count} fois (attendu ${spec.themeMinimum} à ${spec.themeMaximum})`,
        );
      }
    }
    if (spec.file === "quiz-eclair.json") {
      const planetRankQuestions = data.elements.filter((item) =>
        /quelle planète est la \d+(?:e|ème|ième)/iu.test(item?.question ?? ""),
      ).length;
      if (planetRankQuestions > 3) {
        errors.push(
          `${spec.file}: ${planetRankQuestions} questions de classement des planètes (maximum 3)`,
        );
      }
    }
  }

  for (const [index, item] of data.elements.entries()) {
    const label = `${spec.file} élément ${index + 1}`;
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      errors.push(`${label}: doit être un objet`);
      continue;
    }
    if (typeof item.id !== "string" || !item.id.trim()) {
      errors.push(`${label}: identifiant manquant`);
    } else {
      const key = item.id;
      if (seenIds.has(key)) errors.push(`${label}: identifiant dupliqué "${item.id}"`);
      seenIds.add(key);
    }
    if (!spec.validate(item)) errors.push(`${label}: champs obligatoires invalides`);

    for (const [field, limit] of Object.entries(spec.max)) {
      const values = field === "choix" ? item.choix ?? [] : [item[field]];
      for (const value of values) {
        if (typeof value !== "string") continue;
        if (value.length > limit) {
          errors.push(`${label}.${field}: ${value.length} caractères (maximum ${limit})`);
        }
      }
    }
    for (const field of spec.textFields) {
      const values = [item[field]];
      for (const value of values) {
        if (typeof value !== "string" || !value.trim()) continue;
        const key = normalize(value);
        const previous = seenTexts.get(key);
        if (previous) errors.push(`${label}.${field}: doublon de texte avec ${previous}`);
        else seenTexts.set(key, `${label}.${field}`);
      }
    }
  }
  summary.push(`${spec.file}: ${data.elements.length}`);
}

if (errors.length) {
  console.error(`Échec : ${errors.length} erreur(s).`);
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log("Validation réussie — " + summary.join(", ") + " éléments.");
}

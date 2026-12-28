import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

// Adresse IP du PC sur le réseau local : nécessaire pour ouvrir le site en développement depuis un téléphone.
const ipLocale = process.env.HOST_LAN_IP;

const production = process.env.NODE_ENV === "production";

// Version du site, la même dans les pages et dans /api/config (voir src/lib/version-site.ts). Gardée dans l’environnement :
// les processus lancés par la compilation relisent ce fichier et doivent trouver la même.
if (production) process.env.BLINK_VERSION_SITE ??= String(Date.now());

const config: NextConfig = {
  env: { NEXT_PUBLIC_VERSION_SITE: production ? (process.env.BLINK_VERSION_SITE ?? "") : "" },
  // Répertoire de sortie : `.next` par défaut ; une vérification de build peut en utiliser un autre sans gêner le serveur de développement.
  distDir: process.env.BLINK_DIST_DIR ?? ".next",
  transpilePackages: ["@blink/shared"],
  // Pages de développement (/dev/…) : leurs fichiers portent l’extension « dev.tsx » / « dev.ts » (page.dev.tsx,
  // route.dev.ts). Hors production seulement, Next les prend pour des pages : le build de production ne les voit pas.
  pageExtensions: production ? ["tsx", "ts", "jsx", "js"] : ["dev.tsx", "dev.ts", "tsx", "ts", "jsx", "js"],
  // Le mode « jouer seul » (développement) charge dans le navigateur le code pur du module serveur du mini-jeu.
  experimental: { agentUpgrade: false, externalDir: true },
  // Les jeux embarqués vivent dans une iframe sandbox sans origine : pour charger leurs propres fichiers (fetch d’un
  // .wasm ou d’un .pck Godot), les ressources de `public/mini-jeux/` portent un en-tête CORS ouvert (fichiers publics).
  async headers() {
    return [
      {
        // Toutes les pages. `frame-ancestors 'self'` ne regarde que les ancêtres du document : les iframes de la télé
        // (plateau Godot, mini-jeux sandboxées sans origine) sont des enfants de la page, pas des ancêtres. Pas de
        // script-src : Next en développement utilise eval et Godot charge du wasm.
        source: "/:chemin*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
        ],
      },
      { source: "/mini-jeux/:chemin*", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
    ];
  },
  allowedDevOrigins: ipLocale ? [ipLocale] : [],
  // Pastille « N » de Next en développement : elle se posait sur l’image de la télé et sur le bouton du bas du téléphone.
  devIndicators: false,
  reactStrictMode: true,
  poweredByHeader: false,
  // Pas de fichiers AGENTS.md générés dans le dépôt.
  agentRules: false,
  // @blink/shared s’écrit à la manière ESM de TypeScript (`import "./x.js"` pour x.ts).
  // Turbopack ne fait pas cette correspondance : on utilise webpack (scripts dev et build) avec extensionAlias.
  webpack: (conf) => {
    conf.resolve = conf.resolve ?? {};
    conf.resolve.alias = { ...(conf.resolve.alias ?? {}), "@serveur": fileURLToPath(new URL("../server/src", import.meta.url)) };
    conf.resolve.extensionAlias = {
      ...(conf.resolve.extensionAlias ?? {}),
      ".js": [".ts", ".tsx", ".js"],
      ".mjs": [".mts", ".mjs"],
    };
    return conf;
  },
};

export default config;

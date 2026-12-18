import type { NextConfig } from "next";

// Adresse IP du PC sur le réseau local : nécessaire pour ouvrir le site en développement depuis un téléphone.
const ipLocale = process.env.HOST_LAN_IP;

const config: NextConfig = {
  transpilePackages: ["@blink/shared", "@blink/plateau3d"],
  allowedDevOrigins: ipLocale ? [ipLocale] : [],
  reactStrictMode: true,
  poweredByHeader: false,
  // Pas de fichiers AGENTS.md générés dans le dépôt.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // @blink/shared et @blink/plateau3d s’écrivent à la manière ESM de TypeScript (`import "./x.js"` pour x.ts).
  // Turbopack ne fait pas cette correspondance : on utilise webpack (scripts dev et build) avec extensionAlias.
  webpack: (conf) => {
    conf.resolve = conf.resolve ?? {};
    conf.resolve.extensionAlias = {
      ...(conf.resolve.extensionAlias ?? {}),
      ".js": [".ts", ".tsx", ".js"],
      ".mjs": [".mts", ".mjs"],
    };
    return conf;
  },
};

export default config;

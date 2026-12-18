// Configuration Prisma 7 : l’URL de la base vient de DATABASE_URL (pas de .env lu ici).
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    url: process.env.DATABASE_URL ?? "postgresql://blink:blink@localhost:5432/blink",
  },
});

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "StatutPartie" AS ENUM ('lobby', 'en_cours', 'terminee', 'abandonnee');

-- CreateTable
CREATE TABLE "Appareil" (
    "id" TEXT NOT NULL,
    "pseudo" TEXT,
    "astre" TEXT,
    "couleur" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vuLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Appareil_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Partie" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "statut" "StatutPartie" NOT NULL DEFAULT 'lobby',
    "reglages" JSONB NOT NULL,
    "toursTotal" INTEGER NOT NULL DEFAULT 0,
    "tourActuel" INTEGER NOT NULL DEFAULT 0,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "demarreLe" TIMESTAMP(3),
    "termineLe" TIMESTAMP(3),

    CONSTRAINT "Partie_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Participation" (
    "id" SERIAL NOT NULL,
    "partieId" TEXT NOT NULL,
    "joueurId" TEXT NOT NULL,
    "appareilId" TEXT,
    "pseudo" TEXT NOT NULL,
    "astre" TEXT NOT NULL,
    "couleur" TEXT NOT NULL,
    "estBot" BOOLEAN NOT NULL DEFAULT false,
    "rangFinal" INTEGER,
    "blinks" INTEGER NOT NULL DEFAULT 0,
    "pieces" INTEGER NOT NULL DEFAULT 0,
    "stats" JSONB,

    CONSTRAINT "Participation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Instantane" (
    "id" SERIAL NOT NULL,
    "partieId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "phase" TEXT NOT NULL,
    "tour" INTEGER NOT NULL,
    "etat" JSONB NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Instantane_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Evenement" (
    "id" BIGSERIAL NOT NULL,
    "partieId" TEXT NOT NULL,
    "tour" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "contenu" JSONB NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Evenement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Partie_code_idx" ON "Partie"("code");

-- CreateIndex
CREATE INDEX "Partie_statut_idx" ON "Partie"("statut");

-- CreateIndex
CREATE INDEX "Participation_appareilId_idx" ON "Participation"("appareilId");

-- CreateIndex
CREATE UNIQUE INDEX "Participation_partieId_joueurId_key" ON "Participation"("partieId", "joueurId");

-- CreateIndex
CREATE INDEX "Instantane_partieId_id_idx" ON "Instantane"("partieId", "id");

-- CreateIndex
CREATE INDEX "Evenement_partieId_tour_idx" ON "Evenement"("partieId", "tour");

-- AddForeignKey
ALTER TABLE "Participation" ADD CONSTRAINT "Participation_partieId_fkey" FOREIGN KEY ("partieId") REFERENCES "Partie"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Participation" ADD CONSTRAINT "Participation_appareilId_fkey" FOREIGN KEY ("appareilId") REFERENCES "Appareil"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Instantane" ADD CONSTRAINT "Instantane_partieId_fkey" FOREIGN KEY ("partieId") REFERENCES "Partie"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evenement" ADD CONSTRAINT "Evenement_partieId_fkey" FOREIGN KEY ("partieId") REFERENCES "Partie"("id") ON DELETE CASCADE ON UPDATE CASCADE;


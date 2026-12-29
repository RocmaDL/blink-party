-- CreateTable
CREATE TABLE "Souvenir" (
    "id" SERIAL NOT NULL,
    "partieId" TEXT NOT NULL,
    "jeton" TEXT NOT NULL,
    "genre" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "pseudo" TEXT NOT NULL,
    "couleur" TEXT NOT NULL,
    "coeurs" INTEGER,
    "donnees" JSONB NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Souvenir_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImageFond" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "contenu" BYTEA NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ImageFond_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Souvenir_partieId_idx" ON "Souvenir"("partieId");

-- CreateIndex
CREATE INDEX "Souvenir_jeton_id_idx" ON "Souvenir"("jeton", "id");

-- AddForeignKey
ALTER TABLE "Souvenir" ADD CONSTRAINT "Souvenir_partieId_fkey" FOREIGN KEY ("partieId") REFERENCES "Partie"("id") ON DELETE CASCADE ON UPDATE CASCADE;

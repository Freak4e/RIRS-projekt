CREATE TABLE "vloga_po_meri" (
    "id" SERIAL NOT NULL,
    "naziv" TEXT NOT NULL,
    "opis" TEXT,
    "prednost" INTEGER NOT NULL DEFAULT 0,
    "pravice" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "prepovedi" TEXT[] DEFAULT ARRAY[]::TEXT[],
    CONSTRAINT "vloga_po_meri_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "vloga_po_meri_naziv_key" ON "vloga_po_meri"("naziv");

CREATE TABLE "_UporabnikToVlogaPoMeri" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,
    CONSTRAINT "_UporabnikToVlogaPoMeri_AB_pkey" PRIMARY KEY ("A", "B")
);

CREATE INDEX "_UporabnikToVlogaPoMeri_B_index" ON "_UporabnikToVlogaPoMeri"("B");

ALTER TABLE "_UporabnikToVlogaPoMeri"
ADD CONSTRAINT "_UporabnikToVlogaPoMeri_A_fkey" FOREIGN KEY ("A") REFERENCES "Uporabnik"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "_UporabnikToVlogaPoMeri"
ADD CONSTRAINT "_UporabnikToVlogaPoMeri_B_fkey" FOREIGN KEY ("B") REFERENCES "vloga_po_meri"("id") ON DELETE CASCADE ON UPDATE CASCADE;

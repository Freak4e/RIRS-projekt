# Specifikacija: statistika knjižnih projektov (US-11)

## Cilj

Glavnemu uredniku in administratorju omogočiti hiter statistični pregled
knjižnega programa brez izvoza podatkov v zunanja orodja.

## Zahteve

1. Statistika je dostopna samo prijavljenemu administratorju ali glavnemu
   uredniku.
2. Uporabnik lahko pregled omeji z vključnim razponom let izdaje.
3. Pregled prikaže število vseh, praznih, tekočih in izpolnjenih projektov ter
   povprečno izpolnjenost.
4. Pregled prikaže osnovno analizo številskih stolpcev: povprečno maloprodajno
   ceno, vsoto subvencij in število subvencioniranih projektov.
5. Rezultati so razdeljeni tudi po letih izdaje; projekti brez leta so prikazani
   ločeno.
6. API validira oba filtra in zavrne neveljaven ali obrnjen razpon.

## Sprejemni kriteriji

- `GET /api/projekti/statistika` brez filtrov vrne statistiko vseh projektov.
- Parametra `letoOd` in `letoDo` omejita izračun na izbrani razpon.
- Neprijavljen klic vrne `401`, urednik brez vodstvene vloge pa `403`.
- Neštevilsko leto, leto zunaj razpona 1000–9999 ali `letoOd > letoDo` vrne
  `400` z razumljivim slovenskim sporočilom.
- Stran `/statistika` ima razumljiva stanja nalaganja, napake in praznega
  rezultata ter je uporabna na širini 320 px.
- Backend in frontend testi pokrijejo uspešen prikaz, validacijo in zavrnitev
  uporabnika brez pravic.

## Izven obsega

- napovedovanje prodaje, grafično izrisovanje prihodkov in dobička;
- shranjevanje prilagojenih poročil ali izvoz statistike;
- spremembe podatkovnega modela in migracij.

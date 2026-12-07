# Tehnični načrt

1. V projektni storitvi ponovno uporabiti obstoječi izračun izpolnjenosti in
   dodati agregiranje projektov po stanju, letu, ceni ter subvenciji.
2. Dodati zaščiteno pot `GET /api/projekti/statistika`, ki pred dostopom preveri
   vodstveno vlogo in validira neobvezna parametra `letoOd` in `letoDo`.
3. Dodati API teste za uspeh, filtre, neveljaven vhod, anonimni dostop in
   nezadostno vlogo.
4. Dodati odzivno stran `Statistika` s filtrom let, povzetkom, analizo številskih
   podatkov in tabelo po letih.
5. Povezavo do strani prikazati samo administratorju in glavnemu uredniku ter
   dodati teste nalaganja in napake.
6. Zagnati oba linta, oba nabora testov s pokritostjo in oba builda.

Nova funkcionalnost ne spreminja Prisma sheme. API izvaja en omejen `findMany`
in statistiko izračuna nad rezultatom, ker je pri trenutnem obsegu portala s tem
ohranjen enoten izračun izpolnjenosti projekta.

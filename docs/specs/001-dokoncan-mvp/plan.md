# Tehnični načrt

1. Utrditi avtorizacijo API-ja: omejiti brisanje projektov in dopolniti validirano upravljanje uporabnikov brez vračanja gesel.
2. Dodati Prisma model, API in stran za prilagojene vloge z dovoljenji, prepovedmi in prednostjo ter povezati izračun dovoljenj z dostopom do projektov.
3. Dodati stran uporabnikov za administratorja in glavnega urednika; obdržati obstoječi pregled urednikov kot imenik in vir za projektne dodelitve.
4. Preglede projektov, avtorjev in urednikov preoblikovati v semantične tabele z odzivnim prikazom, stanji in jasnimi primarnimi dejanji.
5. Projektni obrazec razdeliti v razumljive sklope, dodati pomoč pri poljih, osnovno odjemalsko validacijo in jasnejši prikaz dodeljenih sodelavcev.
6. Razširiti API in UI teste za nova dovoljenja, upravljanje vlog in razlage polj.
7. Dodati agentno dokumentacijo, skille, Codex hook/rules ter Playwright MCP; preveriti konfiguracijo in z MCP opraviti vsaj en lokalni pregled.
8. Zagnati lint, teste, build ter posodobiti README in dokazila. Pripraviti osnutek PR-opisa z orodjem/modelom, posegi in uporabo skilla.

Nova migracija samo doda model prilagojene vloge in povezovalno tabelo; obstoječih migracij ali podatkov ne prepisuje.

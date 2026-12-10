# Analys av påminnelser (skapad 2026-12-09)

Skripten läser bara; temporära tabeller försvinner när sessionen slutar. Kör med `sh run.sh <fil>`.

- `01-deltagare-15.sql` – alla deltagare (15 med målpåminnelser), jan–nov 2026.
- `02-urval-17-och-12.sql` – minst 7 dagar med data: 17 inkl. developer-konton, 12 utan.
- `03-ab-grupper.sql` – A/B-grupperna.
- `04-leverans.sh` – vad som går att säga om leverans.

## Metod och förbehåll
- **Klockan:** loggposter sparas som lokal tid utan tidszon och läses som UTC. Alla skript jämför mot påminnelsens tid i `Europe/Stockholm`. Antar att alla loggar i svensk tid. Tidigare beräkningar utan detta (t.ex. 0,03 %) var fel.
- **Träff:** loggpost inom 60 eller 90 minuter efter påminnelsen, av samma typ eller valfri typ. Jämförelse: samma klockslag 7 dagar före.
- **Påminnelsetillfälle:** en påminnelse räknas till samma tillfälle om den kommer inom W minuter efter den förra (servern skickade om påminnelser tills taket på två infördes 2026-12-08).
- **Leverans:** okänd. API:t loggar bara push som FCM/APNs avvisar, och sedan 2026-12-08. 92 % av målpåminnelserna går till iOS, medan alla loggade fel är `fcm: NotRegistered` (Android). Ett avdrag på 35 % är alltså ett antagande utan stöd i data. Godkänd push betyder inte att den visades. Redovisa gärna känslighet: träffandelen = träffar / (skickade × andel som nått fram).
- Urvalet "en vecka" = minst 7 olika dagar med någon data (AccelCounts, Journals, Telemetries, HeartRates, Positions) 2026.

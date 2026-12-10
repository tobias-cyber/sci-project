# Önskemål och kända problem

Uppskrivet 2026-12-08.

## Nästa appuppdatering
- Feedback-knapp under Inställningar som öppnar ett mejl till tobias.holmlund@ki.se.
- Lista över mottagna notiser (API:t har redan `GET /notification-events/:id`; manuella utskick sparas inte där i dag).
- Notiser till PineTime-klockan via Alert Notification Service `0x1811` (testa först att deltagarnas klockor tar emot dem, se "Att testa"). Appen (1.19.4+51) skriver i dag inte alls till `0x1811`/`0x2A46`, så det går inte utan appuppdatering.
- Larm och egna notisljud (ljud trots ljudlöst kräver särskilt tillstånd från Apple).
- Deltagarna ställer själva in medicinpåminnelser och egna klockslag.
- Egen sluttid för påminnelser, upp till dygnet runt.
- Appen skickar telefonens tidszon till servern.

## Klockan (PineTime, `../InfiniTime`)
Kräver ny programvara i klockan och en appuppdatering.
- Visa påminnelser som notiser på klockan. Vald riktning (2026-12-09): klockan sköter påminnelserna själv efter ett schema som appen skriver till den, i stället för att servern pushar via telefonen. Skälet: appen reagerar bara på pushen när den är öppen eller notisen trycks (`lib/app.dart`), och tysta pushar är inte tillförlitliga i bakgrunden.
  - Mall i firmware: `SystemTask::MaybeSendTimeToMoveReminder` (`src/systemtask/SystemTask.cpp`) bygger redan en `Notification` (titel + `\0` + text), kör `notificationManager.Push(...)`, väcker klockan och skickar `NewNotification`. Den larmar en gång per stillasittande period och bara om notisstatus är `On`.
  - Nytt: en `ReminderController` med lista (tid, veckodagar, text) sparad i filsystemet, med mönster från `AlarmController` (bara en tid i dag), och en ny BLE-egenskap för schemat (som `adafac00`/`adafac02`). Villkoret blir klockslag i stället för stillhet.
  - Appen skriver schemat när inställningarna ändras, och som reserv vid varje synk (klockan har bara en anslutning, appen ansluter bara vid synk). Ändringar når klockan först då.
  - Fungerar för fasta tider (medicin, egna klockslag, troligen tryckavlastning om den bygger på tider eller intervall från målet, ej utrett). Villkorliga påminnelser ("Dags att rulla" efter 55 min, "Ingen data") räknas ut på servern i `api/lib/cron.ts` och stannar där.
  - Servern ska sluta pusha de påminnelser som klockan tar över, annars dubbleras de. Klockans tid och lokala tidsskillnad sätts redan av appen, så tidszonsproblemet under "Kända problem" försvinner för dessa påminnelser.
  - Kräver ny firmware ut via DFU (`api/lib/routes/dfu/`). Alla deltagares klockor har samma firmware: Tobias flashar `pinetime-mcuboot-app-dfu-1.18.8` via nRF Connect på varje klocka innan den skickas ut (inte synligt i databasen: `Telemetries.firmwareVersion` är `NULL` för nästan alla rader, appen skickar inte med versionen). Observera att `../InfiniTime/CMakeLists.txt` säger 1.16.2, så 1.18.8 byggs troligen från annan gren eller tagg. Testa på en klocka med 1.18.8.
  - Frågor: klockan påminner redan efter 30 min stillhet ("Upp och rulla") medan servern pushar efter 55 min ("Dags att rulla"), alltså två påminnelser om samma sak. Var `timeToMoveStillMinutesThreshold` sätts och om den går att ändra per deltagare är inte utrett.
- Tryckavlastning direkt på klockan: registrera att den är gjord, eller starta den med timer.
- Rapportera smärta på klockan med slider, för de ställen där personen tidigare har rapporterat smärta.
- Registreringar sparas i klockan tills de synkats till loggboken (med rätt tidszon, se kända problem).

## Tidsanpassade påminnelser med svar på klocka och telefon (tillagt 2026-12-09)
Bakgrund (rättad 2026-12-09, se `analysis/reminders/README.md`): av 55 392 målpåminnelser (tryckavlastning/blåstömning, jan–nov 2026, 15 deltagare) följdes 0,14 % av en loggpost av samma typ inom 60 min och 0,25 % av valfri typ. Samma klockslag en vecka tidigare: 0,38 % (valfri typ). Ingen mätbar ökning, men leveransen är okänd. Deltagarna loggar glest: median 4 poster under första veckan. Tidigare siffror (0,03 %) jämförde loggbokens tid mot fel klocka och är fel.
1. Server (ingen appuppdatering): räkna ut en vanlig tid per deltagare och typ (de timmar med flest poster, senaste 14 dagarna) och skicka strax före den, inte om personen redan loggat. Dagens schema (`getNextReminder`, `api/lib/routes/goals/utils.ts`) som reserv tills minst 5 poster finns. Mät mot `pushAccepted`/`pushError` på `NotificationEvents` och jämför med samma klockslag dagen/veckan före.
2. Svar direkt i telefonens notis ("Gjort" / "Senare"): notiskategori med knappar (iOS) och åtgärdsknappar (Android) i appen, och rätt kategori i pushen (`api/lib/push/index.ts`). Kräver appuppdatering.
3. Svar på klockan: samma två svar som knappar i InfiniTime, sparade i klockan och synkade vid nästa anslutning (kräver ny firmware via DFU och appuppdatering, se "Klockan").
- Regler som gäller båda: ett svar ska stänga påminnelsen på den andra enheten, och samma svar får inte loggas två gånger (ett svars-id eller tid, så att servern kan avvisa dubbletter). "Senare" ska flytta nästa påminnelse (t.ex. 15–30 min) och räknas mot taket på två per tillfälle.
- Svaret skapar en loggpost av rätt typ med riktig tidpunkt, så att det syns i loggboken och i analysen.
- Spara svarskanal (klocka/telefon/öppnade appen) så att effekten kan mätas per kanal.

## Bara server
- Medicinpåminnelser och egna klockslag per person (inlagda av administratör).
- Skicka påminnelser efter varje persons tidszon (kräver att tidszonen finns).
- Mejl till administratör vid många misslyckade pushutskick.
- Rensa gamla enhetsregistreringar.

## Kända problem
- Loggbokens tider (`Journals.t`) är telefonens lokala tid utan tidszon (`DateTime.now().toIso8601String()` i appen) och lagras som UTC. Alla analyser som jämför dem med serverns tid måste räkna om med `Europe/Stockholm`; det gäller även påminnelselogiken i `habits.ts` (`entryWallClock`).
- Leverans av påminnelser går inte att mäta: 92 % av målpåminnelserna går till iOS, och API:t loggar bara avvisade pushar sedan 2026-12-08. `pushAccepted` i `NotificationEvents` är deployat (kontrollerat 2026-12-10) och visar om FCM/APNs tog emot pushen, inte om den visades. Se `analysis/reminders/04-leverans.sh`.
- Loggbokens tider skickas i telefonens lokala tid utan tidszon och tolkas som UTC på servern. Nästa målpåminnelse kommer därför för sent (1–2 timmar i Sverige).
- Servern går på UTC, så påminnelser utöver tryckavlastning och blåstömning kommer 1–2 timmar senare än schemat i koden antyder. Medvetet lämnat oförändrat.

## Att testa: tar klockan emot notiser? (tillagt 2026-12-09)
Går att göra utan appuppdatering, med nRF Connect. Det visar bara att klockans firmware tar emot och visar notiser, inte att det kan ske automatiskt.
1. Stäng appen helt (eller vänta tills synken är klar). Klockan har en BLE-anslutning i taget, och appen ansluter bara vid synk.
2. Anslut till klockan i nRF Connect, öppna tjänsten `0x1811` och skriv till egenskapen `0x2A46` (bara skrivbar).
3. Format (`AlertNotificationService.cpp`, `headerSize = 3`): byte 0 = kategori, byte 1 = antal (ignoreras), byte 2 = `00` (ignoreras), sedan texten i UTF-8. Tom text ignoreras. Max 99 byte text.
   - "Tryckavlastning": `00 01 00 54 72 79 63 6B 61 76 6C 61 73 74 6E 69 6E 67`
   - Använd kategori `00`. Kategori `03` (Call) visar ett inkommande samtal.
4. Klockan ska vibrera och visa texten.
- Testa på en klocka med samma firmware som deltagarna har, inte bara `main`.
- Kolla om å, ä och ö visas, t.ex. `00 01 00 48 C3 A4 6C 73 61`.
- Resultat 2026-12-09: testat med Tobias egen klocka via nRF Connect (Android/iOS ej noterat). Klockan vibrerade och visade "Tryckavlastning". Formatet `00 01 00 <text>` stämmer. å, ä, ö, Å, Ä och Ö visas rätt (ett första test saknade ä, men det var troligen fel i inmatningen: ä fungerade i två efterföljande tester). Ej testat: deltagarnas firmware, firmwareversion på testklockan, lång text nära 99 byte.
- Fortsättning: appen måste skriva till `0x2A46` när en påminnelse ska visas (kräver appuppdatering).

## Firmware via appen (OTA), fungerar sedan 2026-12-09
- Klockor ur kartongen har 1.14.1 och kan uppdateras till 1.18.8 från appen. Provat och validerat på en klocka.
- Servern har `pinetime-mcuboot-app-dfu-1.18.8.zip` i `/app/dfu` (volymen `dfu-data`, med `manifest.json`). Innan dess saknades filen och `GET /dfu/latest` gav 500 (`ENOENT … manifest.json`), så uppdateringen kunde inte starta.
- Ny version: `POST https://sci.nvs.ki.se/dfu/upload?version=<x.y.z>` med `x-api-key` (`API_KEY` i `.env`), `Content-Type: application/zip` och zip-filen som kropp. Kontrollera sedan med `GET /dfu/latest`.
- Efter överföringen startar klockan om och visar "Please Validate this version or Reset". Man måste trycka **Validate** på klockan, annars rullas den tillbaka till den gamla versionen (första försöket rullades tillbaka). Rör inte klockan i 2–3 minuter efter att appen är klar.
- Från 1.18.8 och framåt är DFU avstängt som standard och måste slås på under OTA i klockans inställningar innan nästa uppdatering från appen.
- Appen bör tydligare säga åt deltagaren att trycka Validate på klockan.
- Appen skickar inte med `firmwareVersion` i telemetrin, så versionerna syns inte i databasen.

## Att följa upp
- Ljud på Android är inte testat.
- Fråga deltagare (t.ex. dem som loggar) hur påminnelserna upplevs.

## Mot NoSCoS 2027 (tillagt 2026-12-10)
- Anonym feedback i appen (nästa appuppdatering), så att utvecklingen styrs av vad användarna vill ha.
- Fråga i appen vilka som vill vara testare för nya funktioner.
- Prova kommunikation i appen. Skild från den anonyma feedbacken, eftersom svar kräver att man vet vem som skrivit.
- Utreda en klinisk plattform som kopplar data från appen till kliniken (etik, samtycke, GDPR, var data lagras, om den räknas som medicinteknisk produkt).

## Peppnotiser (läget 2026-12-10)
- På för alla (`PEP_USER_IDS=all,...` i `.env`). Lunchnotisen går till dem med ett mål eller klockdata senaste 7 dagarna, även 14 med mål men utan klockdata. Medvetet: få användare, liten risk.
- Följ upp efter ett par veckor om någon av de 14 har börjat använda appen igen.

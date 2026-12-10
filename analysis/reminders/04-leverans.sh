#!/bin/sh
# Hur många påminnelser kan ha nått fram? Mäter bara det som loggas i dag.
# Push-fel loggas av API:t sedan 2026-12-08 (api/lib/push/index.ts) och kopplas inte till användare.
# När pushAccepted/pushError (branch/ändring i cron.ts) är deployade finns det per påminnelse i NotificationEvents.
Q() { docker exec -i sci-postgres-1 sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -A -F"|"'; }
echo "== push-fel per dag (container-loggen börjar vid senaste omstart)"
docker logs --timestamps sci-api-1 2>&1 | grep "Push failed" | sed 's/^\(.\{10\}\).*Push failed/\1 Push failed/' | sort | uniq -c
docker logs --timestamps sci-api-1 2>&1 | head -1 | cut -c1-30
echo "== plattform: 64 hex = iOS (APNs), annars Android (FCM); påminnelser jan-nov, utan developer"
echo "select case when u.\"deviceId\" ~ '^[0-9a-f]{64}\$' then 'ios' else 'android' end plat, count(*) from \"NotificationEvents\" e join \"Users\" u on u.id=e.\"userId\" where e.reason in ('goal:pressureRelease','goal:bladderEmptying') and e.timestamp<'2026-12-01' and coalesce(u.features->>'developer','false')<>'true' group by 1" | Q
echo "== (ny) leverans per plattform när pushAccepted finns"
echo "select case when u.\"deviceId\" ~ '^[0-9a-f]{64}\$' then 'ios' else 'android' end plat, count(*) filter (where \"pushAccepted\") accepted, count(*) filter (where not \"pushAccepted\") rejected, count(*) filter (where \"pushAccepted\" is null) unknown from \"NotificationEvents\" e join \"Users\" u on u.id=e.\"userId\" where coalesce(u.features->>'developer','false')<>'true' group by 1" | Q 2>&1 | tail -5

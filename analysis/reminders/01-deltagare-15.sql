-- Påminnelser (tryckavlastning/blåstömning) mot loggposter, 15 deltagare (alla utan developer-flagga), jan-nov 2026.
-- Loggbokens tider (Journals.t) är telefonens lokala klocktid tolkad som UTC, så de jämförs mot påminnelsens tid i Europe/Stockholm.
-- Kolumner: same_type/any_type = träff inom W min, base7_* = samma klockslag 7 dagar före, ep* = per påminnelsetillfälle (60/90 min).

create temp table nd as select id, "test_type" tt from "Users" u where coalesce(u.features->>'developer','false')<>'true';
create temp table jr as select "UserId" uid, (t at time zone 'UTC') tl, type from "Journals" where t>='2026-01-01' and "UserId" in (select id from nd);
create temp table rem as
select e."userId" uid, e.reason, (e.timestamp at time zone 'Europe/Stockholm') tl, e.timestamp tr,
 lag(e.timestamp) over (partition by e."userId", e.reason order by e.timestamp) prev
from "NotificationEvents" e where e."userId" in (select id from nd) and e.timestamp>='2026-01-01' and e.timestamp<'2026-12-01';
create index on jr(uid,tl); create index on rem(uid,tl); analyze jr; analyze rem;
create temp table goalrem as select * from rem where reason in ('goal:pressureRelease','goal:bladderEmptying');
analyze goalrem;
select 'goal reminders' k, count(*) n, count(distinct uid) users from goalrem;
select 60 w, count(*) n,
 count(*) filter (where exists(select 1 from jr where jr.uid=goalrem.uid and jr.tl>=goalrem.tl-interval '0 days' and jr.tl<=goalrem.tl-interval '0 days'+interval '60 minutes' and jr.type=replace(goalrem.reason,'goal:',''))) same_type, count(*) filter (where exists(select 1 from jr where jr.uid=goalrem.uid and jr.tl>=goalrem.tl-interval '0 days' and jr.tl<=goalrem.tl-interval '0 days'+interval '60 minutes')) any_type,
 count(*) filter (where exists(select 1 from jr where jr.uid=goalrem.uid and jr.tl>=goalrem.tl-interval '7 days' and jr.tl<=goalrem.tl-interval '7 days'+interval '60 minutes' and jr.type=replace(goalrem.reason,'goal:',''))) base7_same, count(*) filter (where exists(select 1 from jr where jr.uid=goalrem.uid and jr.tl>=goalrem.tl-interval '7 days' and jr.tl<=goalrem.tl-interval '7 days'+interval '60 minutes')) base7_any,
 count(*) filter (where (prev is null or tr-prev>interval '60 minutes')) ep, count(*) filter (where (prev is null or tr-prev>interval '60 minutes') and exists(select 1 from jr where jr.uid=goalrem.uid and jr.tl>=goalrem.tl-interval '0 days' and jr.tl<=goalrem.tl-interval '0 days'+interval '60 minutes' and jr.type=replace(goalrem.reason,'goal:',''))) ep_same, count(*) filter (where (prev is null or tr-prev>interval '60 minutes') and exists(select 1 from jr where jr.uid=goalrem.uid and jr.tl>=goalrem.tl-interval '0 days' and jr.tl<=goalrem.tl-interval '0 days'+interval '60 minutes')) ep_any,
 count(distinct uid) filter (where exists(select 1 from jr where jr.uid=goalrem.uid and jr.tl>=goalrem.tl-interval '0 days' and jr.tl<=goalrem.tl-interval '0 days'+interval '60 minutes')) users_any
from goalrem;
select 90 w, count(*) n,
 count(*) filter (where exists(select 1 from jr where jr.uid=goalrem.uid and jr.tl>=goalrem.tl-interval '0 days' and jr.tl<=goalrem.tl-interval '0 days'+interval '90 minutes' and jr.type=replace(goalrem.reason,'goal:',''))) same_type, count(*) filter (where exists(select 1 from jr where jr.uid=goalrem.uid and jr.tl>=goalrem.tl-interval '0 days' and jr.tl<=goalrem.tl-interval '0 days'+interval '90 minutes')) any_type,
 count(*) filter (where exists(select 1 from jr where jr.uid=goalrem.uid and jr.tl>=goalrem.tl-interval '7 days' and jr.tl<=goalrem.tl-interval '7 days'+interval '90 minutes' and jr.type=replace(goalrem.reason,'goal:',''))) base7_same, count(*) filter (where exists(select 1 from jr where jr.uid=goalrem.uid and jr.tl>=goalrem.tl-interval '7 days' and jr.tl<=goalrem.tl-interval '7 days'+interval '90 minutes')) base7_any,
 count(*) filter (where (prev is null or tr-prev>interval '90 minutes')) ep, count(*) filter (where (prev is null or tr-prev>interval '90 minutes') and exists(select 1 from jr where jr.uid=goalrem.uid and jr.tl>=goalrem.tl-interval '0 days' and jr.tl<=goalrem.tl-interval '0 days'+interval '90 minutes' and jr.type=replace(goalrem.reason,'goal:',''))) ep_same, count(*) filter (where (prev is null or tr-prev>interval '90 minutes') and exists(select 1 from jr where jr.uid=goalrem.uid and jr.tl>=goalrem.tl-interval '0 days' and jr.tl<=goalrem.tl-interval '0 days'+interval '90 minutes')) ep_any,
 count(distinct uid) filter (where exists(select 1 from jr where jr.uid=goalrem.uid and jr.tl>=goalrem.tl-interval '0 days' and jr.tl<=goalrem.tl-interval '0 days'+interval '90 minutes')) users_any
from goalrem;

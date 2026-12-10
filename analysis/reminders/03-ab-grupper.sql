-- A/B-grupperna (Users.test_type): vilka som fick ab-påminnelser, träff inom 60 min, samt andel dagar med loggpost per grupp.
-- Obs: grupperna är små och ab-påminnelser gick bara till fyra deltagare. Klocka: se 01.

create temp table nd as select id, "test_type" tt from "Users" u where coalesce(u.features->>'developer','false')<>'true';
create temp table jr as select "UserId" uid, (t at time zone 'UTC') tl, type from "Journals" where t>='2026-01-01' and "UserId" in (select id from nd);
create temp table rem as
select e."userId" uid, e.reason, (e.timestamp at time zone 'Europe/Stockholm') tl, e.timestamp tr,
 lag(e.timestamp) over (partition by e."userId", e.reason order by e.timestamp) prev
from "NotificationEvents" e where e."userId" in (select id from nd) and e.timestamp>='2026-01-01' and e.timestamp<'2026-12-01';
create index on jr(uid,tl); create index on rem(uid,tl); analyze jr; analyze rem;

select 'users', tt, count(*) from nd group by tt order by tt;
select 'users with journal', nd.tt, count(distinct jr.uid) from jr join nd on nd.id=jr.uid group by nd.tt order by 2;
select 'B events', reason, count(*), count(distinct uid) users, min(tl)::date, max(tl)::date from rem where reason like 'ab-%' group by reason;
select 'ab-pain-level' r, 60 w, count(*) n, count(*) filter (where exists(select 1 from jr where jr.uid=rem.uid and jr.type='painLevel' and jr.tl>=rem.tl-interval '0 days' and jr.tl<=rem.tl-interval '0 days'+interval '60 minutes')) hits, count(*) filter (where exists(select 1 from jr where jr.uid=rem.uid and jr.type='painLevel' and jr.tl>=rem.tl-interval '7 days' and jr.tl<=rem.tl-interval '7 days'+interval '60 minutes')) base7, count(*) filter (where exists(select 1 from jr where jr.uid=rem.uid and jr.type='painLevel' and jr.tl>=rem.tl-interval '14 days' and jr.tl<=rem.tl-interval '14 days'+interval '60 minutes')) base14, count(distinct uid) filter (where exists(select 1 from jr where jr.uid=rem.uid and jr.type='painLevel' and jr.tl>=rem.tl-interval '0 days' and jr.tl<=rem.tl-interval '0 days'+interval '60 minutes')) users_hit from rem where reason='ab-pain-level';
select 'ab-pressure-release' r, 60 w, count(*) n, count(*) filter (where exists(select 1 from jr where jr.uid=rem.uid and jr.type='pressureRelease' and jr.tl>=rem.tl-interval '0 days' and jr.tl<=rem.tl-interval '0 days'+interval '60 minutes')) hits, count(*) filter (where exists(select 1 from jr where jr.uid=rem.uid and jr.type='pressureRelease' and jr.tl>=rem.tl-interval '7 days' and jr.tl<=rem.tl-interval '7 days'+interval '60 minutes')) base7, count(*) filter (where exists(select 1 from jr where jr.uid=rem.uid and jr.type='pressureRelease' and jr.tl>=rem.tl-interval '14 days' and jr.tl<=rem.tl-interval '14 days'+interval '60 minutes')) base14, count(distinct uid) filter (where exists(select 1 from jr where jr.uid=rem.uid and jr.type='pressureRelease' and jr.tl>=rem.tl-interval '0 days' and jr.tl<=rem.tl-interval '0 days'+interval '60 minutes')) users_hit from rem where reason='ab-pressure-release';

create temp table days as select nd.tt, jr.uid, jr.tl::date d, bool_or(jr.type='painLevel') pain, bool_or(jr.type='pressureRelease') pr, count(*) n from jr join nd on nd.id=jr.uid where jr.tl>='2026-03-04' and jr.tl<'2026-12-01' and nd.tt in ('A','B') group by 1,2,3;
select 'active days', tt, count(*) days, count(distinct uid) users, round(100.0*avg(pain::int),1) pct_days_pain, round(100.0*avg(pr::int),1) pct_days_pressure, round(avg(n),1) entries_per_day from days group by tt order by tt;
select 'per user', tt, count(*) users, round(avg(dp),2) avg_pain_days, round(avg(dr),2) avg_pr_days, round(avg(ad),1) avg_active_days from (select tt, uid, count(*) filter (where pain) dp, count(*) filter (where pr) dr, count(*) ad from days group by 1,2) x group by tt order by tt;

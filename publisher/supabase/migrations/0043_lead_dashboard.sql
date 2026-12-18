-- Lead quality page (founder, 2026-12-18). What "update leads" reports in chat, on a page owners can open any time:
-- quality by source over the last 90 days, follow-up by the person each lead is assigned to in EIS, new leads per week.
--
-- 1. eis_enquiries.assigned_to: EIS's "Assign To" (a staff name; owners read it, like the rest of the table).
--    import_eis_enquiries takes it as an optional field: a row without the key keeps the stored assignee, so an export
--    made without that column wipes nothing. A new assignee is an update but keeps the verdict (who calls doesn't
--    change what the lead said).
-- 2. lead_quality_view(since) and lead_weeks(since): what the page reads, as the signed-in user (security invoker), so
--    the leads and eis_enquiries owner-only RLS decides who sees rows. No names or numbers leave.
-- 3. lead_quality_snapshots + save_lead_quality: each update's counts by source (src/lib/domain/leadQuality.ts →
--    sourceLine), so the page shows the change since the previous update.

alter table public.eis_enquiries add column assigned_to text check (length(assigned_to) <= 100);

-- ---------------------------------------------------------------------------------------------
-- Enquiry List rows: [{enq_no, enq_date, mobile, guardian, course, status, followups, last_followup, remark, eis_source,
-- assigned_to?}] (enquiryRows). As in 0035, plus the assignee.
create or replace function public.import_eis_enquiries(p_org uuid, p_rows jsonb, p_dry_run boolean default false)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_added int; v_updated int; v_same int;
begin
  if not exists (select 1 from public.organizations where id = p_org) then perform private.fail('not_found', 'Organisation not found.'); end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then perform private.fail('invalid_input', 'Give a list of enquiries.'); end if;
  if jsonb_array_length(p_rows) > 2000 then perform private.fail('invalid_input', 'At most 2,000 enquiries at a time.'); end if;
  if exists (select 1 from jsonb_array_elements(p_rows) el where jsonb_typeof(el) <> 'object') then
    perform private.fail('invalid_input', 'Give a list of enquiries.'); end if;

  create temp table if not exists pg_temp.eis_in2 (
    enq_no text, enq_date date, mobile text, guardian text, course text, status text, followups int,
    last_followup text, remark text, eis_source text, assigned_to text, has_assignee boolean) on commit drop;
  truncate pg_temp.eis_in2;
  insert into pg_temp.eis_in2
  select r.*, el ? 'assigned_to'
    from jsonb_array_elements(p_rows) el
   cross join lateral jsonb_to_record(el) as r(
     enq_no text, enq_date date, mobile text, guardian text, course text, status text, followups int,
     last_followup text, remark text, eis_source text, assigned_to text);

  if exists (select 1 from pg_temp.eis_in2 where coalesce(enq_no, '') !~ '^[0-9A-Za-z/-]{1,20}$') then
    perform private.fail('invalid_input', 'Every enquiry needs its EIS enquiry number.'); end if;
  if exists (select 1 from pg_temp.eis_in2 where mobile !~ '^\+91[6-9][0-9]{9}$' or guardian !~ '^\+91[6-9][0-9]{9}$') then
    perform private.fail('invalid_input', 'Numbers must be +91 followed by a 10-digit mobile.'); end if;
  if exists (select 1 from pg_temp.eis_in2 where length(assigned_to) > 100) then
    perform private.fail('invalid_input', 'An assignee name is at most 100 characters.'); end if;
  if exists (select 1 from pg_temp.eis_in2 group by enq_no having count(*) > 1) then
    perform private.fail('invalid_input', 'An enquiry number appears twice.'); end if;

  -- The assignee each row ends up with: the one sent, or the stored one when the row has no assigned_to key.
  update pg_temp.eis_in2 i set assigned_to = e.assigned_to
    from public.eis_enquiries e
   where e.org_id = p_org and e.enq_no = i.enq_no and not i.has_assignee;

  select count(*) filter (where e.id is null),
         count(*) filter (where e.id is not null and (e.enq_date, e.mobile, e.guardian, e.course, e.status, e.followups, e.last_followup, e.remark, e.eis_source, e.assigned_to)
                                  is distinct from (i.enq_date, i.mobile, i.guardian, i.course, i.status, i.followups, i.last_followup, i.remark, i.eis_source, i.assigned_to)),
         count(*) filter (where e.id is not null and (e.enq_date, e.mobile, e.guardian, e.course, e.status, e.followups, e.last_followup, e.remark, e.eis_source, e.assigned_to)
                                  is not distinct from (i.enq_date, i.mobile, i.guardian, i.course, i.status, i.followups, i.last_followup, i.remark, i.eis_source, i.assigned_to))
    into v_added, v_updated, v_same
    from pg_temp.eis_in2 i left join public.eis_enquiries e on e.org_id = p_org and e.enq_no = i.enq_no;

  if not p_dry_run then
    insert into public.eis_enquiries as e (org_id, enq_no, enq_date, mobile, guardian, course, status, followups, last_followup, remark, eis_source, assigned_to)
    select p_org, enq_no, enq_date, mobile, guardian, course, status, followups, last_followup, remark, eis_source, assigned_to from pg_temp.eis_in2
    on conflict (org_id, enq_no) do update set
      enq_date = excluded.enq_date, mobile = excluded.mobile, guardian = excluded.guardian, course = excluded.course,
      status = excluded.status, followups = excluded.followups, last_followup = excluded.last_followup,
      remark = excluded.remark, eis_source = excluded.eis_source, assigned_to = excluded.assigned_to,
      last_followup_at = case when e.last_followup is distinct from excluded.last_followup then null else e.last_followup_at end,
      verdict = case when (e.status, e.last_followup, e.remark) is distinct from (excluded.status, excluded.last_followup, excluded.remark)
                     then null else e.verdict end,
      verdict_at = case when (e.status, e.last_followup, e.remark) is distinct from (excluded.status, excluded.last_followup, excluded.remark)
                        then null else e.verdict_at end,
      updated_at = now()
    where (e.enq_date, e.mobile, e.guardian, e.course, e.status, e.followups, e.last_followup, e.remark, e.eis_source, e.assigned_to)
          is distinct from (excluded.enq_date, excluded.mobile, excluded.guardian, excluded.course, excluded.status,
                            excluded.followups, excluded.last_followup, excluded.remark, excluded.eis_source, excluded.assigned_to);
  end if;
  truncate pg_temp.eis_in2;
  return jsonb_build_object('added', v_added, 'updated', v_updated, 'unchanged', v_same);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Each lead's latest EIS enquiry entered on or after p_since (as eis_quality_rows, 0035), with what the page needs.
-- Security invoker: RLS on leads and eis_enquiries (owners only) decides which rows come back.
create or replace function public.lead_quality_view(p_since date)
returns table (lead_id uuid, channel text, from_ad boolean, page text, account text, enq_date date, verdict text, assigned_to text,
               followups int, has_comment boolean)
language sql stable security invoker set search_path = '' as $$
  select l.id, l.channel, l.from_ad, l.page, ca.display_name, e.enq_date, e.verdict, e.assigned_to, e.followups,
         e.last_followup is not null
    from public.leads l
    left join public.connected_accounts ca on ca.id = l.account_id
    cross join lateral (
      select x.* from public.eis_enquiries x
       where x.org_id = l.org_id and (x.mobile = l.contact or x.guardian = l.contact)
       order by x.enq_date desc nulls last, x.enq_no desc limit 1) e
   where e.enq_date >= p_since
$$;

-- New leads per week (weeks start Monday, India time) and source, for leads that came in on or after p_since (India date).
create or replace function public.lead_weeks(p_since date)
returns table (week date, channel text, from_ad boolean, page text, account text, leads int)
language sql stable security invoker set search_path = '' as $$
  select date_trunc('week', l.lead_at at time zone 'Asia/Kolkata')::date, l.channel, l.from_ad, l.page, ca.display_name, count(*)::int
    from public.leads l
    left join public.connected_accounts ca on ca.id = l.account_id
   where (l.lead_at at time zone 'Asia/Kolkata')::date >= p_since
   group by 1, 2, 3, 4, 5
$$;

-- ---------------------------------------------------------------------------------------------
-- One row per source line per update: the counts the quality report shows (sourceLine groups the sources).
create table public.lead_quality_snapshots (
  org_id uuid not null references public.organizations(id) on delete cascade,
  taken_on date not null,
  source text not null check (length(source) between 1 and 200),
  leads int not null check (leads >= 0),
  genuine int not null check (genuine >= 0),
  not_interested int not null check (not_interested >= 0),
  spam int not null check (spam >= 0),
  unreachable int not null check (unreachable >= 0),
  unjudged int not null check (unjudged >= 0),
  created_at timestamptz not null default now(),
  primary key (org_id, taken_on, source),
  check (genuine + not_interested + spam + unreachable + unjudged = leads)
);
alter table public.lead_quality_snapshots enable row level security;
create policy lead_quality_snapshots_read on public.lead_quality_snapshots for select to authenticated using (private.is_org_owner(org_id));
revoke insert, update, delete, truncate on public.lead_quality_snapshots from authenticated, anon;

-- [{source, leads, genuine, not_interested, spam, unreachable, unjudged}] → that day's snapshot, replacing any saved
-- earlier the same day (a second update that day wins). Returns how many lines were saved.
create or replace function public.save_lead_quality(p_org uuid, p_day date, p_rows jsonb)
returns int
language plpgsql security definer set search_path = '' as $$
declare v_n int;
begin
  if not exists (select 1 from public.organizations where id = p_org) then perform private.fail('not_found', 'Organisation not found.'); end if;
  if p_day is null then perform private.fail('invalid_input', 'Give the day.'); end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 or jsonb_array_length(p_rows) > 100 then
    perform private.fail('invalid_input', 'Give 1 to 100 source lines.'); end if;
  delete from public.lead_quality_snapshots where org_id = p_org and taken_on = p_day;
  insert into public.lead_quality_snapshots (org_id, taken_on, source, leads, genuine, not_interested, spam, unreachable, unjudged)
  select p_org, p_day, r.source, r.leads, r.genuine, r.not_interested, r.spam, r.unreachable, r.unjudged
    from jsonb_to_recordset(p_rows) as r(source text, leads int, genuine int, not_interested int, spam int, unreachable int, unjudged int);
  get diagnostics v_n = row_count;
  return v_n;
end $$;

revoke all on function public.import_eis_enquiries(uuid, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.import_eis_enquiries(uuid, jsonb, boolean) to service_role;
revoke all on function public.save_lead_quality(uuid, date, jsonb) from public, anon, authenticated;
grant execute on function public.save_lead_quality(uuid, date, jsonb) to service_role;
revoke all on function public.lead_quality_view(date), public.lead_weeks(date) from public, anon;
grant execute on function public.lead_quality_view(date), public.lead_weeks(date) to authenticated, service_role;

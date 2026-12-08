-- EIS enquiries in GoPost (founder, 2026-12-08). EIS (eisdigital.com, LWS's institute software) can't be read by a
-- program, so each "update leads" exports its lists to Excel in a Claude Code chat (read-only) and loads them here:
--   * filled once with the whole Enquiry List (two exports: EIS gives at most 7,000 rows at a time);
--   * then each run brings the last 90 days of enquiries (new ones, and status changes) and the Follow-up List since
--     the last run (comments added to enquiries of any age), so nothing goes stale without a monthly full export.
-- The EIS check (`leads:eis`, 0033) reads every row's numbers; lead quality looks at enquiries from the last 90 days
-- and stores each one's verdict (genuine / not interested / spam / unreachable) here, for a future Insights table.
-- No names: the enquiry number, its date, the numbers and what staff wrote. Owners read; only the service role writes.

create table public.eis_enquiries (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  enq_no text not null check (enq_no ~ '^[0-9A-Za-z/-]{1,20}$'),
  enq_date date,
  mobile text check (mobile ~ '^\+91[6-9][0-9]{9}$'),
  guardian text check (guardian ~ '^\+91[6-9][0-9]{9}$'),
  course text check (length(course) <= 200),
  status text check (length(status) <= 50),
  followups int check (followups >= 0),
  -- The latest comment staff wrote, and its date when a follow-up import told us (the enquiry export has no date).
  last_followup text check (length(last_followup) <= 2000),
  last_followup_at date,
  remark text check (length(remark) <= 2000),
  eis_source text check (length(eis_source) <= 100),
  verdict text check (verdict in ('genuine', 'not_interested', 'spam', 'unreachable')),
  verdict_at timestamptz,
  first_seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, enq_no)
);
create index eis_enquiries_mobile_idx on public.eis_enquiries(org_id, mobile) where mobile is not null;
create index eis_enquiries_guardian_idx on public.eis_enquiries(org_id, guardian) where guardian is not null;
create index eis_enquiries_date_idx on public.eis_enquiries(org_id, enq_date desc);

alter table public.eis_enquiries enable row level security;
create policy eis_enquiries_read on public.eis_enquiries for select to authenticated using (private.is_org_owner(org_id));
revoke insert, update, delete, truncate on public.eis_enquiries from authenticated, anon;

-- ---------------------------------------------------------------------------------------------
-- Enquiry List rows: [{enq_no, enq_date, mobile, guardian, course, status, followups, last_followup, remark, eis_source}]
-- (src/lib/domain/eisEnquiries.ts → enquiryRows). Adds new ones, updates changed ones; a changed status, comment or
-- remark clears the verdict so the next quality run judges it again. A dry run counts without writing.
create or replace function public.import_eis_enquiries(p_org uuid, p_rows jsonb, p_dry_run boolean default false)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_added int; v_updated int; v_same int;
begin
  if not exists (select 1 from public.organizations where id = p_org) then perform private.fail('not_found', 'Organisation not found.'); end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then perform private.fail('invalid_input', 'Give a list of enquiries.'); end if;
  if jsonb_array_length(p_rows) > 2000 then perform private.fail('invalid_input', 'At most 2,000 enquiries at a time.'); end if;

  create temp table if not exists pg_temp.eis_in (
    enq_no text, enq_date date, mobile text, guardian text, course text, status text, followups int,
    last_followup text, remark text, eis_source text) on commit drop;
  truncate pg_temp.eis_in;
  insert into pg_temp.eis_in select * from jsonb_to_recordset(p_rows) as r(
    enq_no text, enq_date date, mobile text, guardian text, course text, status text, followups int,
    last_followup text, remark text, eis_source text);

  if exists (select 1 from pg_temp.eis_in where coalesce(enq_no, '') !~ '^[0-9A-Za-z/-]{1,20}$') then
    perform private.fail('invalid_input', 'Every enquiry needs its EIS enquiry number.'); end if;
  if exists (select 1 from pg_temp.eis_in where mobile !~ '^\+91[6-9][0-9]{9}$' or guardian !~ '^\+91[6-9][0-9]{9}$') then
    perform private.fail('invalid_input', 'Numbers must be +91 followed by a 10-digit mobile.'); end if;
  if exists (select 1 from pg_temp.eis_in group by enq_no having count(*) > 1) then
    perform private.fail('invalid_input', 'An enquiry number appears twice.'); end if;

  select count(*) filter (where e.id is null),
         count(*) filter (where e.id is not null and (e.enq_date, e.mobile, e.guardian, e.course, e.status, e.followups, e.last_followup, e.remark, e.eis_source)
                                  is distinct from (i.enq_date, i.mobile, i.guardian, i.course, i.status, i.followups, i.last_followup, i.remark, i.eis_source)),
         count(*) filter (where e.id is not null and (e.enq_date, e.mobile, e.guardian, e.course, e.status, e.followups, e.last_followup, e.remark, e.eis_source)
                                  is not distinct from (i.enq_date, i.mobile, i.guardian, i.course, i.status, i.followups, i.last_followup, i.remark, i.eis_source))
    into v_added, v_updated, v_same
    from pg_temp.eis_in i left join public.eis_enquiries e on e.org_id = p_org and e.enq_no = i.enq_no;

  if not p_dry_run then
    insert into public.eis_enquiries as e (org_id, enq_no, enq_date, mobile, guardian, course, status, followups, last_followup, remark, eis_source)
    select p_org, enq_no, enq_date, mobile, guardian, course, status, followups, last_followup, remark, eis_source from pg_temp.eis_in
    on conflict (org_id, enq_no) do update set
      enq_date = excluded.enq_date, mobile = excluded.mobile, guardian = excluded.guardian, course = excluded.course,
      status = excluded.status, followups = excluded.followups, last_followup = excluded.last_followup,
      remark = excluded.remark, eis_source = excluded.eis_source,
      last_followup_at = case when e.last_followup is distinct from excluded.last_followup then null else e.last_followup_at end,
      verdict = case when (e.status, e.last_followup, e.remark) is distinct from (excluded.status, excluded.last_followup, excluded.remark)
                     then null else e.verdict end,
      verdict_at = case when (e.status, e.last_followup, e.remark) is distinct from (excluded.status, excluded.last_followup, excluded.remark)
                        then null else e.verdict_at end,
      updated_at = now()
    where (e.enq_date, e.mobile, e.guardian, e.course, e.status, e.followups, e.last_followup, e.remark, e.eis_source)
          is distinct from (excluded.enq_date, excluded.mobile, excluded.guardian, excluded.course, excluded.status,
                            excluded.followups, excluded.last_followup, excluded.remark, excluded.eis_source);
  end if;
  truncate pg_temp.eis_in;
  return jsonb_build_object('added', v_added, 'updated', v_updated, 'unchanged', v_same);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Follow-up List rows: [{mobile, date, text, total}], one per mobile (followupRows). Each goes on the latest enquiry
-- with that mobile or guardian number, unless that enquiry already holds a later follow-up. A new comment clears the
-- verdict. Mobiles with no enquiry here are counted as unmatched (an enquiry newer than the last Enquiry List import).
create or replace function public.import_eis_followups(p_org uuid, p_rows jsonb, p_dry_run boolean default false)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_updated int; v_same int; v_unmatched int;
begin
  if not exists (select 1 from public.organizations where id = p_org) then perform private.fail('not_found', 'Organisation not found.'); end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then perform private.fail('invalid_input', 'Give a list of follow-ups.'); end if;
  if jsonb_array_length(p_rows) > 2000 then perform private.fail('invalid_input', 'At most 2,000 follow-ups at a time.'); end if;

  create temp table if not exists pg_temp.eis_fup (mobile text, date date, text text, total int, eid uuid) on commit drop;
  truncate pg_temp.eis_fup;
  insert into pg_temp.eis_fup (mobile, date, text, total)
    select mobile, date, left(btrim(text), 2000), total from jsonb_to_recordset(p_rows) as r(mobile text, date date, text text, total int);

  if exists (select 1 from pg_temp.eis_fup where coalesce(mobile, '') !~ '^\+91[6-9][0-9]{9}$' or date is null or coalesce(text, '') = '' or total < 0) then
    perform private.fail('invalid_input', 'Every follow-up needs a +91 mobile, a date and its comment.'); end if;
  if exists (select 1 from pg_temp.eis_fup group by mobile having count(*) > 1) then
    perform private.fail('invalid_input', 'A mobile appears twice: keep its latest follow-up only.'); end if;

  update pg_temp.eis_fup f set eid = (
    select e.id from public.eis_enquiries e
     where e.org_id = p_org and (e.mobile = f.mobile or e.guardian = f.mobile)
     order by e.enq_date desc nulls last, e.enq_no desc limit 1);
  -- Two numbers of one enquiry (student and guardian): its latest follow-up wins.
  delete from pg_temp.eis_fup f using pg_temp.eis_fup g
   where f.eid = g.eid and (g.date > f.date or (g.date = f.date and g.mobile < f.mobile));

  select count(*) filter (where f.eid is null) into v_unmatched from pg_temp.eis_fup f;
  select count(*) filter (where (e.last_followup_at is null or f.date >= e.last_followup_at)
                            and (e.last_followup, e.followups, e.last_followup_at) is distinct from (f.text, coalesce(f.total, e.followups), f.date)),
         count(*) filter (where not ((e.last_followup_at is null or f.date >= e.last_followup_at)
                            and (e.last_followup, e.followups, e.last_followup_at) is distinct from (f.text, coalesce(f.total, e.followups), f.date)))
    into v_updated, v_same
    from pg_temp.eis_fup f join public.eis_enquiries e on e.id = f.eid;

  if not p_dry_run then
    update public.eis_enquiries e set
      last_followup = f.text,
      followups = coalesce(f.total, e.followups),
      last_followup_at = f.date,
      verdict = case when e.last_followup is distinct from f.text then null else e.verdict end,
      verdict_at = case when e.last_followup is distinct from f.text then null else e.verdict_at end,
      updated_at = now()
      from pg_temp.eis_fup f
     where e.id = f.eid
       and (e.last_followup_at is null or f.date >= e.last_followup_at)
       and (e.last_followup, e.followups, e.last_followup_at) is distinct from (f.text, coalesce(f.total, e.followups), f.date);
  end if;
  truncate pg_temp.eis_fup;
  return jsonb_build_object('updated', v_updated, 'unchanged', v_same, 'unmatched', v_unmatched);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Lead quality verdicts: [{enq_no, verdict}] → stored on each enquiry. Returns how many enquiries were set.
create or replace function public.set_eis_verdicts(p_org uuid, p_verdicts jsonb)
returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not exists (select 1 from public.organizations where id = p_org) then perform private.fail('not_found', 'Organisation not found.'); end if;
  if p_verdicts is null or jsonb_typeof(p_verdicts) <> 'array' then perform private.fail('invalid_input', 'Give a list of verdicts.'); end if;
  if exists (select 1 from jsonb_to_recordset(p_verdicts) as r(enq_no text, verdict text)
              where enq_no is null or verdict is null or verdict not in ('genuine', 'not_interested', 'spam', 'unreachable')) then
    perform private.fail('invalid_input', 'Each verdict is genuine, not_interested, spam or unreachable, with its enquiry number.');
  end if;
  update public.eis_enquiries e set verdict = r.verdict, verdict_at = now()
    from jsonb_to_recordset(p_verdicts) as r(enq_no text, verdict text)
   where e.org_id = p_org and e.enq_no = r.enq_no;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Lead quality's input: every GoPost lead with an EIS enquiry, matched by number (student or guardian) to its latest
-- enquiry, when that enquiry is from p_since on (the last 90 days). The lead's source parts come along for its label.
create or replace function public.eis_quality_rows(p_org uuid, p_since date)
returns table (lead_id uuid, channel text, from_ad boolean, page text, account text, enq_no text, enq_date date,
               status text, last_followup text, remark text, verdict text)
language sql stable security definer set search_path = '' as $$
  select l.id, l.channel, l.from_ad, l.page, ca.display_name, e.enq_no, e.enq_date, e.status, e.last_followup, e.remark, e.verdict
    from public.leads l
    left join public.connected_accounts ca on ca.id = l.account_id
    cross join lateral (
      select x.* from public.eis_enquiries x
       where x.org_id = l.org_id and (x.mobile = l.contact or x.guardian = l.contact)
       order by x.enq_date desc nulls last, x.enq_no desc limit 1) e
   where l.org_id = p_org and e.enq_date >= p_since
$$;

revoke all on function public.import_eis_enquiries(uuid, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.import_eis_followups(uuid, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.set_eis_verdicts(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.eis_quality_rows(uuid, date) from public, anon, authenticated;
grant execute on function public.import_eis_enquiries(uuid, jsonb, boolean) to service_role;
grant execute on function public.import_eis_followups(uuid, jsonb, boolean) to service_role;
grant execute on function public.set_eis_verdicts(uuid, jsonb) to service_role;
grant execute on function public.eis_quality_rows(uuid, date) to service_role;

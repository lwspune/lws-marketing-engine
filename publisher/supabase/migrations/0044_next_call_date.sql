-- Next call date (founder, 2026-12-19: "add both NCD tables to dashboard as a part of regular update").
-- GoPost's copy of EIS also keeps each enquiry's next call date (EIS's "Next Call Date", NCD), so the lead quality page
-- can show the genuine leads with no call coming: no NCD, or one that has passed (logging a follow-up moves it).
-- 1. eis_enquiries.next_call_date + next_call_known: like the assignee (0043), optional in import_eis_enquiries. A row
--    without the key keeps the stored NCD, so an export made without that column wipes nothing; next_call_known tells
--    an empty NCD from one never imported. A new NCD is an update but keeps the verdict (a date isn't what the lead said).
-- 2. lead_quality_view also returns the enquiry's status and NCD (dropped and made again: its columns change).

alter table public.eis_enquiries
  add column next_call_date date,
  add column next_call_known boolean not null default false;

-- ---------------------------------------------------------------------------------------------
-- Enquiry List rows: [{enq_no, enq_date, mobile, guardian, course, status, followups, last_followup, remark, eis_source,
-- assigned_to?, next_call_date?}] (enquiryRows). As in 0043, plus the NCD.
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
  if exists (select 1 from jsonb_array_elements(p_rows) el
              where jsonb_typeof(el -> 'next_call_date') = 'string' and (el ->> 'next_call_date') !~ '^\d{4}-\d{2}-\d{2}$') then
    perform private.fail('invalid_input', 'A next call date is yyyy-mm-dd.'); end if;

  create temp table if not exists pg_temp.eis_in3 (
    enq_no text, enq_date date, mobile text, guardian text, course text, status text, followups int,
    last_followup text, remark text, eis_source text, assigned_to text, has_assignee boolean,
    next_call_date date, next_call_known boolean) on commit drop;
  truncate pg_temp.eis_in3;
  insert into pg_temp.eis_in3
  select r.enq_no, r.enq_date, r.mobile, r.guardian, r.course, r.status, r.followups, r.last_followup, r.remark,
         r.eis_source, r.assigned_to, el ? 'assigned_to', r.next_call_date, el ? 'next_call_date'
    from jsonb_array_elements(p_rows) el
   cross join lateral jsonb_to_record(el) as r(
     enq_no text, enq_date date, mobile text, guardian text, course text, status text, followups int,
     last_followup text, remark text, eis_source text, assigned_to text, next_call_date date);

  if exists (select 1 from pg_temp.eis_in3 where coalesce(enq_no, '') !~ '^[0-9A-Za-z/-]{1,20}$') then
    perform private.fail('invalid_input', 'Every enquiry needs its EIS enquiry number.'); end if;
  if exists (select 1 from pg_temp.eis_in3 where mobile !~ '^\+91[6-9][0-9]{9}$' or guardian !~ '^\+91[6-9][0-9]{9}$') then
    perform private.fail('invalid_input', 'Numbers must be +91 followed by a 10-digit mobile.'); end if;
  if exists (select 1 from pg_temp.eis_in3 where length(assigned_to) > 100) then
    perform private.fail('invalid_input', 'An assignee name is at most 100 characters.'); end if;
  if exists (select 1 from pg_temp.eis_in3 group by enq_no having count(*) > 1) then
    perform private.fail('invalid_input', 'An enquiry number appears twice.'); end if;

  -- What each row ends up with: the assignee and NCD sent, or the stored ones when the row has no such key.
  update pg_temp.eis_in3 i set
      assigned_to = case when i.has_assignee then i.assigned_to else e.assigned_to end,
      next_call_date = case when i.next_call_known then i.next_call_date else e.next_call_date end,
      next_call_known = i.next_call_known or e.next_call_known
    from public.eis_enquiries e
   where e.org_id = p_org and e.enq_no = i.enq_no and not (i.has_assignee and i.next_call_known);

  select count(*) filter (where e.id is null),
         count(*) filter (where e.id is not null and
           (e.enq_date, e.mobile, e.guardian, e.course, e.status, e.followups, e.last_followup, e.remark, e.eis_source, e.assigned_to, e.next_call_date, e.next_call_known)
           is distinct from
           (i.enq_date, i.mobile, i.guardian, i.course, i.status, i.followups, i.last_followup, i.remark, i.eis_source, i.assigned_to, i.next_call_date, i.next_call_known)),
         count(*) filter (where e.id is not null and
           (e.enq_date, e.mobile, e.guardian, e.course, e.status, e.followups, e.last_followup, e.remark, e.eis_source, e.assigned_to, e.next_call_date, e.next_call_known)
           is not distinct from
           (i.enq_date, i.mobile, i.guardian, i.course, i.status, i.followups, i.last_followup, i.remark, i.eis_source, i.assigned_to, i.next_call_date, i.next_call_known))
    into v_added, v_updated, v_same
    from pg_temp.eis_in3 i left join public.eis_enquiries e on e.org_id = p_org and e.enq_no = i.enq_no;

  if not p_dry_run then
    insert into public.eis_enquiries as e (org_id, enq_no, enq_date, mobile, guardian, course, status, followups, last_followup,
                                           remark, eis_source, assigned_to, next_call_date, next_call_known)
    select p_org, enq_no, enq_date, mobile, guardian, course, status, followups, last_followup, remark, eis_source, assigned_to,
           next_call_date, next_call_known
      from pg_temp.eis_in3
    on conflict (org_id, enq_no) do update set
      enq_date = excluded.enq_date, mobile = excluded.mobile, guardian = excluded.guardian, course = excluded.course,
      status = excluded.status, followups = excluded.followups, last_followup = excluded.last_followup,
      remark = excluded.remark, eis_source = excluded.eis_source, assigned_to = excluded.assigned_to,
      next_call_date = excluded.next_call_date, next_call_known = excluded.next_call_known,
      last_followup_at = case when e.last_followup is distinct from excluded.last_followup then null else e.last_followup_at end,
      verdict = case when (e.status, e.last_followup, e.remark) is distinct from (excluded.status, excluded.last_followup, excluded.remark)
                     then null else e.verdict end,
      verdict_at = case when (e.status, e.last_followup, e.remark) is distinct from (excluded.status, excluded.last_followup, excluded.remark)
                        then null else e.verdict_at end,
      updated_at = now()
    where (e.enq_date, e.mobile, e.guardian, e.course, e.status, e.followups, e.last_followup, e.remark, e.eis_source, e.assigned_to,
           e.next_call_date, e.next_call_known)
          is distinct from (excluded.enq_date, excluded.mobile, excluded.guardian, excluded.course, excluded.status,
                            excluded.followups, excluded.last_followup, excluded.remark, excluded.eis_source, excluded.assigned_to,
                            excluded.next_call_date, excluded.next_call_known);
  end if;
  truncate pg_temp.eis_in3;
  return jsonb_build_object('added', v_added, 'updated', v_updated, 'unchanged', v_same);
end $$;

-- ---------------------------------------------------------------------------------------------
-- Each lead's latest EIS enquiry entered on or after p_since, as in 0043, plus its status and NCD.
drop function public.lead_quality_view(date);
create function public.lead_quality_view(p_since date)
returns table (lead_id uuid, channel text, from_ad boolean, page text, account text, enq_date date, verdict text, assigned_to text,
               followups int, has_comment boolean, status text, next_call_date date, next_call_known boolean)
language sql stable security invoker set search_path = '' as $$
  select l.id, l.channel, l.from_ad, l.page, ca.display_name, e.enq_date, e.verdict, e.assigned_to, e.followups,
         e.last_followup is not null, e.status, e.next_call_date, e.next_call_known
    from public.leads l
    left join public.connected_accounts ca on ca.id = l.account_id
    cross join lateral (
      select x.* from public.eis_enquiries x
       where x.org_id = l.org_id and (x.mobile = l.contact or x.guardian = l.contact)
       order by x.enq_date desc nulls last, x.enq_no desc limit 1) e
   where e.enq_date >= p_since
$$;

revoke all on function public.import_eis_enquiries(uuid, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.import_eis_enquiries(uuid, jsonb, boolean) to service_role;
revoke all on function public.lead_quality_view(date) from public, anon;
grant execute on function public.lead_quality_view(date) to authenticated, service_role;

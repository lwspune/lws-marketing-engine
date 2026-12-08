-- EIS follow-ups (2026-12-08; after 0035, 0036). Supabase's API runs pg_safeupdate, which refuses an UPDATE without a
-- WHERE clause even inside a function, so 0035/0036's import_eis_followups failed on its first real run ("UPDATE
-- requires a WHERE clause"; tests reach the database directly and didn't see it). Same function, with that WHERE.
-- tests/content/migrations.test.ts now checks every migration for it.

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
     order by e.enq_date desc nulls last, (e.followups = f.total) desc nulls last, e.enq_no desc limit 1)
   where f.eid is null;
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

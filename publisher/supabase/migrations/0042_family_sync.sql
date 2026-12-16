-- 0042_family_sync â€” current families from nda-tracker (founder, 2026-12-16). The hourly leads job reads every current
-- student's and parent's mobile from nda-tracker (its `kind: 'families'` feed, behind a shared secret; GoPost holds no
-- key to its database) and replaces that part of the families list. Numbers owners paste in the Inbox (0041) are a
-- separate part: pasting replaces only the pasted numbers, the sync only nda-tracker's, and a number may be on both.
-- A read that brings no numbers is refused, so a broken feed can't empty the list; a failed read is recorded for the
-- Inbox to show. Sync code: src/lib/families/sync.ts.

alter table public.family_numbers
  add column source text not null default 'pasted' check (source in ('pasted', 'nda_tracker'));
alter table public.family_numbers drop constraint family_numbers_pkey;
alter table public.family_numbers add primary key (org_id, source, phone);
-- claim_family_reply, leads_to_check and the Inbox look numbers up without the source.
create index family_numbers_phone on public.family_numbers (org_id, phone);

-- One row per organisation and outside list it syncs (only nda-tracker so far): when it last worked and what went wrong.
create table public.family_syncs (
  org_id uuid not null references public.organizations(id) on delete cascade,
  source text not null check (source in ('nda_tracker')),
  last_synced_at timestamptz,
  last_count int check (last_count is null or last_count >= 0),
  last_error text check (last_error is null or length(last_error) <= 500),
  created_at timestamptz not null default now(),
  primary key (org_id, source)
);

alter table public.family_syncs enable row level security;
create policy family_syncs_read on public.family_syncs for select to authenticated using (private.is_org_owner(org_id));
revoke insert, update, delete, truncate on public.family_syncs from authenticated, anon;

-- The list check shared by pasting and syncing: Indian mobiles as 91 + 10 digits, each once, notes 1â€“100 characters.
create or replace function private.check_family_rows(p_rows jsonb)
returns void
language plpgsql stable set search_path = '' as $$
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then perform private.fail('invalid_input', 'Send a list of numbers.'); end if;
  if jsonb_array_length(p_rows) > 5000 then perform private.fail('invalid_input', 'A list can hold up to 5,000 numbers.'); end if;
  if exists (
    select 1 from jsonb_array_elements(p_rows) e
     where jsonb_typeof(e) <> 'object' or coalesce(e->>'phone', '') !~ '^91[6-9][0-9]{9}$'
        or (e->>'note' is not null and (e->>'note' <> btrim(e->>'note') or length(e->>'note') not between 1 and 100))
  ) then perform private.fail('invalid_input', 'Every number must be an Indian mobile number, with a note of up to 100 characters.'); end if;
  if (select count(*) <> count(distinct e->>'phone') from jsonb_array_elements(p_rows) e) then
    perform private.fail('invalid_input', 'Each number can be on the list once.');
  end if;
end $$;

-- Owners: replace the organisation's pasted numbers (0041's function, now leaving nda-tracker's numbers alone).
create or replace function public.set_family_numbers(p_org uuid, p_rows jsonb)
returns int
language plpgsql security definer set search_path = '' as $$
declare v_n int;
begin
  if p_org is null or not private.is_org_owner(p_org) then perform private.fail('not_found', 'Organisation not found.'); end if;
  perform private.check_family_rows(p_rows);
  delete from public.family_numbers where org_id = p_org and source = 'pasted';
  insert into public.family_numbers (org_id, source, phone, note, added_by)
  select p_org, 'pasted', e->>'phone', e->>'note', auth.uid() from jsonb_array_elements(p_rows) e;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- Setup (service role, `npm run families:sync`): sync this outside list for the organisation. Adding it again changes nothing.
create or replace function public.add_family_sync(p_org uuid, p_source text)
returns void
language sql security definer set search_path = '' as $$
  insert into public.family_syncs (org_id, source) values (p_org, p_source) on conflict (org_id, source) do nothing;
$$;

-- Job (service role): replace the organisation's numbers from this source with the rows just read, in one transaction.
-- Refuses an empty list (the old one stays). Returns how many numbers it now holds.
create or replace function public.sync_family_numbers(p_org uuid, p_source text, p_rows jsonb)
returns int
language plpgsql security definer set search_path = '' as $$
declare v_n int;
begin
  perform 1 from public.family_syncs where org_id = p_org and source = p_source for update;
  if not found then perform private.fail('not_found', 'This list is not set up for the organisation.'); end if;
  perform private.check_family_rows(p_rows);
  if jsonb_array_length(p_rows) = 0 then
    perform private.fail('invalid_input', 'The read brought no numbers, so the list was kept.');
  end if;
  delete from public.family_numbers where org_id = p_org and source = p_source;
  insert into public.family_numbers (org_id, source, phone, note)
  select p_org, p_source, e->>'phone', e->>'note' from jsonb_array_elements(p_rows) e;
  get diagnostics v_n = row_count;
  update public.family_syncs set last_synced_at = now(), last_count = v_n, last_error = null
   where org_id = p_org and source = p_source;
  return v_n;
end $$;

-- Job (service role): the read failed; keep the list and say why.
create or replace function public.record_family_sync_error(p_org uuid, p_source text, p_error text)
returns void
language sql security definer set search_path = '' as $$
  update public.family_syncs set last_error = left(coalesce(nullif(btrim(p_error), ''), 'Unknown error'), 500)
   where org_id = p_org and source = p_source;
$$;

revoke all on function private.check_family_rows(jsonb) from public, anon, authenticated;
revoke all on function public.add_family_sync(uuid, text), public.sync_family_numbers(uuid, text, jsonb),
  public.record_family_sync_error(uuid, text, text) from public, anon, authenticated;
grant execute on function public.add_family_sync(uuid, text), public.sync_family_numbers(uuid, text, jsonb),
  public.record_family_sync_error(uuid, text, text) to service_role;

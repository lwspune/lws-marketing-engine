-- 0041_family_numbers — current families (founder, 2026-12-16). Owners keep a list of students' and parents' WhatsApp
-- numbers. When a listed number writes to a WhatsApp number whose standard reply is on, it gets that reply ("this number
-- only sends automatic updates, please call the office"): at most once in 30 days, and never while a person is talking
-- to them there. Listed numbers are never handed to the lead check. Owners only; the list is replaced whole.
-- Numbers are stored the way WhatsApp names a contact (conversations.contact_id): 91 + the 10-digit mobile.
-- Parsing the pasted list is src/lib/domain/families.ts; sending is src/lib/inbox/familyReply.ts.

create table public.family_numbers (
  org_id uuid not null references public.organizations(id) on delete cascade,
  phone text not null check (phone ~ '^91[6-9][0-9]{9}$'),
  note text check (note is null or (note = btrim(note) and length(note) between 1 and 100)),
  added_by uuid references auth.users(id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (org_id, phone)
);

alter table public.family_numbers enable row level security;
create policy family_numbers_read on public.family_numbers for select to authenticated using (private.is_org_owner(org_id));
revoke insert, update, delete, truncate on public.family_numbers from authenticated, anon;

create table public.family_replies (
  account_id uuid primary key,
  org_id uuid not null,
  enabled boolean not null default false,
  body text not null check (body = btrim(body) and length(body) between 1 and 1000),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  foreign key (account_id, org_id) references public.connected_accounts(id, org_id) on delete cascade
);

alter table public.family_replies enable row level security;
create policy family_replies_read on public.family_replies for select to authenticated using (private.is_org_owner(org_id));
revoke insert, update, delete, truncate on public.family_replies from authenticated, anon;

alter table public.conversations add column family_replied_at timestamptz;

-- Owners: replace the organisation's whole list. Rows: [{phone, note}]. "Not found" also covers "not an owner".
create or replace function public.set_family_numbers(p_org uuid, p_rows jsonb)
returns int
language plpgsql security definer set search_path = '' as $$
declare v_n int;
begin
  if p_org is null or not private.is_org_owner(p_org) then perform private.fail('not_found', 'Organisation not found.'); end if;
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
  delete from public.family_numbers where org_id = p_org;
  insert into public.family_numbers (org_id, phone, note, added_by)
  select p_org, e->>'phone', e->>'note', auth.uid() from jsonb_array_elements(p_rows) e;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- Owners: save the standard reply for one WhatsApp number and switch it on or off.
create or replace function public.set_family_reply(p_account uuid, p_enabled boolean, p_body text)
returns void
language plpgsql security definer set search_path = '' as $$
declare a record; v_body text := btrim(coalesce(p_body, ''));
begin
  select ca.id, ca.org_id, ca.platform into a from public.connected_accounts ca where ca.id = p_account;
  if a.id is null or not private.is_org_owner(a.org_id) then perform private.fail('not_found', 'Account not found.'); end if;
  if a.platform <> 'whatsapp' then perform private.fail('invalid_input', 'The standard reply works on WhatsApp numbers only.'); end if;
  if length(v_body) not between 1 and 1000 then perform private.fail('invalid_input', 'The reply must be 1 to 1000 characters.'); end if;
  if p_enabled is null then perform private.fail('invalid_input', 'Say whether it is on or off.'); end if;
  insert into public.family_replies (account_id, org_id, enabled, body, updated_by, updated_at)
  values (a.id, a.org_id, p_enabled, v_body, auth.uid(), now())
  on conflict (account_id) do update set enabled = excluded.enabled, body = excluded.body, updated_by = excluded.updated_by, updated_at = now();
end $$;

-- Webhook: claim a listed number's chat for the standard reply. Returns the text to send, or no rows. One UPDATE checks
-- and marks, so a re-delivered or concurrent webhook can't send it twice. "A person replied" = a message went out in the
-- last 30 days that isn't our own standard reply (which goes out within seconds of its claim).
create or replace function public.claim_family_reply(p_external_id text, p_contact_id text)
returns table (conversation_id uuid, account_id uuid, body text)
language sql security definer set search_path = '' as $$
  update public.conversations c set family_replied_at = now()
    from public.connected_accounts ca, public.family_replies fr
   where ca.platform = 'whatsapp' and ca.external_id = p_external_id
     and c.account_id = ca.id and c.contact_id = p_contact_id
     and fr.account_id = ca.id and fr.enabled
     and exists (select 1 from public.family_numbers fn where fn.org_id = ca.org_id and fn.phone = c.contact_id)
     and (c.family_replied_at is null or c.family_replied_at < now() - interval '30 days')
     and (c.last_outgoing_at is null or c.last_outgoing_at < now() - interval '30 days'
          or (c.family_replied_at is not null and c.last_outgoing_at <= c.family_replied_at + interval '5 minutes'))
  returning c.id, ca.id, fr.body;
$$;

-- Webhook: the send failed, so the person's next message may try again.
create or replace function public.release_family_reply(p_conversation uuid)
returns void
language sql security definer set search_path = '' as $$
  update public.conversations set family_replied_at = null where id = p_conversation;
$$;

revoke all on function public.set_family_numbers(uuid, jsonb), public.set_family_reply(uuid, boolean, text) from public, anon;
grant execute on function public.set_family_numbers(uuid, jsonb), public.set_family_reply(uuid, boolean, text) to authenticated;
revoke all on function public.claim_family_reply(text, text), public.release_family_reply(uuid) from public, anon, authenticated;
grant execute on function public.claim_family_reply(text, text), public.release_family_reply(uuid) to service_role;

-- The hourly lead check (0016) skips listed numbers: a parent writing in is not a new lead.
create or replace function public.leads_to_check(p_channel text, p_limit int, p_org uuid default null)
returns table (conversation_id uuid, channel text, contact_id text, contact_name text, contact_username text, last_incoming_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, c.channel, c.contact_id, c.contact_name, c.contact_username, c.last_incoming_at
    from public.conversations c
   where c.channel = p_channel and (p_org is null or c.org_id = p_org) and c.last_incoming_at is not null and c.status <> 'not_lead'
     and (c.lead_checked_at is null or c.last_incoming_at > c.lead_checked_at)
     and not exists (select 1 from public.leads l where l.conversation_id = c.id)
     and not (c.channel = 'whatsapp' and exists (select 1 from public.leads l where l.org_id = c.org_id and l.contact = '+' || c.contact_id))
     and not (c.channel = 'whatsapp' and exists (select 1 from public.family_numbers fn where fn.org_id = c.org_id and fn.phone = c.contact_id))
   order by c.last_incoming_at desc
   limit least(greatest(coalesce(p_limit, 0), 0), 500);
$$;

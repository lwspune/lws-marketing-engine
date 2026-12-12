-- Leads an outside marketer hands over (founder, 2026-12-12). First: the Meta lead-form leads Saurabh ("Digital Marketing
-- Saurabh") collects in a Google Sheet, read in the daily "update leads" chat and added with `npm run leads:add --
-- --channel=agency --via="Digital Marketing Saurabh"`. Channel `agency`, the marketer's name in `page`; the Leads page
-- shows "<name> (ad)" with no channel in front. Same one-lead-per-number rule as every other source.

alter table public.leads drop constraint leads_channel_check;
alter table public.leads add constraint leads_channel_check
  check (channel in ('instagram', 'whatsapp', 'website', 'facebook', 'app', 'agency'));

-- A marketer's lead without the marketer's name would have no source to show.
alter table public.leads add constraint leads_agency_named
  check (channel <> 'agency' or nullif(btrim(page), '') is not null);

-- 0031's version, with 'agency' allowed.
create or replace function public.add_outside_leads(p_org uuid, p_channel text, p_rows jsonb)
returns int
language plpgsql security definer set search_path = '' as $$
declare r record; v_id uuid; n int := 0;
begin
  if not exists (select 1 from public.organizations where id = p_org) then perform private.fail('not_found', 'Organisation not found.'); end if;
  if p_channel is null or p_channel not in ('whatsapp', 'website', 'app', 'agency') then perform private.fail('invalid_input', 'Unknown channel.'); end if;
  if jsonb_typeof(p_rows) is distinct from 'array' then perform private.fail('invalid_input', 'Rows must be an array.'); end if;
  for r in select * from jsonb_to_recordset(p_rows)
                  as x(name text, contact text, course text, class_level text, lead_at timestamptz, page text, from_ad boolean, reason text) loop
    if r.lead_at is null then perform private.fail('invalid_input', 'Every lead needs its date.'); end if;
    if p_channel = 'agency' and nullif(btrim(r.page), '') is null then perform private.fail('invalid_input', 'Name the marketer.'); end if;
    v_id := null;
    insert into public.leads (org_id, channel, from_ad, name, contact, course, class_level, lead_at, page, reason)
    values (p_org, p_channel, coalesce(r.from_ad, false), nullif(btrim(r.name), ''), r.contact, nullif(btrim(r.course), ''),
            nullif(btrim(r.class_level), ''), r.lead_at, nullif(btrim(r.page), ''), nullif(btrim(r.reason), ''))
    on conflict do nothing
    returning id into v_id;
    if v_id is not null then n := n + 1; end if;
  end loop;
  return n;
end $$;

-- The first import (2026-12-12) went in as channel 'website' before this source existed.
update public.leads set channel = 'agency' where channel = 'website' and page = 'Digital Marketing Saurabh';

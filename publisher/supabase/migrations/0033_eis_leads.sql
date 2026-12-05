-- Leads already in EIS (founder, 2026-12-05). EIS ("Easy Institute Software", eisdigital.com) is where LWS's staff enter
-- enquiries. After each "update leads", the numbers in EIS's Enquiry List are read in a Claude Code chat (read-only) and
-- `npm run leads:eis` marks every GoPost lead with one of them: it leaves the Leads list and the Excel download. The row
-- stays, so the one-lead-per-contact rule keeps every import from adding that number again. Clearing eis_at undoes it.

alter table public.leads add column eis_at timestamptz;

create or replace function public.mark_leads_in_eis(p_org uuid, p_contacts text[])
returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not exists (select 1 from public.organizations where id = p_org) then perform private.fail('not_found', 'Organisation not found.'); end if;
  if p_contacts is null then perform private.fail('invalid_input', 'Give a list of numbers.'); end if;
  if exists (select 1 from unnest(p_contacts) c
              where c is null or not (c ~ '^\+[1-9][0-9]{7,14}$' or c ~ '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$')) then
    perform private.fail('invalid_input', 'Every contact must be a +<country><number> or an email.');
  end if;
  update public.leads set eis_at = now()
   where org_id = p_org and eis_at is null and contact = any (p_contacts);
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.mark_leads_in_eis(uuid, text[]) from public, anon, authenticated;
grant execute on function public.mark_leads_in_eis(uuid, text[]) to service_role;

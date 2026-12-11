-- 0039_admissions_feed_in_eis — the admissions feed says whether a lead is already in EIS (founder, 2026-12-11).
-- Admissions AI moves leads already in EIS to its In EIS stage, but only when "update leads" runs its EIS check; a lead
-- whose number was already in EIS still arrived there as New and sat in the telecallers' list until the next run.
-- `in_eis` lets it arrive in In EIS. It is true when the last EIS check marked the lead (eis_at, 0033) OR its number is
-- in GoPost's copy of EIS (eis_enquiries, 0035) as the student's or the guardian's, the same two numbers that check
-- uses, so a lead added after the check is caught too. Both columns hold +91 numbers like `leads.contact`, and both
-- are indexed (eis_enquiries_mobile_idx, eis_enquiries_guardian_idx).
--
-- A new output column changes the return type: drop and create again in this one transaction, as 0038 did. Admissions
-- AI ignores a field it doesn't know. Everything else is 0038's, unchanged.

drop function public.admissions_leads_after(text, timestamptz, uuid, int);

create function public.admissions_leads_after(p_org text, p_after_at timestamptz, p_after_id uuid, p_limit int)
returns table (
  id uuid, created_at timestamptz, lead_at timestamptz, name text, contact text, course text, class_level text,
  channel text, page text, from_ad boolean, reason text, account text, in_eis boolean
)
language plpgsql stable security definer set search_path = '' as $$
declare v_org uuid;
begin
  if p_limit is null or p_limit < 1 or p_limit > 500 then perform private.fail('invalid_input', 'A page holds 1 to 500 leads.'); end if;
  if (p_after_at is null) <> (p_after_id is null) then perform private.fail('invalid_input', 'A cursor has a time and an id.'); end if;
  select o.id into v_org from public.organizations o where o.slug = p_org;
  if v_org is null then perform private.fail('not_found', 'Organisation not found.'); end if;
  return query
    select l.id, l.created_at, l.lead_at, l.name, l.contact, l.course, l.class_level, l.channel, l.page, l.from_ad, l.reason,
           a.display_name,
           l.eis_at is not null
             or exists (select 1 from public.eis_enquiries e where e.org_id = v_org and e.mobile = l.contact)
             or exists (select 1 from public.eis_enquiries e where e.org_id = v_org and e.guardian = l.contact)
      from public.leads l
      left join public.connected_accounts a on a.id = l.account_id
     where l.org_id = v_org
       and l.contact ~ '^\+91[6-9][0-9]{9}$'
       and l.created_at < now() - interval '2 minutes'
       and (p_after_at is null or (l.created_at, l.id) > (p_after_at, p_after_id))
     order by l.created_at, l.id
     limit p_limit;
end $$;

revoke all on function public.admissions_leads_after(text, timestamptz, uuid, int) from public, anon, authenticated;
grant execute on function public.admissions_leads_after(text, timestamptz, uuid, int) to service_role;

-- 0038_admissions_feed_account — the admissions feed also names the connected account a lead came in on (founder,
-- 2026-12-11). Admissions AI files every GoPost lead under a source its telecallers read on the lead list, and wanted
-- "WhatsApp (7620699213)" and "WhatsApp (7020003600)" rather than one "WhatsApp": LWS has two numbers, and which one a
-- student wrote to says which ad or poster brought them. The number is the WhatsApp account's display name
-- (connect:whatsapp saves Meta's display_phone_number there); for Instagram and Facebook it is the handle or Page name.
-- A lead with no chat (website, app, outside WhatsApp numbers) has no account: its `page` already says where it came from.
--
-- A new output column changes the function's return type, which CREATE OR REPLACE cannot do, so it is dropped and
-- created again in this one transaction. Admissions AI ignores a field it doesn't know, so its live code keeps working
-- before its own change ships. Everything else is 0029's, unchanged.

drop function public.admissions_leads_after(text, timestamptz, uuid, int);

create function public.admissions_leads_after(p_org text, p_after_at timestamptz, p_after_id uuid, p_limit int)
returns table (
  id uuid, created_at timestamptz, lead_at timestamptz, name text, contact text, course text, class_level text,
  channel text, page text, from_ad boolean, reason text, account text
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
           a.display_name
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

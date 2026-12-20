-- 0047_call_list_rows — daily call lists (founder, 2026-12-20).
--
-- After "update leads", `npm run leads:calls` sends each counsellor their genuine leads on WhatsApp (from WhatsApp Web):
-- calls due on the day, then those with no call booked or a date that passed. It needs each lead's name and number with
-- its latest EIS enquiry, which lead_quality_view (owners, 0044) leaves out. Same join as that view and
-- eis_quality_rows (0035): a lead's latest enquiry on its number, as student or guardian, from p_since on. Read-only;
-- the service role only, one organisation at a time.

create function public.call_list_rows(p_org uuid, p_since date)
returns table (lead_id uuid, name text, contact text, channel text, from_ad boolean, page text, account text, enq_no text,
               enq_date date, verdict text, assigned_to text, status text, next_call_date date, next_call_known boolean)
language sql stable security definer set search_path = '' as $$
  select l.id, l.name, l.contact, l.channel, l.from_ad, l.page, ca.display_name, e.enq_no, e.enq_date, e.verdict,
         e.assigned_to, e.status, e.next_call_date, e.next_call_known
    from public.leads l
    left join public.connected_accounts ca on ca.id = l.account_id
    cross join lateral (
      select x.* from public.eis_enquiries x
       where x.org_id = l.org_id and (x.mobile = l.contact or x.guardian = l.contact)
       order by x.enq_date desc nulls last, x.enq_no desc limit 1) e
   where l.org_id = p_org and e.enq_date >= p_since
$$;

revoke all on function public.call_list_rows(uuid, date) from public, anon, authenticated;
grant execute on function public.call_list_rows(uuid, date) to service_role;

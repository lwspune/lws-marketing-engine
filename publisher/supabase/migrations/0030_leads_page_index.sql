-- 0030_leads_page_index — the Leads page reads one page of 100 at a time, newest first (2026-10-28). Its order is
-- (lead_at desc, id); with this index a page reads its 100 rows instead of sorting every lead (54 ms → 2 ms at 4,777 leads).

create index if not exists leads_lead_at_id_idx on public.leads(lead_at desc, id);

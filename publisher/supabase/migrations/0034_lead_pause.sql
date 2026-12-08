-- Pausing lead sources (founder, 2026-12-08). Matching the leads staff entered in EIS against EIS's comments showed PYQ
-- Vault's feeds (13–23% genuine) and the NDA age calculator (22%, half of them spam) bring the fewest genuine leads,
-- against 62–63% for the popup form and Facebook. The hourly leads job stops reading a paused feed or sheet; its cursor
-- (lead_feeds.cursor, lead_sheets.next_row) is kept, so a resume carries on from where it stopped. Leads already
-- imported stay. Service role only (`npm run leads:pause`); owners see what is paused on the Leads page.

alter table public.lead_feeds add column paused_at timestamptz;
alter table public.lead_sheets add column paused_at timestamptz;

-- Pause (p_paused true) or resume the org's feeds and sheets named by feed source or sheet kind. A source already in that
-- state is left alone, so a second pause keeps the first pause time. Returns how many feeds and sheets changed.
create or replace function public.pause_lead_sources(p_org uuid, p_sources text[], p_paused boolean)
returns int
language plpgsql security definer set search_path = '' as $$
declare v_feeds int; v_sheets int;
begin
  if not exists (select 1 from public.organizations where id = p_org) then perform private.fail('not_found', 'Organisation not found.'); end if;
  if p_paused is null or p_sources is null or cardinality(p_sources) = 0 then
    perform private.fail('invalid_input', 'Name at least one source, and pause or resume.');
  end if;
  if exists (select 1 from unnest(p_sources) s
             where s is null or s not in ('pyqvault_account', 'pyqvault_quiz', 'pyqvault_board', 'age_calculator', 'popup_form')) then
    perform private.fail('invalid_input', 'Unknown source: use pyqvault_account, pyqvault_quiz, pyqvault_board, age_calculator or popup_form.');
  end if;

  update public.lead_feeds set paused_at = case when p_paused then now() end
   where org_id = p_org and source = any (p_sources) and (paused_at is null) = p_paused;
  get diagnostics v_feeds = row_count;
  update public.lead_sheets set paused_at = case when p_paused then now() end
   where org_id = p_org and kind = any (p_sources) and (paused_at is null) = p_paused;
  get diagnostics v_sheets = row_count;
  return v_feeds + v_sheets;
end $$;
revoke all on function public.pause_lead_sources(uuid, text[], boolean) from public, anon, authenticated;
grant execute on function public.pause_lead_sources(uuid, text[], boolean) to service_role;

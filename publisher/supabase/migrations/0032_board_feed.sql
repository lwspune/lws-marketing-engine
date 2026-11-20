-- PYQ Vault's third lead feed (founder, 2026-11-20): Maharashtra SSC (Class 10) students who gave a mobile and agreed
-- to be contacted, served by PYQ Vault at /api/leads/defence?source=board (its migration 0276). Its own row in
-- lead_feeds, so it has its own cursor and starts from the beginning; the account and quiz feeds are unchanged.

alter table public.lead_feeds drop constraint lead_feeds_source_check;
alter table public.lead_feeds add constraint lead_feeds_source_check
  check (source in ('pyqvault_account', 'pyqvault_quiz', 'pyqvault_board'));

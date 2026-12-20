-- 0045_ai_replies — automatic AI replies to WhatsApp enquiries (founder, 2026-12-16 → 2026-12-20). On a WhatsApp number
-- whose assistant is switched on, Claude Haiku 5.5 answers new enquiries: it asks name, class, city and course one message
-- at a time, answers only from the owner's fact sheet, never quotes fees, timings or batch dates, and hands anything else
-- to a person. Practice saves what it would have sent; Live sends it. The database is the gate:
--   * an incoming message makes a chat due a minute later (so a burst of messages gets one answer), but only on a number
--     that is switched on, in a chat begun since the mode last changed, and not for old history;
--   * pg_cron calls /api/cron/ai-replies each minute while something is due; the job claims one chat at a time
--     (claim_ai_turn), and saving the turn (record_ai_turn) decides whether it may be sent;
--   * a person's reply takes the chat over for good; current families are never answered; 8 AI messages per chat per
--     day and the number's daily cap hand the chat to a person;
--   * all four answers, or two quiet hours, close the chat and save the lead complete (name, class, city, course), so
--     Admissions AI and the EIS import get it whole (they only take new leads).
-- Owners alone see or change any of it. Pure rules: src/lib/domain/aiReplies.ts; the job: src/lib/inbox/aiReplies.ts.

-- ---------------------------------------------------------------------------------------------
-- Settings, one row per WhatsApp number. `since` moves whenever the mode changes: only chats begun after it are answered.

create table public.ai_reply_settings (
  account_id uuid primary key,
  org_id uuid not null,
  mode text not null default 'off' check (mode in ('off', 'practice', 'live')),
  facts text not null default '' check (length(facts) <= 6000),
  daily_cap int not null default 200 check (daily_cap between 1 and 1000),
  since timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  foreign key (account_id, org_id) references public.connected_accounts(id, org_id) on delete cascade,
  constraint ai_reply_settings_has_facts check (mode = 'off' or btrim(facts) <> ''),
  -- Live needs every [ ] line of the draft fact sheet filled in or deleted.
  constraint ai_reply_settings_live_ready check (mode <> 'live' or facts !~ '\[[^]]*\]')
);

alter table public.ai_reply_settings enable row level security;
create policy ai_reply_settings_read on public.ai_reply_settings for select to authenticated using (private.is_org_owner(org_id));
revoke all on public.ai_reply_settings from anon;
revoke insert, update, delete, truncate on public.ai_reply_settings from authenticated;

-- ---------------------------------------------------------------------------------------------
-- Each chat's AI state. ai_state: null (the AI hasn't taken part), active (asking), done (lead saved or closed; still
-- answers questions), handed_over (a person's now, for good), stopped (an owner stopped it). ai_due_at: when the next turn
-- is due; a claim pushes it 5 minutes on, so a run cut off midway is retried, and saving the turn clears it.

alter table public.conversations
  add column ai_state text check (ai_state in ('active', 'done', 'handed_over', 'stopped')),
  add column ai_handover_reason text check (ai_handover_reason is null or length(ai_handover_reason) <= 300),
  add column ai_due_at timestamptz,
  add column ai_claimed_at timestamptz,
  add column ai_attempts int not null default 0 check (ai_attempts >= 0),
  add column ai_name text check (ai_name is null or length(ai_name) between 1 and 200),
  add column ai_class text check (ai_class is null or length(ai_class) between 1 and 20),
  add column ai_city text check (ai_city is null or length(ai_city) between 1 and 80),
  add column ai_course text check (ai_course is null or length(ai_course) between 1 and 80),
  add column ai_enquiry boolean,
  -- The AI's Inbox label (founder 2026-12-20, src/lib/domain/chatLabels.ts): who should act after a hand-over or a turn
  -- it left unanswered. Null while it is answering. An owner's own label (0046) wins over it.
  add column ai_label text check (ai_label in ('reply_needed', 'spam', 'no_reply')),
  add column ai_lead_at timestamptz,
  -- The last message a person (not GoPost itself) sent in the chat.
  add column last_person_reply_at timestamptz;

create index conversations_ai_due on public.conversations (ai_due_at) where ai_due_at is not null;
create index conversations_ai_active on public.conversations (last_incoming_at) where ai_state = 'active';

-- Every message that went out before today was a person's, as far as the assistant is concerned.
update public.conversations set last_person_reply_at = last_outgoing_at where last_outgoing_at is not null;

-- Sent by GoPost itself (the ad auto-reply, the families reply, the assistant), not by a person.
alter table public.messages add column automated boolean not null default false;

alter table public.leads add column city text check (city is null or (city = btrim(city) and length(city) between 1 and 80));

-- ---------------------------------------------------------------------------------------------
-- Every turn: what the AI sent or would have sent, or why it handed over, and what it cost. Kept 12 months, like messages.

create table public.ai_turns (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  account_id uuid not null,
  conversation_id uuid not null,
  created_at timestamptz not null default now(),
  mode text not null check (mode in ('practice', 'live')),
  outcome text not null check (outcome in ('draft', 'sending', 'sent', 'failed', 'handed_over', 'no_reply', 'skipped')),
  reply text not null default '' check (length(reply) <= 1000),
  kind text check (kind is null or kind in ('question', 'answer', 'fees', 'closing', 'other')),
  reason text check (reason is null or length(reason) <= 300),
  input_tokens int not null default 0 check (input_tokens >= 0),
  output_tokens int not null default 0 check (output_tokens >= 0),
  cost_usd numeric(10, 6) not null default 0 check (cost_usd >= 0),
  message_id text check (message_id is null or length(message_id) between 1 and 400),
  error text check (error is null or length(error) <= 300),
  foreign key (conversation_id, org_id) references public.conversations(id, org_id) on delete cascade,
  foreign key (account_id, org_id) references public.connected_accounts(id, org_id) on delete cascade
);

create index ai_turns_conversation on public.ai_turns (conversation_id, created_at);
create index ai_turns_account on public.ai_turns (account_id, created_at);

alter table public.ai_turns enable row level security;
create policy ai_turns_read on public.ai_turns for select to authenticated using (private.is_org_owner(org_id));
revoke all on public.ai_turns from anon;
revoke insert, update, delete, truncate on public.ai_turns from authenticated;

-- ---------------------------------------------------------------------------------------------
-- 0025's ingest_messages, plus `automated` on each row (GoPost's own sends set it; the webhook never does).

create or replace function public.ingest_messages(p_platform text, p_external_id text, p_rows jsonb)
returns table (account_id uuid, conversation_id uuid, contact_id text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare a record; r record; v_conv uuid; v_preview text;
begin
  if p_platform is null or p_platform not in ('instagram', 'whatsapp', 'facebook') then perform private.fail('invalid_input', 'Unknown channel.'); end if;
  if jsonb_typeof(p_rows) is distinct from 'array' then perform private.fail('invalid_input', 'Rows must be an array.'); end if;
  for a in select ca.id, ca.org_id from public.connected_accounts ca
            where ca.platform = p_platform and ca.external_id = p_external_id and (ca.platform <> 'facebook' or ca.inbox) loop
    for r in select * from jsonb_to_recordset(p_rows) as x(contact_id text, mid text, direction text, body text, attachment text,
                     sent_at timestamptz, source text, ad_id text, deleted boolean, contact_name text, automated boolean) order by x.sent_at loop
      if coalesce(r.deleted, false) then
        delete from public.messages m using public.conversations c
         where m.conversation_id = c.id and c.account_id = a.id and c.contact_id = r.contact_id and m.external_id = r.mid;
        continue;
      end if;
      v_preview := left(case when coalesce(r.body, '') = '' and r.attachment is not null then '[' || r.attachment || ']' else coalesce(r.body, '') end, 200);
      insert into public.conversations as c (org_id, account_id, channel, contact_id, contact_name, source, ad_id, first_message_at,
                                             last_message_at, last_incoming_at, last_outgoing_at, preview)
      values (a.org_id, a.id, p_platform, r.contact_id, left(nullif(btrim(r.contact_name), ''), 200), coalesce(r.source, 'direct'), r.ad_id,
              r.sent_at, r.sent_at, case when r.direction = 'in' then r.sent_at end, case when r.direction = 'out' then r.sent_at end, v_preview)
      on conflict (account_id, contact_id) do update set
        contact_name = coalesce(excluded.contact_name, c.contact_name),
        first_message_at = least(c.first_message_at, excluded.first_message_at),
        last_message_at = greatest(c.last_message_at, excluded.last_message_at),
        last_incoming_at = greatest(c.last_incoming_at, excluded.last_incoming_at),
        last_outgoing_at = greatest(c.last_outgoing_at, excluded.last_outgoing_at),
        preview = case when excluded.last_message_at >= c.last_message_at then excluded.preview else c.preview end
      returning c.id into v_conv;
      insert into public.messages (org_id, conversation_id, external_id, direction, body, attachment, sent_at, automated)
      values (a.org_id, v_conv, r.mid, r.direction, coalesce(r.body, ''), r.attachment, r.sent_at, coalesce(r.automated, false))
      on conflict (conversation_id, external_id) do nothing;
    end loop;
    return query
      select a.id, c.id, c.contact_id from public.conversations c
       where c.account_id = a.id and c.contact_name is null and c.contact_username is null
         and c.contact_id in (select x.contact_id from jsonb_to_recordset(p_rows) as x(contact_id text, deleted boolean) where not coalesce(x.deleted, false));
  end loop;
end $$;

revoke all on function public.ingest_messages(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.ingest_messages(text, text, jsonb) to service_role;

-- ---------------------------------------------------------------------------------------------
-- After each stored message. Incoming: due a minute later, if the assistant may answer this chat (history older than an
-- hour sets nothing off). Outgoing from a person: the chat is theirs from now on.

create or replace function private.ai_on_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c record; v_ai boolean;
begin
  if new.direction = 'in' then
    if new.sent_at > now() - interval '1 hour' then
      update public.conversations cv set ai_due_at = greatest(new.sent_at, now()) + interval '60 seconds'
        from public.ai_reply_settings s
       where cv.id = new.conversation_id and cv.channel = 'whatsapp' and s.account_id = cv.account_id
         and s.mode <> 'off' and cv.first_message_at >= s.since
         and (cv.ai_state is null or cv.ai_state in ('active', 'done'))
         and cv.last_person_reply_at is null and cv.status <> 'not_lead';
    end if;
  elsif not new.automated then
    select cv.id, cv.ai_state, cv.account_id, cv.first_message_at into c from public.conversations cv where cv.id = new.conversation_id;
    v_ai := c.ai_state is not null or exists (
      select 1 from public.ai_reply_settings s where s.account_id = c.account_id and s.mode <> 'off' and c.first_message_at >= s.since);
    update public.conversations cv set
        last_person_reply_at = greatest(cv.last_person_reply_at, new.sent_at),
        ai_due_at = null,
        ai_state = case when cv.ai_state in ('handed_over', 'stopped') then cv.ai_state when v_ai then 'handed_over' end,
        ai_handover_reason = case when cv.ai_state in ('handed_over', 'stopped') then cv.ai_handover_reason when v_ai then 'A person replied' end
     where cv.id = new.conversation_id;
  end if;
  return null;
end $$;

revoke all on function private.ai_on_message() from public, anon, authenticated;

create trigger messages_ai after insert on public.messages for each row execute function private.ai_on_message();

-- ---------------------------------------------------------------------------------------------
-- Owners: the mode, fact sheet and daily cap of one WhatsApp number; stop the AI in one chat.

create or replace function public.set_ai_reply(p_account uuid, p_mode text, p_facts text, p_daily_cap int)
returns void
language plpgsql security definer set search_path = '' as $$
declare a record; v_facts text := btrim(coalesce(p_facts, ''));
begin
  select ca.id, ca.org_id, ca.platform into a from public.connected_accounts ca where ca.id = p_account;
  if a.id is null or not private.is_org_owner(a.org_id) then perform private.fail('not_found', 'Account not found.'); end if;
  if a.platform <> 'whatsapp' then perform private.fail('invalid_input', 'The AI assistant works on WhatsApp numbers only.'); end if;
  if p_mode is null or p_mode not in ('off', 'practice', 'live') then perform private.fail('invalid_input', 'Pick Off, Practice or Live.'); end if;
  if length(v_facts) > 6000 then perform private.fail('invalid_input', 'The fact sheet can be up to 6000 characters.'); end if;
  if p_mode <> 'off' and v_facts = '' then perform private.fail('invalid_input', 'Write the fact sheet first.'); end if;
  if p_mode = 'live' and v_facts ~ '\[[^]]*\]' then
    perform private.fail('invalid_input', 'Fill in or delete every [ ] line in the fact sheet before going Live.');
  end if;
  if p_daily_cap is null or p_daily_cap not between 1 and 1000 then perform private.fail('invalid_input', 'The daily limit must be 1 to 1000 AI messages.'); end if;
  insert into public.ai_reply_settings as s (account_id, org_id, mode, facts, daily_cap, since, updated_by, updated_at)
  values (a.id, a.org_id, p_mode, v_facts, p_daily_cap, now(), auth.uid(), now())
  on conflict (account_id) do update set
    mode = excluded.mode, facts = excluded.facts, daily_cap = excluded.daily_cap,
    since = case when s.mode is distinct from excluded.mode then now() else s.since end,
    updated_by = excluded.updated_by, updated_at = now();
end $$;

create or replace function public.stop_ai_chat(p_conversation uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare c record;
begin
  select cv.id, cv.org_id into c from public.conversations cv where cv.id = p_conversation for update;
  if c.id is null or not private.is_org_owner(c.org_id) then perform private.fail('not_found', 'Chat not found.'); end if;
  update public.conversations set ai_state = 'stopped', ai_due_at = null, ai_handover_reason = 'Stopped by an owner' where id = c.id;
end $$;

revoke all on function public.set_ai_reply(uuid, text, text, int), public.stop_ai_chat(uuid) from public, anon;
grant execute on function public.set_ai_reply(uuid, text, text, int), public.stop_ai_chat(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Closing a chat: done, and its lead saved if it was an enquiry and something was learnt. The lead carries everything at
-- once, because Admissions AI and the EIS import take only new leads. A number that is already a lead isn't added again.

create or replace function private.finish_ai_chat(p_conversation uuid, p_quiet boolean)
returns void
language plpgsql security definer set search_path = '' as $$
declare c record; v_lead uuid; v_about text;
begin
  select cv.* into c from public.conversations cv where cv.id = p_conversation for update;
  if c.id is null then return; end if;
  update public.conversations set ai_state = 'done', lead_checked_at = greatest(lead_checked_at, last_incoming_at) where id = c.id;
  if c.ai_enquiry is not true or c.status = 'not_lead' or c.channel <> 'whatsapp' or c.contact_id !~ '^[1-9][0-9]{7,14}$'
     or num_nonnulls(c.ai_name, c.ai_class, c.ai_city, c.ai_course) = 0
     or exists (select 1 from public.family_numbers fn where fn.org_id = c.org_id and fn.phone = c.contact_id) then
    return;
  end if;
  v_about := nullif(concat_ws(', ', 'class ' || c.ai_class, 'from ' || c.ai_city, 'wants ' || c.ai_course), '');
  insert into public.leads (org_id, conversation_id, account_id, channel, from_ad, name, contact, course, class_level, city, lead_at, reason)
  values (c.org_id, c.id, c.account_id, 'whatsapp', c.source = 'ad', c.ai_name, '+' || c.contact_id, c.ai_course, c.ai_class, c.ai_city,
          c.first_message_at,
          left('WhatsApp assistant' || coalesce(': ' || v_about, '') || case when p_quiet then ' (stopped answering)' else '' end, 300))
  on conflict do nothing
  returning id into v_lead;
  if v_lead is not null then
    update public.conversations set ai_lead_at = now(),
                                    status = case when status = 'new' then 'interested' else status end,
                                    status_updated_at = case when status = 'new' then now() else status_updated_at end
     where id = c.id;
  end if;
end $$;

-- Two quiet hours close an active chat (pg_cron, each minute).
create or replace function private.finish_quiet_ai_chats()
returns int
language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  for r in select id from public.conversations
            where ai_state = 'active' and last_incoming_at < now() - interval '2 hours' for update skip locked loop
    perform private.finish_ai_chat(r.id, true);
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function private.finish_ai_chat(uuid, boolean), private.finish_quiet_ai_chats() from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- The job (service role). Claim one due chat: what the AI needs to answer it. Chats that are no longer the AI's lose
-- their due time; chats past a limit go to a person.

create or replace function public.claim_ai_turn()
returns table (conversation_id uuid, account_id uuid, contact_id text, claimed_at timestamptz, mode text, facts text,
               name text, class_level text, city text, course text, turns_before int)
language plpgsql security definer set search_path = '' as $$
declare r record; v_reason text; v_n int;
begin
  for r in
    select cv.id, cv.org_id, cv.account_id, cv.contact_id, cv.ai_state, cv.ai_attempts, cv.first_message_at, cv.last_incoming_at,
           cv.last_person_reply_at, cv.status, cv.ai_name, cv.ai_class, cv.ai_city, cv.ai_course,
           s.mode as s_mode, s.facts as s_facts, s.daily_cap, s.since
      from public.conversations cv
      left join public.ai_reply_settings s on s.account_id = cv.account_id
     where cv.ai_due_at <= now()
     order by cv.ai_due_at
     for update of cv skip locked
  loop
    if r.s_mode is null or r.s_mode = 'off' or r.first_message_at < r.since or r.status = 'not_lead'
       or r.ai_state in ('handed_over', 'stopped') or r.last_person_reply_at is not null
       -- WhatsApp allows a free reply only within 24 hours of their last message.
       or r.last_incoming_at is null or r.last_incoming_at < now() - interval '23 hours'
       or exists (select 1 from public.family_numbers fn where fn.org_id = r.org_id and fn.phone = r.contact_id) then
      update public.conversations set ai_due_at = null where id = r.id;
      continue;
    end if;
    v_reason := null;
    if r.ai_attempts >= 3 then
      v_reason := 'The AI kept failing on this chat';
    else
      select count(*) into v_n from public.ai_turns t
       where t.conversation_id = r.id and t.outcome in ('draft', 'sending', 'sent') and t.created_at > now() - interval '24 hours';
      if v_n >= 8 then
        v_reason := '8 AI messages today: over to a person';
      else
        select count(*) into v_n from public.ai_turns t
         where t.account_id = r.account_id and t.outcome in ('draft', 'sending', 'sent') and t.created_at > now() - interval '24 hours';
        if v_n >= r.daily_cap then v_reason := 'Today''s AI limit reached'; end if;
      end if;
    end if;
    if v_reason is not null then
      update public.conversations set ai_due_at = null, ai_state = 'handed_over', ai_handover_reason = v_reason where id = r.id;
      continue;
    end if;
    update public.conversations set ai_claimed_at = now(), ai_due_at = now() + interval '5 minutes', ai_attempts = ai_attempts + 1
     where id = r.id;
    return query select r.id, r.account_id, r.contact_id, now(), r.s_mode, r.s_facts, r.ai_name, r.ai_class, r.ai_city, r.ai_course,
      (select count(*)::int from public.ai_turns t where t.conversation_id = r.id and t.outcome in ('draft', 'sending', 'sent'));
    return;
  end loop;
end $$;

-- Save a turn. It may be sent only if the chat is still the one claimed and still the AI's, and the number is Live.
-- p_turn: {action: reply|handover|none, reply, kind, reason, is_enquiry, label, fields: {name, class_level, city, course},
--          input_tokens, output_tokens, cost_usd}.
create or replace function public.record_ai_turn(p_conversation uuid, p_claimed_at timestamptz, p_turn jsonb)
returns table (turn_id uuid, send boolean)
language plpgsql security definer set search_path = '' as $$
declare
  c record; s record; v_id uuid; v_outcome text; v_send boolean := false;
  v_action text := p_turn->>'action';
  v_kind text := p_turn->>'kind';
  v_reason text := left(nullif(btrim(p_turn->>'reason'), ''), 300);
  v_name text := nullif(btrim(left(btrim(p_turn->'fields'->>'name'), 200)), '');
  v_class text := nullif(btrim(left(btrim(p_turn->'fields'->>'class_level'), 20)), '');
  v_city text := nullif(btrim(left(btrim(p_turn->'fields'->>'city'), 80)), '');
  v_course text := nullif(btrim(left(btrim(p_turn->'fields'->>'course'), 80)), '');
  v_label text := case when p_turn->>'label' in ('reply_needed', 'spam', 'no_reply') then p_turn->>'label' end;
begin
  if v_action is null or v_action not in ('reply', 'handover', 'none') then perform private.fail('invalid_input', 'Unknown action.'); end if;
  if v_kind is not null and v_kind not in ('question', 'answer', 'fees', 'closing', 'other') then v_kind := null; end if;
  select cv.* into c from public.conversations cv where cv.id = p_conversation for update;
  if c.id is null then perform private.fail('not_found', 'Chat not found.'); end if;
  select st.mode into s from public.ai_reply_settings st where st.account_id = c.account_id;
  if c.ai_claimed_at is distinct from p_claimed_at or c.ai_state in ('handed_over', 'stopped') or c.last_person_reply_at is not null
     or s.mode is null or s.mode = 'off' then
    v_outcome := 'skipped';
  elsif v_action = 'handover' then v_outcome := 'handed_over';
  elsif v_action = 'none' then v_outcome := 'no_reply';
  elsif s.mode = 'live' then v_outcome := 'sending'; v_send := true;
  else v_outcome := 'draft';
  end if;
  insert into public.ai_turns (org_id, account_id, conversation_id, mode, outcome, reply, kind, reason, input_tokens, output_tokens, cost_usd)
  values (c.org_id, c.account_id, c.id, case when s.mode = 'live' then 'live' else 'practice' end, v_outcome,
          case when v_action in ('reply', 'handover') then left(coalesce(p_turn->>'reply', ''), 1000) else '' end, v_kind, v_reason,
          greatest(coalesce((p_turn->>'input_tokens')::int, 0), 0), greatest(coalesce((p_turn->>'output_tokens')::int, 0), 0),
          greatest(coalesce((p_turn->>'cost_usd')::numeric, 0), 0))
  returning id into v_id;
  if v_outcome = 'skipped' then
    return query select v_id, false;
    return;
  end if;
  update public.conversations cv set
      ai_name = coalesce(v_name, cv.ai_name), ai_class = coalesce(v_class, cv.ai_class),
      ai_city = coalesce(v_city, cv.ai_city), ai_course = coalesce(v_course, cv.ai_course),
      ai_enquiry = coalesce((p_turn->>'is_enquiry')::boolean, cv.ai_enquiry),
      ai_attempts = 0,
      -- A message that came in while the AI was thinking has moved ai_due_at: leave it, so that message is answered too.
      ai_due_at = case when v_action = 'handover' or cv.ai_due_at = p_claimed_at + interval '5 minutes' then null else cv.ai_due_at end,
      ai_state = case when v_action = 'handover' then 'handed_over' else coalesce(cv.ai_state, 'active') end,
      ai_handover_reason = case when v_action = 'handover' then coalesce(v_reason, 'Handed over by the AI') else cv.ai_handover_reason end,
      -- A hand-over always has a label (needing a person when the AI gave none); a reply clears it.
      ai_label = case when v_action = 'handover' then coalesce(v_label, 'reply_needed') when v_action = 'none' then v_label end
   where cv.id = c.id
  returning cv.* into c;
  if c.ai_state = 'active' and num_nonnulls(c.ai_name, c.ai_class, c.ai_city, c.ai_course) = 4 then
    perform private.finish_ai_chat(c.id, false);
  end if;
  return query select v_id, v_send;
end $$;

create or replace function public.ai_turn_sent(p_turn uuid, p_message_id text)
returns void
language sql security definer set search_path = '' as $$
  update public.ai_turns set outcome = 'sent', message_id = left(nullif(btrim(p_message_id), ''), 400)
   where id = p_turn and outcome = 'sending';
$$;

create or replace function public.ai_turn_failed(p_turn uuid, p_error text)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_conv uuid; v_error text := left(coalesce(nullif(btrim(p_error), ''), 'Unknown error'), 300);
begin
  update public.ai_turns set outcome = 'failed', error = v_error where id = p_turn and outcome = 'sending'
  returning conversation_id into v_conv;
  if v_conv is null then return; end if;
  update public.conversations set ai_state = 'handed_over', ai_due_at = null, ai_handover_reason = left('Couldn''t send: ' || v_error, 300)
   where id = v_conv and ai_state is distinct from 'stopped';
end $$;

revoke all on function public.claim_ai_turn(), public.record_ai_turn(uuid, timestamptz, jsonb), public.ai_turn_sent(uuid, text),
  public.ai_turn_failed(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_ai_turn(), public.record_ai_turn(uuid, timestamptz, jsonb), public.ai_turn_sent(uuid, text),
  public.ai_turn_failed(uuid, text) to service_role;

-- ---------------------------------------------------------------------------------------------
-- Each minute: close quiet chats here, and call the app only when a chat is due (most minutes cost nothing).
-- Same URL base and secret as the publisher tick (0003).

create or replace function private.trigger_ai_replies() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_url text := (select decrypted_secret from vault.decrypted_secrets where name = 'publisher_cron_url');
  v_secret text := (select decrypted_secret from vault.decrypted_secrets where name = 'publisher_cron_secret');
begin
  perform private.finish_quiet_ai_chats();
  if v_url is null or v_secret is null then return; end if;
  if not exists (select 1 from public.conversations where ai_due_at <= now()) then return; end if;
  perform net.http_post(
    url := replace(v_url, '/api/cron/publish', '/api/cron/ai-replies'),
    headers := jsonb_build_object('content-type', 'application/json', 'authorization', 'Bearer ' || v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
end $$;

create or replace function private.purge_old_ai_turns() returns void
language sql security definer set search_path = '' as $$
  delete from public.ai_turns where created_at < now() - interval '12 months';
$$;

revoke all on function private.trigger_ai_replies(), private.purge_old_ai_turns() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname in ('ai-replies-tick', 'ai-turns-retention');
select cron.schedule('ai-replies-tick', '* * * * *', $$select private.trigger_ai_replies()$$);
select cron.schedule('ai-turns-retention', '10 22 * * *', $$select private.purge_old_ai_turns()$$);

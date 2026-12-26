-- 0049_phone_greeting — let a WhatsApp Business app number's automatic greeting through (founder, 2026-12-26).
-- +91 70200 03600 runs on the WhatsApp Business app (coexistence, SETUP.md step 10). Its phone sends every new chat a file
-- (a brochure) within seconds: 673 of its chats got one, always a single file with no text, never later than a minute
-- after the person's first message. GoPost receives it as a message from our side, and 0045 counts any such message as a
-- person replying, so the assistant would hand almost every chat over before saying a word.
--
-- Now each number has a phone-greeting switch (off by default; on for 70200 03600 only). With it on, the phone's file is
-- marked as the greeting and does not take the chat over when it is:
--   * the chat's first message from our side, a file with no text, not sent by GoPost, and
--   * within 60 seconds of the person's first message, or, stored before their message, sent while the chat is under a
--     minute old.
-- If the person's first message then comes more than a minute after such a file, staff began the chat: the mark is taken
-- back and the chat is theirs, as before. Everything else staff send still takes the chat over for good.

alter table public.ai_reply_settings add column phone_greeting boolean not null default false;

-- The phone app's automatic greeting, as above. Set only by the trigger below.
alter table public.messages add column phone_greeting boolean not null default false;

-- ---------------------------------------------------------------------------------------------
-- Before each stored message: is it the phone's greeting?

create or replace function private.mark_phone_greeting() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_first_in timestamptz; v_started timestamptz;
begin
  new.phone_greeting := false;
  if new.direction <> 'out' or new.automated or new.attachment is null or btrim(coalesce(new.body, '')) <> '' then return new; end if;
  if not exists (
    select 1 from public.conversations cv join public.ai_reply_settings s on s.account_id = cv.account_id
     where cv.id = new.conversation_id and cv.channel = 'whatsapp' and s.phone_greeting) then
    return new;
  end if;
  -- Only the chat's first message from our side.
  if exists (select 1 from public.messages m where m.conversation_id = new.conversation_id and m.direction = 'out') then return new; end if;
  select min(m.sent_at) into v_first_in from public.messages m where m.conversation_id = new.conversation_id and m.direction = 'in';
  if v_first_in is not null then
    new.phone_greeting := abs(extract(epoch from new.sent_at - v_first_in)) <= 60;
  else
    select cv.first_message_at into v_started from public.conversations cv where cv.id = new.conversation_id;
    new.phone_greeting := v_started >= new.sent_at - interval '60 seconds';
  end if;
  return new;
end $$;

revoke all on function private.mark_phone_greeting() from public, anon, authenticated;

create trigger messages_phone_greeting before insert on public.messages for each row execute function private.mark_phone_greeting();

-- ---------------------------------------------------------------------------------------------
-- 0048's ai_on_message, with the greeting: it isn't a person replying; and a "greeting" the person answers more than a
-- minute later was staff starting the chat, so it counts as theirs after all.

create or replace function private.ai_on_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c record; v_ai boolean; v_greeting timestamptz;
begin
  if new.direction = 'in' then
    if not exists (select 1 from public.messages m where m.conversation_id = new.conversation_id and m.direction = 'in' and m.id <> new.id) then
      select m.sent_at into v_greeting from public.messages m
       where m.conversation_id = new.conversation_id and m.phone_greeting and m.sent_at < new.sent_at - interval '60 seconds';
      if v_greeting is not null then
        update public.messages set phone_greeting = false where conversation_id = new.conversation_id and phone_greeting;
        update public.conversations cv set last_person_reply_at = greatest(cv.last_person_reply_at, v_greeting)
         where cv.id = new.conversation_id;
      end if;
    end if;
    if new.sent_at > now() - interval '1 hour' then
      update public.conversations cv set ai_due_at = greatest(new.sent_at, now()) + interval '25 seconds'
        from public.ai_reply_settings s
       where cv.id = new.conversation_id and cv.channel = 'whatsapp' and s.account_id = cv.account_id
         and s.mode <> 'off' and cv.first_message_at >= s.since
         and (cv.ai_state is null or cv.ai_state in ('active', 'done'))
         and cv.last_person_reply_at is null and cv.status <> 'not_lead';
    end if;
  elsif not new.automated and not new.phone_greeting then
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

-- ---------------------------------------------------------------------------------------------
-- 0045's set_ai_reply, plus the switch. Left out (null), it stays as it was, so a caller that doesn't know it changes
-- nothing; a new number starts with it off.

drop function public.set_ai_reply(uuid, text, text, int);

create or replace function public.set_ai_reply(p_account uuid, p_mode text, p_facts text, p_daily_cap int, p_phone_greeting boolean default null)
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
  insert into public.ai_reply_settings as s (account_id, org_id, mode, facts, daily_cap, phone_greeting, since, updated_by, updated_at)
  values (a.id, a.org_id, p_mode, v_facts, p_daily_cap, coalesce(p_phone_greeting, false), now(), auth.uid(), now())
  on conflict (account_id) do update set
    mode = excluded.mode, facts = excluded.facts, daily_cap = excluded.daily_cap,
    phone_greeting = coalesce(p_phone_greeting, s.phone_greeting),
    since = case when s.mode is distinct from excluded.mode then now() else s.since end,
    updated_by = excluded.updated_by, updated_at = now();
end $$;

revoke all on function public.set_ai_reply(uuid, text, text, int, boolean) from public, anon;
grant execute on function public.set_ai_reply(uuid, text, text, int, boolean) to authenticated;

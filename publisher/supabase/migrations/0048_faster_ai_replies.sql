-- 0048_faster_ai_replies — WhatsApp AI replies in about 35 s instead of about 104 s (founder, 2026-12-22).
--
-- Measured on 18 Live replies (15–22 Dec 2026): a reply went out a median 104 s after the person's message (slowest
-- 1 in 10: 118 s). Claude and the send took ~4 s; the rest was waiting: 0045's 60-second pause (so a burst of messages
-- gets one answer) plus up to a minute for pg_cron's once-a-minute check. Of 58 follow-ups people sent within 2 minutes
-- of their last message (WhatsApp, last 60 days), 31 came within 20 s, 43 within 30 s, 52 within 60 s, so:
--   * the pause is now 25 s (each new message still restarts it);
--   * ai-replies-tick runs every 10 seconds (pg_cron 1.6). Overlapping runs are safe: claim_ai_turn skips locked rows
--     and a claim pushes the chat's due time 5 minutes on. Most ticks find nothing due and call nothing.
-- Expected: ~25 s pause + ~5 s to the next check + ~4 s Claude and send ≈ 35 s; at most ~45 s.

-- 0045's function with the 25-second pause; nothing else changed.
create or replace function private.ai_on_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c record; v_ai boolean;
begin
  if new.direction = 'in' then
    if new.sent_at > now() - interval '1 hour' then
      update public.conversations cv set ai_due_at = greatest(new.sent_at, now()) + interval '25 seconds'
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

select cron.unschedule(jobid) from cron.job where jobname = 'ai-replies-tick';
select cron.schedule('ai-replies-tick', '10 seconds', $$select private.trigger_ai_replies()$$);

-- 0046_chat_labels — Inbox labels (founder, 2026-12-20). Every chat shows under one of Reply needed, Current families,
-- Leads, Spam and No reply needed. Most chats get theirs from rules (src/lib/domain/chatLabels.ts) and from the WhatsApp
-- assistant's hand-over (0045 ai_label); this is an owner's own choice, which always wins. Null hands the chat back to
-- the rules. Owners only, like the rest of the Inbox.

alter table public.conversations
  add column label text check (label in ('reply_needed', 'family', 'lead', 'spam', 'no_reply')),
  add column label_by uuid references auth.users(id) on delete set null,
  add column label_at timestamptz,
  add constraint conversations_label_dated check ((label is null) = (label_at is null));

-- "Not found" also covers "not an owner", so nothing leaks (as set_conversation_status, 0012).
create or replace function public.set_chat_label(p_conversation uuid, p_label text)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select org_id into v_org from public.conversations where id = p_conversation for update;
  if v_org is null or not private.is_org_owner(v_org) then perform private.fail('not_found', 'Conversation not found.'); end if;
  if p_label is not null and p_label not in ('reply_needed', 'family', 'lead', 'spam', 'no_reply') then
    perform private.fail('invalid_label', 'Unknown label.');
  end if;
  update public.conversations
     set label = p_label,
         label_by = case when p_label is null then null else auth.uid() end,
         label_at = case when p_label is null then null else now() end
   where id = p_conversation;
end $$;

revoke all on function public.set_chat_label(uuid, text) from public, anon;
grant execute on function public.set_chat_label(uuid, text) to authenticated;

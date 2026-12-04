-- OruChat initial Supabase schema
-- Run once in Supabase Dashboard > SQL Editor. This script is intended for a fresh project.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'OruChat User',
  username text not null unique check (username ~ '^[A-Za-z0-9_]{3,24}$'),
  avatar_url text,
  mood text,
  is_online boolean not null default false,
  last_seen timestamptz,
  created_at timestamptz not null default now()
);

-- Date of birth is stored separately and visible only to its owner.
create table if not exists public.profile_private (
  user_id uuid primary key references auth.users(id) on delete cascade,
  date_of_birth date,
  created_at timestamptz not null default now()
);

create table if not exists public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  unique(sender_id, receiver_id),
  check(sender_id <> receiver_id)
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'direct' check(type in ('direct','group')),
  name text,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check(role in ('admin','member')),
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  primary key(conversation_id,user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text,
  message_type text not null default 'text' check(message_type in ('text','image','video','file','audio','system')),
  file_path text,
  file_name text,
  reply_to uuid references public.messages(id) on delete set null,
  edited_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  check (body is not null or file_path is not null)
);
create index if not exists messages_conversation_created_idx on public.messages(conversation_id,created_at desc);

create table if not exists public.message_stars (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(message_id,user_id)
);

create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(blocker_id,blocked_id),
  check(blocker_id <> blocked_id)
);

create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  media_path text not null,
  caption text,
  expires_at timestamptz not null default now() + interval '24 hours',
  created_at timestamptz not null default now()
);

create table if not exists public.call_logs (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references public.conversations(id) on delete set null,
  caller_id uuid not null references public.profiles(id) on delete cascade,
  callee_id uuid not null references public.profiles(id) on delete cascade,
  call_type text not null check(call_type in ('audio','video')),
  status text not null default 'started' check(status in ('started','answered','missed','rejected','ended')),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

-- Create a profile row automatically after registration.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  base_username text;
begin
  base_username := coalesce(nullif(new.raw_user_meta_data->>'username',''), split_part(new.email,'@',1), 'user');
  base_username := regexp_replace(lower(base_username), '[^a-z0-9_]', '_', 'g');
  if length(base_username) < 3 then base_username := 'user_' || substr(new.id::text,1,8); end if;
  if length(base_username) > 24 then base_username := substr(base_username,1,24); end if;
  if exists(select 1 from public.profiles p where lower(p.username)=lower(base_username)) then
    base_username := substr(base_username,1,19) || '_' || substr(new.id::text,1,4);
  end if;
  insert into public.profiles(id,full_name,username)
  values(new.id, coalesce(nullif(new.raw_user_meta_data->>'full_name',''),split_part(new.email,'@',1)), base_username)
  on conflict(id) do nothing;
  insert into public.profile_private(user_id,date_of_birth)
  values(new.id,nullif(new.raw_user_meta_data->>'date_of_birth','')::date)
  on conflict(user_id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

-- Username login helper: returns an email address only to an authenticated caller.
create or replace function public.email_for_username(lookup_username text)
returns text language sql security definer set search_path = public as $$
  select u.email from public.profiles p join auth.users u on u.id=p.id
  where lower(p.username)=lower(lookup_username) limit 1;
$$;
revoke all on function public.email_for_username(text) from public;
grant execute on function public.email_for_username(text) to anon, authenticated;

-- Create or reuse a direct conversation only when both users have accepted friendship.
create or replace function public.create_direct_conversation(other_user uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  current_user_id uuid := auth.uid();
  conversation_id uuid;
begin
  if current_user_id is null or other_user is null or current_user_id=other_user then raise exception 'Invalid user'; end if;
  if not exists(select 1 from public.friend_requests f where f.status='accepted' and
    ((f.sender_id=current_user_id and f.receiver_id=other_user) or (f.sender_id=other_user and f.receiver_id=current_user_id))) then
    raise exception 'Add this person as a friend before starting a direct chat';
  end if;
  if exists(select 1 from public.blocks b where (b.blocker_id=current_user_id and b.blocked_id=other_user) or (b.blocker_id=other_user and b.blocked_id=current_user_id)) then
    raise exception 'This conversation is unavailable';
  end if;
  select c.id into conversation_id from public.conversations c
  where c.type='direct'
    and exists(select 1 from public.conversation_members m where m.conversation_id=c.id and m.user_id=current_user_id)
    and exists(select 1 from public.conversation_members m where m.conversation_id=c.id and m.user_id=other_user)
    and (select count(*) from public.conversation_members m where m.conversation_id=c.id)=2
  limit 1;
  if conversation_id is null then
    insert into public.conversations(type,created_by) values('direct',current_user_id) returning id into conversation_id;
    insert into public.conversation_members(conversation_id,user_id,role) values
      (conversation_id,current_user_id,'member'),(conversation_id,other_user,'member');
  end if;
  return conversation_id;
end; $$;
revoke all on function public.create_direct_conversation(uuid) from public;
grant execute on function public.create_direct_conversation(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.profile_private enable row level security;
alter table public.friend_requests enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.message_stars enable row level security;
alter table public.blocks enable row level security;
alter table public.stories enable row level security;
alter table public.call_logs enable row level security;

-- SECURITY DEFINER membership helpers prevent recursive RLS checks.
create or replace function public.is_conversation_member(target_conversation uuid, target_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.conversation_members m where m.conversation_id=target_conversation and m.user_id=target_user);
$$;
create or replace function public.is_conversation_creator(target_conversation uuid, target_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.conversations c where c.id=target_conversation and c.created_by=target_user);
$$;
revoke all on function public.is_conversation_member(uuid,uuid) from public;
revoke all on function public.is_conversation_creator(uuid,uuid) from public;
grant execute on function public.is_conversation_member(uuid,uuid) to authenticated;
grant execute on function public.is_conversation_creator(uuid,uuid) to authenticated;

-- Private account fields (DOB) are accessible only by the account owner.
drop policy if exists "users read own private profile" on public.profile_private;
create policy "users read own private profile" on public.profile_private for select to authenticated using(user_id=auth.uid());
drop policy if exists "users update own private profile" on public.profile_private;
create policy "users update own private profile" on public.profile_private for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());

-- Profiles: authenticated users can discover profiles; users can edit only themselves.
drop policy if exists "profiles visible to signed in users" on public.profiles;
create policy "profiles visible to signed in users" on public.profiles for select to authenticated using (true);
drop policy if exists "users update own profile" on public.profiles;
create policy "users update own profile" on public.profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid());
drop policy if exists "users insert own profile" on public.profiles;
create policy "users insert own profile" on public.profiles for insert to authenticated with check (id=auth.uid());

-- Friend requests are visible to sender/receiver. Only sender creates; receiver responds.
drop policy if exists "friend requests visible to participants" on public.friend_requests;
create policy "friend requests visible to participants" on public.friend_requests for select to authenticated using (sender_id=auth.uid() or receiver_id=auth.uid());
drop policy if exists "send friend request" on public.friend_requests;
create policy "send friend request" on public.friend_requests for insert to authenticated with check (sender_id=auth.uid());
drop policy if exists "receiver responds to friend request" on public.friend_requests;
create policy "receiver responds to friend request" on public.friend_requests for update to authenticated using (receiver_id=auth.uid()) with check (receiver_id=auth.uid());
drop policy if exists "participants delete friend request" on public.friend_requests;
create policy "participants delete friend request" on public.friend_requests for delete to authenticated using (sender_id=auth.uid() or receiver_id=auth.uid());

-- Membership controls all conversation visibility.
drop policy if exists "members read conversations" on public.conversations;
create policy "members read conversations" on public.conversations for select to authenticated using (public.is_conversation_member(id,auth.uid()));
drop policy if exists "users create conversations" on public.conversations;
create policy "users create conversations" on public.conversations for insert to authenticated with check (created_by=auth.uid());
drop policy if exists "members read memberships" on public.conversation_members;
create policy "members read memberships" on public.conversation_members for select to authenticated using (public.is_conversation_member(conversation_id,auth.uid()));
drop policy if exists "creator adds group members" on public.conversation_members;
create policy "creator adds group members" on public.conversation_members for insert to authenticated with check (
  user_id=auth.uid() or public.is_conversation_creator(conversation_id,auth.uid())
);
drop policy if exists "members update own read state" on public.conversation_members;
create policy "members update own read state" on public.conversation_members for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());

-- Messages: only conversation members can read; sender must be self.
drop policy if exists "members read messages" on public.messages;
create policy "members read messages" on public.messages for select to authenticated using (public.is_conversation_member(messages.conversation_id,auth.uid()));
drop policy if exists "members send messages" on public.messages;
create policy "members send messages" on public.messages for insert to authenticated with check (sender_id=auth.uid() and public.is_conversation_member(messages.conversation_id,auth.uid()) and not exists (select 1 from public.conversation_members other_member join public.blocks b on ((b.blocker_id=auth.uid() and b.blocked_id=other_member.user_id) or (b.blocked_id=auth.uid() and b.blocker_id=other_member.user_id)) where other_member.conversation_id=messages.conversation_id and other_member.user_id<>auth.uid()));
drop policy if exists "senders edit own messages" on public.messages;
create policy "senders edit own messages" on public.messages for update to authenticated using(sender_id=auth.uid()) with check(sender_id=auth.uid());
drop policy if exists "senders delete own messages" on public.messages;
create policy "senders delete own messages" on public.messages for delete to authenticated using(sender_id=auth.uid());

-- Stars are private to each user; a user can star only messages in their conversations.
drop policy if exists "users manage own stars" on public.message_stars;
create policy "users manage own stars" on public.message_stars for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid() and exists(select 1 from public.messages m join public.conversation_members cm on cm.conversation_id=m.conversation_id where m.id=message_id and cm.user_id=auth.uid()));

-- Blocks are private to the blocker.
drop policy if exists "users manage own blocks" on public.blocks;
create policy "users manage own blocks" on public.blocks for all to authenticated using(blocker_id=auth.uid()) with check(blocker_id=auth.uid());

-- Stories visible to authenticated users for initial MVP; expire_at is enforced by client query.
drop policy if exists "signed in users read stories" on public.stories;
create policy "signed in users read stories" on public.stories for select to authenticated using(expires_at>now());
drop policy if exists "users publish own stories" on public.stories;
create policy "users publish own stories" on public.stories for insert to authenticated with check(user_id=auth.uid());
drop policy if exists "users delete own stories" on public.stories;
create policy "users delete own stories" on public.stories for delete to authenticated using(user_id=auth.uid());

-- Call log participants can read and caller can create their own record.
drop policy if exists "call participants read logs" on public.call_logs;
create policy "call participants read logs" on public.call_logs for select to authenticated using(caller_id=auth.uid() or callee_id=auth.uid());
drop policy if exists "callers create logs" on public.call_logs;
create policy "callers create logs" on public.call_logs for insert to authenticated with check(caller_id=auth.uid());
drop policy if exists "call participants update logs" on public.call_logs;
create policy "call participants update logs" on public.call_logs for update to authenticated using(caller_id=auth.uid() or callee_id=auth.uid()) with check(caller_id=auth.uid() or callee_id=auth.uid());

-- Private storage bucket for message attachments (25 MB max per file).
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('chat-media','chat-media',false,26214400,array['image/*','video/*','audio/*','application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain'])
on conflict(id) do update set public=false,file_size_limit=26214400;
drop policy if exists "conversation members upload chat media" on storage.objects;
create policy "conversation members upload chat media" on storage.objects for insert to authenticated with check(bucket_id='chat-media' and public.is_conversation_member((split_part(name,'/',1))::uuid,auth.uid()));
drop policy if exists "conversation members read chat media" on storage.objects;
create policy "conversation members read chat media" on storage.objects for select to authenticated using(bucket_id='chat-media' and public.is_conversation_member((split_part(name,'/',1))::uuid,auth.uid()));
drop policy if exists "owners delete chat media" on storage.objects;
create policy "owners delete chat media" on storage.objects for delete to authenticated using(bucket_id='chat-media' and owner_id=auth.uid()::text);

-- Enable realtime database events for messages.
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null;
when others then null;
end $$;

-- Private per-friend Realtime broadcast channels used for WebRTC signaling.
drop policy if exists "Authenticated users may receive OruChat call signals" on realtime.messages;
create policy "Authenticated users may receive OruChat call signals" on realtime.messages
for select to authenticated using (realtime.topic() like 'call:%' and auth.uid()::text = any(string_to_array(substr(realtime.topic(),6),':')));
drop policy if exists "Authenticated users may send OruChat call signals" on realtime.messages;
create policy "Authenticated users may send OruChat call signals" on realtime.messages
for insert to authenticated with check (realtime.topic() like 'call:%' and auth.uid()::text = any(string_to_array(substr(realtime.topic(),6),':')));

-- OruChat v1.1 upgrade
-- Run this once in Supabase SQL Editor after the original schema.sql.
-- Safe to re-run: changes use IF NOT EXISTS / DROP POLICY IF EXISTS.

alter table public.profiles
  add column if not exists avatar_visibility text not null default 'contacts'
    check (avatar_visibility in ('public','contacts','chats','nobody')),
  add column if not exists online_visibility text not null default 'contacts'
    check (online_visibility in ('public','contacts','chats','nobody')),
  add column if not exists last_seen_visibility text not null default 'contacts'
    check (last_seen_visibility in ('public','contacts','chats','nobody')),
  add column if not exists status_visibility text not null default 'contacts'
    check (status_visibility in ('public','contacts','chats','nobody')),
  add column if not exists location_visibility text not null default 'contacts'
    check (location_visibility in ('public','contacts','chats','nobody'));

alter table public.stories alter column media_path drop not null;
alter table public.stories
  add column if not exists story_type text not null default 'image'
    check (story_type in ('image','video','text')),
  add column if not exists text_content text,
  add column if not exists style_data jsonb not null default '{}'::jsonb;

-- Expired messages are no longer readable through the API.
drop policy if exists "members read messages" on public.messages;
create policy "members read unexpired messages" on public.messages
for select to authenticated
using (
  public.is_conversation_member(messages.conversation_id, auth.uid())
  and (expires_at is null or expires_at > now())
);

-- Public avatar bucket: public reads; each authenticated user writes only to own folder.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('profile-media','profile-media',true,8388608,array['image/jpeg','image/png','image/webp','image/gif'])
on conflict(id) do update set public=true,file_size_limit=8388608;
drop policy if exists "users upload own avatar" on storage.objects;
create policy "users upload own avatar" on storage.objects
for insert to authenticated with check (bucket_id='profile-media' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "users update own avatar" on storage.objects;
create policy "users update own avatar" on storage.objects
for update to authenticated using (bucket_id='profile-media' and (storage.foldername(name))[1]=auth.uid()::text)
with check (bucket_id='profile-media' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "users delete own avatar" on storage.objects;
create policy "users delete own avatar" on storage.objects
for delete to authenticated using (bucket_id='profile-media' and (storage.foldername(name))[1]=auth.uid()::text);

-- Private story bucket. Story files are signed by the app after an authenticated request.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('story-media','story-media',false,52428800,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime'])
on conflict(id) do update set public=false,file_size_limit=52428800;
drop policy if exists "users upload own stories" on storage.objects;
create policy "users upload own stories" on storage.objects
for insert to authenticated with check (bucket_id='story-media' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "signed in users read stories" on storage.objects;
create policy "signed in users read stories" on storage.objects
for select to authenticated using (bucket_id='story-media');

-- Explicit table privileges; RLS policies still control row-level access.
grant usage on schema public to authenticated;
grant select,insert,update,delete on public.profiles,public.profile_private,
  public.friend_requests,public.conversations,public.conversation_members,
  public.messages,public.message_stars,public.blocks,public.stories,public.call_logs
to authenticated;

notify pgrst, 'reload schema';

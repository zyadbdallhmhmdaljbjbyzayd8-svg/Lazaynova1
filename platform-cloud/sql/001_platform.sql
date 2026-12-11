-- Run this entire file in Supabase SQL Editor.
-- All user-owned records are protected by Row Level Security.

create extension if not exists pgcrypto;

create table if not exists public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'محادثة جديدة',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  created_at timestamptz not null default now(),
  constraint chat_messages_owner_fk
    foreign key (session_id, user_id)
    references public.chat_sessions(id, user_id)
    on delete cascade
);

create table if not exists public.file_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null unique,
  filename text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  created_at timestamptz not null default now()
);

create index if not exists chat_sessions_user_updated_idx
  on public.chat_sessions(user_id, updated_at desc);

create index if not exists chat_messages_session_created_idx
  on public.chat_messages(session_id, created_at);

create index if not exists file_assets_user_created_idx
  on public.file_assets(user_id, created_at desc);

alter table public.chat_sessions enable row level security;
alter table public.chat_messages enable row level security;
alter table public.file_assets enable row level security;

drop policy if exists "session owner select" on public.chat_sessions;
create policy "session owner select" on public.chat_sessions
for select to authenticated using (auth.uid() = user_id);

drop policy if exists "session owner insert" on public.chat_sessions;
create policy "session owner insert" on public.chat_sessions
for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "session owner update" on public.chat_sessions;
create policy "session owner update" on public.chat_sessions
for update to authenticated using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "session owner delete" on public.chat_sessions;
create policy "session owner delete" on public.chat_sessions
for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "message owner select" on public.chat_messages;
create policy "message owner select" on public.chat_messages
for select to authenticated using (auth.uid() = user_id);

drop policy if exists "message owner insert" on public.chat_messages;
create policy "message owner insert" on public.chat_messages
for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "message owner delete" on public.chat_messages;
create policy "message owner delete" on public.chat_messages
for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "file owner select" on public.file_assets;
create policy "file owner select" on public.file_assets
for select to authenticated using (auth.uid() = user_id);

drop policy if exists "file owner insert" on public.file_assets;
create policy "file owner insert" on public.file_assets
for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "file owner delete" on public.file_assets;
create policy "file owner delete" on public.file_assets
for delete to authenticated using (auth.uid() = user_id);

-- Private object storage. Each object's first folder must equal the owner UUID.
insert into storage.buckets (id, name, public, file_size_limit)
values ('user-files', 'user-files', false, 20971520)
on conflict (id) do update
set public = false, file_size_limit = 20971520;

drop policy if exists "private files select own" on storage.objects;
create policy "private files select own" on storage.objects
for select to authenticated
using (
  bucket_id = 'user-files'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "private files insert own" on storage.objects;
create policy "private files insert own" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'user-files'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "private files delete own" on storage.objects;
create policy "private files delete own" on storage.objects
for delete to authenticated
using (
  bucket_id = 'user-files'
  and (storage.foldername(name))[1] = auth.uid()::text
);

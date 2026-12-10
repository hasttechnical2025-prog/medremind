-- Web Push channel + per-profile channel preferences. Idempotent.
alter table mr_profiles add column if not exists notify_push boolean not null default true;
alter table mr_profiles add column if not exists notify_telegram boolean not null default true;

create table if not exists mr_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references mr_profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  last_ok_at timestamptz
);
create index if not exists mr_push_subs_profile_idx on mr_push_subscriptions (profile_id) where active;

alter table mr_push_subscriptions enable row level security;

-- Each person manages only their own devices. The server (service role) reads all when sending.
drop policy if exists mr_push_own on mr_push_subscriptions;
create policy mr_push_own on mr_push_subscriptions for all to authenticated
  using (profile_id = auth.uid() and mr_current_role() is not null)
  with check (profile_id = auth.uid() and mr_current_role() is not null);

revoke all on mr_push_subscriptions from anon;

insert into mr_schema_log (version, note) values ('20261210000001', 'web push + channel prefs') on conflict do nothing;

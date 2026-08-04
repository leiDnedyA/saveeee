-- Saveeee schema. Run this in the Supabase SQL editor.
--
-- Auth is rolled by hand (see src/lib/auth.ts), so there is no dependency on
-- auth.users. The app connects with the service-role key from the server only;
-- RLS is enabled with no policies so that the anon key can never read anything.

create extension if not exists "pgcrypto";

-- Users ---------------------------------------------------------------------

create table if not exists public.users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null,
  password_hash text not null,
  created_at    timestamptz not null default now()
);

-- Emails are compared case-insensitively; store them lowercased and enforce it.
create unique index if not exists users_email_key on public.users (lower(email));

-- Funds ---------------------------------------------------------------------

create table if not exists public.funds (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users (id) on delete cascade,
  label      text not null,
  amount     numeric(14, 2) not null default 0 check (amount >= 0),
  created_at timestamptz not null default now()
);

create index if not exists funds_user_id_idx on public.funds (user_id);

-- Friendships ---------------------------------------------------------------
-- One row per pair. requester_id sends, addressee_id accepts.

create table if not exists public.friendships (
  id           uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.users (id) on delete cascade,
  addressee_id uuid not null references public.users (id) on delete cascade,
  status       text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at   timestamptz not null default now(),
  constraint friendships_no_self check (requester_id <> addressee_id),
  constraint friendships_unique_pair unique (requester_id, addressee_id)
);

create index if not exists friendships_requester_idx on public.friendships (requester_id);
create index if not exists friendships_addressee_idx on public.friendships (addressee_id);

-- Block the mirror-image duplicate (A->B and B->A both pending).
create unique index if not exists friendships_unique_unordered_pair
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

-- Milestones ----------------------------------------------------------------
-- proposer offers `reward` if recipient's funds total reaches `target_amount`.
-- Immutable once created: the app never updates or deletes these.

create table if not exists public.milestones (
  id            uuid primary key default gen_random_uuid(),
  proposer_id   uuid not null references public.users (id) on delete cascade,
  recipient_id  uuid not null references public.users (id) on delete cascade,
  target_amount numeric(14, 2) not null check (target_amount > 0),
  reward        text not null,
  created_at    timestamptz not null default now(),
  constraint milestones_no_self check (proposer_id <> recipient_id)
);

create index if not exists milestones_proposer_idx on public.milestones (proposer_id);
create index if not exists milestones_recipient_idx on public.milestones (recipient_id);

-- Lock out the anon/authenticated Supabase roles entirely. -------------------

alter table public.users       enable row level security;
alter table public.funds       enable row level security;
alter table public.friendships enable row level security;
alter table public.milestones  enable row level security;

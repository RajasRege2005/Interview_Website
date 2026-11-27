-- =========================================================================
-- Supabase Migration: user_coding_progress
-- Tracks user-specific solved coding challenges referencing coding_questions(id)
-- =========================================================================

create table if not exists public.user_coding_progress (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  question_id bigint references public.coding_questions(id) on delete cascade not null,
  title_slug text not null,
  done boolean default true not null,
  code text,
  language text default 'javascript',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(user_id, question_id)
);

-- Enable Row Level Security (RLS)
alter table public.user_coding_progress enable row level security;

-- Policies: users can only manage their own coding progress
drop policy if exists "Users can view own progress" on public.user_coding_progress;
create policy "Users can view own progress"
  on public.user_coding_progress
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own progress" on public.user_coding_progress;
create policy "Users can insert own progress"
  on public.user_coding_progress
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own progress" on public.user_coding_progress;
create policy "Users can update own progress"
  on public.user_coding_progress
  for update
  using (auth.uid() = user_id);

drop policy if exists "Users can delete own progress" on public.user_coding_progress;
create policy "Users can delete own progress"
  on public.user_coding_progress
  for delete
  using (auth.uid() = user_id);

-- Indexes for performance
create index if not exists idx_user_coding_progress_user
  on public.user_coding_progress(user_id);

create index if not exists idx_user_coding_progress_question
  on public.user_coding_progress(question_id);

create index if not exists idx_user_coding_progress_slug
  on public.user_coding_progress(title_slug);

-- =========================================================================
-- Supabase Schema: coding_questions & user_coding_progress
-- =========================================================================

-- 1. Master Coding Questions Table (Matches your exact schema)
create table if not exists public.coding_questions (
  id bigint primary key,           -- Maps to "id" or "questionId"
  frontend_id text,                -- LeetCode's display ID
  title text not null,
  title_slug text unique not null, 
  difficulty text,
  content text,                    -- The HTML description
  hints jsonb,                     -- Array of hints
  topic_tags jsonb,                -- Array of tag objects
  solution jsonb,                  -- The solution object
  stats jsonb,                     -- Stats string/object
  likes integer default 0,
  dislikes integer default 0,
  url text
);

-- Enable public read access on master questions
alter table public.coding_questions enable row level security;

drop policy if exists "Allow public read on coding_questions" on public.coding_questions;
create policy "Allow public read on coding_questions"
  on public.coding_questions
  for select
  using (true);

-- 2. User Specific Coding Progress & Solved Challenges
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

-- Enable Row Level Security (RLS) for user progress
alter table public.user_coding_progress enable row level security;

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

-- Indexes for lightning fast lookups
create index if not exists idx_user_coding_progress_user
  on public.user_coding_progress(user_id);

create index if not exists idx_user_coding_progress_question
  on public.user_coding_progress(question_id);

create index if not exists idx_user_coding_progress_slug
  on public.user_coding_progress(title_slug);

-- Helpful View to query solved questions with question metadata
create or replace view public.user_solved_questions as
select 
  p.user_id,
  p.done,
  p.code,
  p.language,
  p.updated_at as solved_at,
  q.id as question_id,
  q.frontend_id,
  q.title,
  q.title_slug,
  q.difficulty,
  q.topic_tags,
  q.url
from public.user_coding_progress p
join public.coding_questions q on q.id = p.question_id;

create table if not exists tone_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  name text not null,
  description text,
  intensity int default 3,
  directness text default 'Direct',
  profanity text default 'None',
  humour text default 'Dry',
  formality text default 'Conversational',
  reading_level text default 'Standard',
  pov text default 'Second',
  banned_phrases text[] default '{}',
  must_use_phrases text[] default '{}',
  custom_instructions text,
  is_default boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
alter table tone_profiles enable row level security;
create policy "Users own their tone profiles" on tone_profiles for all using (auth.uid() = user_id);

create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  title text not null,
  content_type text not null,
  status text default 'draft',
  pipeline_stage text default 'parse',
  original_content text,
  rewritten_content text,
  source_url text,
  word_count int,
  chapter_count int,
  tone_profile_id uuid references tone_profiles(id),
  analysis_json jsonb,
  confidence_score int,
  score_breakdown jsonb,
  locked boolean default false,
  cover_image_url text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
alter table projects enable row level security;
create policy "Users own their projects" on projects for all using (auth.uid() = user_id);

create table if not exists chapters (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references projects(id) on delete cascade not null,
  chapter_number int not null,
  title text not null,
  original_content text default '',
  rewritten_content text,
  confidence_score int,
  status text default 'pending',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
alter table chapters enable row level security;
create policy "Users own their chapters" on chapters for all using (
  exists (select 1 from projects where projects.id = chapters.project_id and projects.user_id = auth.uid())
);

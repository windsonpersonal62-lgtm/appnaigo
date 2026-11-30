-- Plano alimentar real (substitui o mock). Prescrição nutricional é ato do nutricionista (CFN):
-- o personal REPASSA o plano de um profissional, por isso `source_name` (quem elaborou) existe.
create table public.nutrition_plans (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null unique references public.students (id) on delete cascade,
  trainer_id uuid not null default auth.uid() references public.profiles (id),
  source_name text not null default '' check (char_length(source_name) <= 120),
  calories integer check (calories between 0 and 10000),
  protein_g integer check (protein_g between 0 and 1000),
  carbs_g integer check (carbs_g between 0 and 2000),
  fat_g integer check (fat_g between 0 and 1000),
  water_ml integer check (water_ml between 0 and 10000),
  -- [{ "id": "...", "name": "Café da manhã", "time": "07:30", "items": ["Ovos mexidos — 3 un"], "notes": "" }]
  meals jsonb not null default '[]'::jsonb check (jsonb_typeof(meals) = 'array'),
  general_notes text not null default '',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.nutrition_plans enable row level security;
create policy "nutrition_plans_trainer_all" on public.nutrition_plans
  for all
  using (public.is_my_student(student_id))
  with check (public.is_my_student(student_id) and trainer_id = auth.uid());
create policy "nutrition_plans_student_read" on public.nutrition_plans
  for select using (student_id = auth.uid());

-- Refeição marcada como feita pelo aluno, por dia (aderência à alimentação).
create table public.meal_checks (
  student_id uuid not null default auth.uid() references public.students (id) on delete cascade,
  meal_id text not null,
  day date not null,
  created_at timestamptz not null default now(),
  primary key (student_id, meal_id, day)
);
alter table public.meal_checks enable row level security;
create policy "meal_checks_student_own" on public.meal_checks
  for all using (student_id = auth.uid()) with check (student_id = auth.uid());
create policy "meal_checks_trainer_read" on public.meal_checks
  for select using (public.is_my_student(student_id));

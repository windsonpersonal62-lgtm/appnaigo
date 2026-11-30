-- Modelos de ficha do personal ("Hipertrofia ABC iniciante") para aplicar em vários alunos.
-- Só o dono vê e edita. Aplicar num aluno copia as divisões para o rascunho da ficha dele.
create table public.workout_templates (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  objective text not null default '',
  weekly_frequency smallint check (weekly_frequency between 1 and 7),
  notes text not null default '',
  divisions jsonb not null check (jsonb_typeof(divisions) = 'array'),
  periodization jsonb check (periodization is null or jsonb_typeof(periodization) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index workout_templates_trainer_idx on public.workout_templates (trainer_id, updated_at desc);
alter table public.workout_templates enable row level security;
create policy "workout_templates_own" on public.workout_templates
  for all
  using (trainer_id = auth.uid() and public.current_role() = 'trainer')
  with check (trainer_id = auth.uid() and public.current_role() = 'trainer');

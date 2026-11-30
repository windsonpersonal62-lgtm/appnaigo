-- Ajustes do aluno durante a execução: pular um exercício ou trocar por outro (aparelho ocupado,
-- dor). Fica na SESSÃO (workout_logs), não na ficha: a prescrição do personal não muda, e ele vê o
-- que foi trocado/pulado ao conferir a aderência.
--   { "skipped": ["0025"], "substitutions": { "0025": "0047" } }
-- RLS existente já cobre: o aluno escreve só o próprio log; o personal só lê.
alter table public.workout_logs
  add column adjustments jsonb not null default '{}'::jsonb
  check (jsonb_typeof(adjustments) = 'object');

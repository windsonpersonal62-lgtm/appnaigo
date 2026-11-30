-- Periodização da ficha (mesociclo): data de início + semanas com fase, faixa de repetições e
-- intensidade relativa. Nulo = ficha sem periodização (comportamento antigo).
--   { "startDate": "2026-11-30", "template": "linear4",
--     "weeks": [ { "label": "Adaptação", "reps": "12-15", "intensity": 0.9 }, ... ] }
alter table public.workout_plans
  add column periodization jsonb
  check (periodization is null or jsonb_typeof(periodization) = 'object');

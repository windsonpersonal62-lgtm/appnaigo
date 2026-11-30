#!/usr/bin/env node
/**
 * Prova de isolamento (RLS) entre alunos e entre personais, contra o Supabase de verdade.
 *
 * Loga como dois alunos de personais DIFERENTES e confere, tabela por tabela, que cada um só lê o
 * que é seu — e que um personal não lê aluno de outro personal. Só leitura; não grava nada.
 *
 *   SUPABASE_URL=… SUPABASE_PUBLISHABLE_KEY=… \
 *   A_EMAIL=… A_PASS=… B_EMAIL=… B_PASS=… T_EMAIL=… T_PASS=… \
 *   node scripts/rls-isolation-check.mjs
 *
 * A e B: alunos de personais diferentes. T: personal do aluno A (não do B).
 */
const { SUPABASE_URL: U, SUPABASE_PUBLISHABLE_KEY: K } = process.env
const need = (n) => process.env[n] ?? (console.error(`falta ${n}`), process.exit(2))

async function login(email, password) {
  const r = await fetch(`${U}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: K, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const d = await r.json()
  if (!d.access_token) throw new Error(`login falhou para ${email}: ${JSON.stringify(d).slice(0, 120)}`)
  return { token: d.access_token, id: d.user.id }
}
const get = async (who, path) => {
  const r = await fetch(`${U}/rest/v1/${path}`, { headers: { apikey: K, Authorization: `Bearer ${who.token}` } })
  // Erro de consulta NÃO pode passar como "não leu nada" — senão um nome de tabela errado dá falso OK.
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status} ${(await r.text()).slice(0, 120)}`)
  return r.json()
}

const A = await login(need('A_EMAIL'), need('A_PASS'))
const B = await login(need('B_EMAIL'), need('B_PASS'))
const T = await login(need('T_EMAIL'), need('T_PASS'))

// [tabela, coluna que aponta para o aluno]
const TABLES = [
  ['profiles', 'id'],
  ['students', 'id'],
  ['workout_plans', 'student_id'],
  ['workout_logs', 'student_id'],
  ['physical_assessments', 'student_id'],
  ['anamneses', 'student_id'],
  ['conversations', 'student_id'],
]
let falhas = 0
const check = (ok, msg) => {
  console.log(`${ok ? '✓' : '✗'} ${msg}`)
  if (!ok) falhas++
}

// Controle positivo: o dono enxerga o próprio dado (prova que a consulta funciona).
for (const [table, col] of [['profiles', 'id'], ['students', 'id'], ['workout_plans', 'student_id']]) {
  const own = await get(B, `${table}?select=${col}&${col}=eq.${B.id}`)
  check(own.length > 0, `aluno B lê o próprio ${table} (controle)`)
}

for (const [table, col] of TABLES) {
  for (const [me, other, a, b] of [[A, B, 'A', 'B'], [B, A, 'B', 'A']]) {
    const rows = await get(me, `${table}?select=${col}&${col}=eq.${other.id}`)
    check(rows.length === 0, `aluno ${a} não lê ${table} do aluno ${b}`)
  }
  const rowsT = await get(T, `${table}?select=${col}&${col}=eq.${B.id}`)
  check(rowsT.length === 0, `personal de A não lê ${table} do aluno B (outro personal)`)
}
const msgs = await get(A, `messages?select=id,conversation_id`)
const convsA = new Set((await get(A, 'conversations?select=id')).map((c) => c.id))
check(msgs.every((m) => convsA.has(m.conversation_id)), 'aluno A só lê mensagens das próprias conversas')
const sched = await get(A, 'trainer_schedule?select=id')
check(sched.length === 0, 'aluno não lê a agenda do personal')

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nIsolamento OK')
process.exit(falhas ? 1 : 0)

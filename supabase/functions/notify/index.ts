// Envia notificações Web Push. Quem chama é o próprio app, logo depois de uma ação (mandar
// mensagem, publicar ficha). A função confere, com o cliente DE QUEM CHAMOU (RLS), que ele tem
// direito sobre o objeto, e só então usa service_role para ler as assinaturas do destinatário.
//
//   { type: 'test' }                              → aparelhos do próprio usuário
//   { type: 'message', message_id }              → o outro lado da conversa (remetente = quem chama)
//   { type: 'plan_published', student_id }       → o aluno (quem chama = personal dele)
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

interface Push {
  title: string
  body: string
  url: string
  tag: string
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405)

  const url = Deno.env.get('SUPABASE_URL')!
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const pub = Deno.env.get('VAPID_PUBLIC_KEY')
  const priv = Deno.env.get('VAPID_PRIVATE_KEY')
  if (!pub || !priv) return json({ error: 'Notificações não configuradas.' }, 500)
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') ?? 'mailto:contato@windsonwoodpersonal.com.br', pub, priv)

  const authHeader = req.headers.get('Authorization') ?? ''
  const caller = createClient(url, anon, { global: { headers: { Authorization: authHeader } } })
  const { data: me } = await caller.auth.getUser()
  if (!me.user) return json({ error: 'Não autenticado.' }, 401)
  const admin = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } })

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
  let recipient: string
  let push: Push

  if (body.type === 'test') {
    recipient = me.user.id
    push = { title: 'Notificações ativadas', body: 'Você vai ser avisado de mensagens e treinos novos.', url: '/', tag: 'test' }
  } else if (body.type === 'message' && typeof body.message_id === 'string') {
    // Leitura pelo cliente de quem chamou: se a RLS não deixa ver, não notifica.
    const { data: msg } = await caller
      .from('messages')
      .select('id, body, sender_id, conversation_id, conversations(trainer_id, student_id)')
      .eq('id', body.message_id)
      .maybeSingle()
    const conv = msg?.conversations as unknown as { trainer_id: string; student_id: string } | null
    if (!msg || !conv || msg.sender_id !== me.user.id) return json({ error: 'Mensagem não encontrada.' }, 404)
    const senderIsTrainer = me.user.id === conv.trainer_id
    recipient = senderIsTrainer ? conv.student_id : conv.trainer_id
    const { data: sender } = await admin.from('profiles').select('full_name').eq('id', me.user.id).maybeSingle()
    const text = String(msg.body ?? '').trim()
    push = {
      title: sender?.full_name ?? 'Nova mensagem',
      body: text.length > 120 ? `${text.slice(0, 117)}…` : text || 'Nova mensagem',
      url: senderIsTrainer ? '/aluno/chat' : `/personal/chat?aluno=${conv.student_id}`,
      tag: `chat-${conv.student_id}`,
    }
  } else if ((body.type === 'plan_published' || body.type === 'nutrition_updated') && typeof body.student_id === 'string') {
    const { data: link } = await caller.from('students').select('id, trainer_id').eq('id', body.student_id).maybeSingle()
    if (!link || link.trainer_id !== me.user.id) return json({ error: 'Aluno não encontrado.' }, 404)
    recipient = link.id
    push =
      body.type === 'plan_published'
        ? { title: 'Treino atualizado 💪', body: 'Seu personal publicou uma ficha nova. Toque para ver.', url: '/aluno/treinos', tag: 'plan' }
        : { title: 'Plano alimentar atualizado 🥗', body: 'Seu plano alimentar foi atualizado. Toque para ver.', url: '/aluno/plano-alimentar', tag: 'nutrition' }
  } else {
    return json({ error: 'Evento desconhecido.' }, 400)
  }

  const { data: subs } = await admin.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', recipient)
  let sent = 0
  const gone: string[] = []
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(push), {
          TTL: 60 * 60 * 24,
        })
        sent++
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode
        // 404/410 = aparelho desinstalou ou revogou: a assinatura morreu, apaga.
        if (status === 404 || status === 410) gone.push(s.id)
        else console.error('push falhou', status, (error as Error).message)
      }
    }),
  )
  if (gone.length) await admin.from('push_subscriptions').delete().in('id', gone)
  return json({ sent, devices: subs?.length ?? 0, removed: gone.length })
})

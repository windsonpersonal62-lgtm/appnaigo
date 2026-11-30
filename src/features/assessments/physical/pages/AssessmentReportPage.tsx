import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { LoadingState } from '@/components/feedback/LoadingState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { useAsyncData } from '@/hooks/useAsyncData'
import { studentRepository } from '@/features/students/repositories/studentRepository'
import type { PhysicalAssessment } from '@/types/domain'
import { physicalAssessmentRepository } from '../repositories/physicalAssessmentRepository'
import { POSTURAL_VIEW_DEFINITIONS } from '@/features/assessments/postural/domain/posturalViews'
import { formatMetricValue } from '@/features/assessments/postural/domain/measurementFormat'
import { signedPosturalPhotoUrl } from '@/features/assessments/postural/services/posturalPhotoCloud'

const BIO: [keyof PhysicalAssessment['biometrics'], string, string][] = [
  ['weightKg', 'Peso', 'kg'], ['heightCm', 'Altura', 'cm'], ['bodyFatPercent', 'Gordura corporal', '%'], ['muscleMassKg', 'Massa muscular', 'kg'],
]
const ANTHRO: [keyof PhysicalAssessment['anthropometry'], string][] = [
  ['chestCm', 'Peitoral'], ['waistCm', 'Cintura'], ['hipCm', 'Quadril'], ['rightArmCm', 'Braço direito'], ['leftArmCm', 'Braço esquerdo'],
  ['rightThighCm', 'Coxa direita'], ['leftThighCm', 'Coxa esquerda'], ['calvesCm', 'Panturrilha'],
]
const STATUS: Record<string, string> = {
  within_expected_range: 'Dentro do esperado', attention: 'Ponto de atenção', low_confidence: 'Baixa confiança', not_available: 'Não avaliado',
}
const num = (v: number | null | undefined) => (v === null || v === undefined ? '—' : v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }))
function delta(cur: number | null | undefined, prev: number | null | undefined): string {
  if (cur == null || prev == null) return ''
  const d = cur - prev
  if (Math.abs(d) < 0.05) return '='
  return `${d > 0 ? '+' : ''}${d.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}`
}

function PosturalPhoto({ path, label }: { path?: string; label: string }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (path) void signedPosturalPhotoUrl(path).then(setUrl)
  }, [path])
  if (!url) return null
  return (
    <figure className="m-0 break-inside-avoid">
      <img src={url} alt={label} className="h-56 w-full rounded-lg object-cover" />
      <figcaption className="mt-1 text-center text-xs text-neutral-500">{label}</figcaption>
    </figure>
  )
}

/**
 * Relatório da avaliação para imprimir / salvar em PDF (no iPhone: Compartilhar → Imprimir →
 * abrir com dois dedos → salvar PDF). Página clara, sem a navegação do app; a RLS decide quem lê.
 */
export function AssessmentReportPage() {
  const { assessmentId } = useParams<{ assessmentId: string }>()
  const { status, data, errorMessage } = useAsyncData(async () => {
    const assessment = assessmentId ? await physicalAssessmentRepository.findById(assessmentId) : null
    if (!assessment) throw new Error('Avaliação não encontrada.')
    const [student, all] = await Promise.all([
      studentRepository.findById(assessment.studentId),
      physicalAssessmentRepository.findByStudentId(assessment.studentId),
    ])
    const previous = all
      .filter((a) => a.status === 'completed' && a.id !== assessment.id && a.updatedAt < assessment.updatedAt)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
    return { assessment, student, previous }
  }, [assessmentId])

  useEffect(() => {
    document.documentElement.classList.add('print-light')
    return () => document.documentElement.classList.remove('print-light')
  }, [])

  if (status === 'loading') return <LoadingState label="Montando o relatório…" />
  if (status === 'error' || !data) return <ErrorState title="Não foi possível abrir o relatório" description={errorMessage} />
  const { assessment: a, student, previous: p } = data
  const date = new Date(a.updatedAt).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
  const postural = a.posturalAssessment
  const findings = postural?.metrics.filter((m) => m.trainerValidation !== 'rejected') ?? []

  return (
    <div className="min-h-dvh w-full bg-white">
    <div className="report mx-auto w-full max-w-[210mm] bg-white px-8 py-10 text-neutral-900">
      <div className="no-print mb-6 flex justify-end gap-2">
        <button type="button" onClick={() => window.history.back()} className="rounded-full border border-neutral-300 px-4 py-2 text-sm font-semibold">Voltar</button>
        <button type="button" onClick={() => window.print()} className="rounded-full bg-neutral-900 px-5 py-2 text-sm font-semibold text-white">Baixar PDF</button>
      </div>

      <header className="mb-8 flex items-end justify-between border-b-2 border-neutral-900 pb-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.3em] text-neutral-500">WINDSON WOOD PERSONAL</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Relatório de avaliação</h1>
        </div>
        <div className="text-right text-sm">
          <p className="font-semibold">{student?.name ?? 'Aluno'}</p>
          <p className="text-neutral-500">{date}</p>
        </div>
      </header>

      <section className="mb-8 break-inside-avoid">
        <h2 className="mb-3 text-lg font-bold">Composição corporal</h2>
        <div className="grid grid-cols-4 gap-3">
          {BIO.map(([k, label, unit]) => (
            <div key={k} className="rounded-xl bg-neutral-100 p-3">
              <p className="text-xs text-neutral-500">{label}</p>
              <p className="text-2xl font-bold">{num(a.biometrics[k])}<span className="text-sm font-medium text-neutral-500"> {unit}</span></p>
              {p && (
                <p className="text-xs text-neutral-500">
                  {(() => {
                    const d = delta(a.biometrics[k], p.biometrics[k])
                    return d === '' ? '\u00a0' : d === '=' ? 'igual à anterior' : `${d} vs. anterior`
                  })()}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="mb-8 break-inside-avoid">
        <h2 className="mb-3 text-lg font-bold">Circunferências (cm)</h2>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-neutral-900 text-left text-xs uppercase tracking-wider text-neutral-500">
              <th className="py-1.5">Medida</th><th className="py-1.5 text-right">Atual</th>
              {p && <th className="py-1.5 text-right">Anterior</th>}{p && <th className="py-1.5 text-right">Variação</th>}
            </tr>
          </thead>
          <tbody>
            {ANTHRO.filter(([k]) => a.anthropometry[k] != null || p?.anthropometry[k] != null).map(([k, label]) => (
              <tr key={k} className="border-b border-neutral-200">
                <td className="py-1.5">{label}</td>
                <td className="py-1.5 text-right font-semibold">{num(a.anthropometry[k])}</td>
                {p && <td className="py-1.5 text-right text-neutral-500">{num(p.anthropometry[k])}</td>}
                {p && <td className="py-1.5 text-right">{delta(a.anthropometry[k], p.anthropometry[k])}</td>}
              </tr>
            ))}
          </tbody>
        </table>
        {p && <p className="mt-2 text-xs text-neutral-500">Anterior: avaliação de {new Date(p.updatedAt).toLocaleDateString('pt-BR')}.</p>}
      </section>

      {postural && postural.captures.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-bold">Avaliação postural</h2>
          <div className="mb-4 grid grid-cols-4 gap-3">
            {postural.captures.map((c) => (
              <PosturalPhoto key={c.id} path={c.cloudPath} label={POSTURAL_VIEW_DEFINITIONS[c.view]?.shortLabel ?? c.view} />
            ))}
          </div>
          <table className="w-full border-collapse text-sm">
            <tbody>
              {findings.map((m) => (
                <tr key={m.id} className="break-inside-avoid border-b border-neutral-200 align-top">
                  <td className="py-1.5 pr-3">
                    <p className="font-semibold">{m.label}</p>
                    <p className="text-xs text-neutral-500">{m.trainerNote || m.automaticObservation}</p>
                  </td>
                  <td className="whitespace-nowrap py-1.5 pr-3 text-right">{formatMetricValue(m)}</td>
                  <td className={`whitespace-nowrap py-1.5 text-right text-xs font-semibold ${m.status === 'attention' ? 'text-amber-700' : 'text-neutral-500'}`}>{STATUS[m.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-neutral-500">Indicadores visuais de apoio ao trabalho do personal. Não constituem diagnóstico médico.</p>
        </section>
      )}

      {a.generalNotes && (
        <section className="mb-8 break-inside-avoid">
          <h2 className="mb-2 text-lg font-bold">Observações do personal</h2>
          <p className="whitespace-pre-wrap text-sm leading-relaxed">{a.generalNotes}</p>
        </section>
      )}

      <footer className="mt-10 border-t border-neutral-200 pt-3 text-center text-xs text-neutral-400">windsonwoodpersonal.com.br</footer>
    </div>
    </div>
  )
}

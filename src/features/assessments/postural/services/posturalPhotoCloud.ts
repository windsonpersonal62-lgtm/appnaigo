import { getSupabase } from '@/lib/supabase/client'

const BUCKET = 'assessment-photos'

/** Caminho padronizado da foto postural no bucket (a 1ª pasta é o aluno — é o que a RLS do Storage confere). */
export function posturalCloudPath(studentId: string, assessmentId: string, view: string): string {
  return `${studentId}/assessments/${assessmentId}/postural-${view}.jpg`
}

/** Reduz a foto (máx. 1600px no lado maior, JPEG 0,85) antes de subir — foto de celular tem 4–8 MB. */
async function compress(photo: Blob): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(photo)
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    return await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b ?? photo), 'image/jpeg', 0.85))
  } catch {
    return photo
  }
}

/** Sobe a foto para o bucket privado. Upsert: refazer a vista substitui a anterior. */
export async function uploadPosturalPhoto(path: string, photo: Blob): Promise<void> {
  const body = await compress(photo)
  const { error } = await getSupabase().storage.from(BUCKET).upload(path, body, { upsert: true, contentType: 'image/jpeg' })
  if (error) throw error
}

/** URL temporária (1h) para exibir a foto — o bucket nunca é público (LGPD). */
export async function signedPosturalPhotoUrl(path: string): Promise<string | undefined> {
  const { data } = await getSupabase().storage.from(BUCKET).createSignedUrl(path, 3600)
  return data?.signedUrl
}

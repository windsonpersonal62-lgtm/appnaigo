import { generateId } from '@/lib/generateId'
import { savePhoto } from '@/lib/storage/photoStorage'
import { posturalCloudPath, uploadPosturalPhoto } from './posturalPhotoCloud'
import { toDomainLandmarks } from '../domain/landmarks'
import { computeMetricsForView } from '../domain/metrics'
import type { PhotoAnalyzer } from '../domain/posturalBatchAnalysis'
import type { PosturalCapture } from '../domain/posturalAssessment.types'
import { evaluateCaptureQuality } from '../domain/qualityGate'
import type { PoseDetectionResult } from './mediapipePoseEstimator'

interface PosturalPhotoAnalyzerDeps {
  assessmentId: string
  /** Sem aluno (testes), a foto fica só no aparelho. */
  studentId?: string
  detect: (image: ImageBitmap) => Promise<PoseDetectionResult>
}

/**
 * Análise real de uma foto: modelo de pose → quality gate → métricas da vista, e a imagem vai para
 * o IndexedDB (nunca Base64 no jsonb). Mesmo pipeline que a captura unitária usava; só mudou quem
 * chama (o lote em `analyzePosturalPhotos`).
 */
export function createPosturalPhotoAnalyzer({
  assessmentId,
  studentId,
  detect,
}: PosturalPhotoAnalyzerDeps): PhotoAnalyzer {
  return async (view, photo) => {
    const bitmap = await createImageBitmap(photo)
    let result: PoseDetectionResult
    try {
      result = await detect(bitmap)
    } finally {
      bitmap.close()
    }

    const landmarks = toDomainLandmarks(result.landmarks)
    const quality = evaluateCaptureQuality(landmarks, view)
    const metrics = computeMetricsForView(landmarks, quality, view)

    const storageKey = `${assessmentId}.postural.${view}`
    await savePhoto(storageKey, photo)

    // Também na nuvem, para o aluno e o personal verem em qualquer aparelho. Falha de rede não
    // bloqueia a avaliação: a foto continua no aparelho e a análise segue.
    let cloudPath: string | undefined
    if (studentId) {
      const path = posturalCloudPath(studentId, assessmentId, view)
      try {
        await uploadPosturalPhoto(path, photo)
        cloudPath = path
      } catch (error) {
        console.error('Falha ao subir a foto postural; fica só no aparelho.', error)
      }
    }

    const capture: PosturalCapture = {
      id: generateId(),
      view,
      imageReference: storageKey,
      cloudPath,
      createdAt: new Date().toISOString(),
      quality,
      landmarks: result.landmarks,
    }

    return { capture, metrics }
  }
}

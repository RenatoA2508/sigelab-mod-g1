import { z } from 'zod'
import { AppError } from '../../lib/errors'
import { supabase } from '../../lib/supabase'
import { hasValidImageSignature, PHOTO_EXTENSIONS } from '../objects/model'
import { requestStatus, type Handover, type RecoveryRequest, type Verification } from './model'

const trackingSchema = z.object({ status: requestStatus, created_at: z.string() })
const requestSummary = trackingSchema.extend({ id: z.uuid(), description: z.string() })
const staffRequestSchema = requestSummary.extend({
  object_id: z.uuid(),
  object_status: z.enum(['available', 'returned']),
  found_location: z.string().nullable(),
  found_on: z.string(),
  reserved_traits: z.string().nullable(),
  claimant_name: z.string(),
  claimant_id: z.string(),
  lost_on: z.string(),
  lost_at: z.string(),
  lost_location: z.string().nullable(),
  verification_question: z.string().nullable(),
  verification_answer: z.string().nullable(),
  verification_note: z.string().nullable(),
  verified_at: z.string().nullable(),
  handover_staff_name: z.string().nullable(),
  handed_over_at: z.string().nullable(),
  handover_photo_path: z.string().nullable(),
})
export const REQUEST_PAGE_SIZE = 12
const EVIDENCE_BUCKET = 'return-evidence'

export async function submitRecoveryRequest(id: string, token: string, values: RecoveryRequest) {
  const { error } = await supabase.rpc('submit_recovery_request', {
    p_object_id: id,
    p_tracking_token: token,
    p_claimant_name: values.name,
    p_claimant_id: values.identification,
    p_lost_on: values.date,
    p_lost_at: values.time,
    p_lost_location: values.location,
  })
  if (error?.code === 'P0002') throw new AppError('Este objeto ya no está disponible.', 'object')
  if (error?.code === '23505')
    throw new AppError(
      'Este objeto ya tiene una solicitud en revisión. Puedes volver a intentarlo si queda disponible para una nueva solicitud.',
    )
  if (error)
    throw new AppError('No pudimos confirmar la solicitud. Reintenta con los mismos datos.')
}

export async function getRecoveryStatus(token: string, signal: AbortSignal) {
  const { data, error } = await supabase
    .rpc('get_recovery_status', { p_tracking_token: token })
    .abortSignal(signal)
  if (error) throw new AppError('No pudimos consultar el estado. Inténtalo de nuevo.')
  return data === null ? null : trackingSchema.parse(data)
}

export async function listRecoveryRequests(page: number, signal: AbortSignal) {
  const { data, error, count } = await supabase
    .rpc('list_recovery_requests', undefined, { count: 'exact' })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(page * REQUEST_PAGE_SIZE, (page + 1) * REQUEST_PAGE_SIZE - 1)
    .abortSignal(signal)
  if (error) throw new AppError('No pudimos consultar las solicitudes. Inténtalo de nuevo.')
  return { requests: z.array(requestSummary).parse(data), count: count ?? 0 }
}

export async function getStaffRecoveryRequest(id: string, signal: AbortSignal) {
  const { data, error } = await supabase
    .rpc('get_staff_recovery_request', { p_id: id })
    .abortSignal(signal)
  if (error) throw new AppError('No pudimos consultar la solicitud. Inténtalo de nuevo.')
  if (data === null) return null
  const request = staffRequestSchema.parse(data)
  let handoverPhotoUrl = null
  if (request.handover_photo_path) {
    const { data: image } = await supabase.storage
      .from(EVIDENCE_BUCKET)
      .createSignedUrl(request.handover_photo_path, 300)
    handoverPhotoUrl = image?.signedUrl ?? null
  }
  return { ...request, handoverPhotoUrl }
}

export async function verifyRecoveryRequest(id: string, confirmed: boolean, values: Verification) {
  const { error } = await supabase.rpc('verify_recovery_request', {
    p_id: id,
    p_confirmed: confirmed,
    p_question: values.question,
    p_answer: values.answer,
    p_note: values.note,
  })
  if (error?.code === 'P0002') throw new AppError('El objeto ya no está disponible.')
  if (error?.code === 'P0001') throw new AppError('La solicitud ya fue revisada.')
  if (error) throw new AppError('No pudimos confirmar la verificación. Puedes volver a intentarlo.')
}

export async function confirmObjectReturn(
  id: string,
  userId: string,
  operationId: string,
  input: Handover,
) {
  const { photo, staffName } = input
  const extension = PHOTO_EXTENSIONS[photo.type]
  if (!extension || !(await hasValidImageSignature(photo)))
    throw new AppError('Adjunta una fotografía JPG, PNG o WebP válida.', 'photo')
  const path = `${userId}/${id}/${operationId}.${extension}`
  const bucket = supabase.storage.from(EVIDENCE_BUCKET)
  const { error: uploadError } = await bucket.upload(path, photo, {
    upsert: false,
    contentType: photo.type,
    cacheControl: '300',
  })
  if (uploadError && uploadError.statusCode !== '409')
    throw new AppError('No pudimos cargar la fotografía de la entrega. Puedes volver a intentarlo.')
  const { error } = await supabase.rpc('confirm_object_return', {
    p_id: id,
    p_staff_name: staffName,
    p_operation_id: operationId,
    p_photo_path: path,
  })
  if (error) {
    if (/^(22|23|42|P0)/.test(error.code)) await bucket.remove([path])
    if (error.code === 'P0002') throw new AppError('El objeto ya fue devuelto.')
    if (error.code === 'P0001')
      throw new AppError('Confirma la propiedad antes de registrar la entrega.')
    throw new AppError('No pudimos confirmar la entrega. Reintenta con los mismos datos.')
  }
}

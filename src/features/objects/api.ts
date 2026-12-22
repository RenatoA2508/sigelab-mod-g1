import { queryOptions } from '@tanstack/react-query'
import { z } from 'zod'
import { supabase } from '../../lib/supabase'
import { AppError } from '../../lib/errors'
import {
  hasValidImageSignature,
  PHOTO_EXTENSIONS,
  type InternalObject,
  type PublicObject,
  type Registration,
} from './model'

const BUCKET = 'found-object-photos'
export const PAGE_SIZE = 12
const internalSchema = z.object({
  id: z.uuid(),
  description: z.string(),
  found_location: z.string().nullable(),
  found_laboratory: z.string().nullable(),
  found_time_slot: z.string().nullable(),
  reserved_traits: z.string().nullable(),
  found_on: z.string(),
  photo_path: z.string(),
  status: z.enum(['available', 'returned']),
  created_at: z.string(),
  updated_at: z.string(),
  reporter_name: z.string(),
  photo_original_name: z.string(),
})

async function photos<T extends { photo_path: string }>(
  rows: T[],
): Promise<(T & { photoUrl: string | null })[]> {
  if (!rows.length) return []
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(
    rows.map((r) => r.photo_path),
    300,
  )
  const urls = new Map(data?.map((item) => [item.path, item.signedUrl]))
  return rows.map((row) => ({ ...row, photoUrl: urls.get(row.photo_path) || null }))
}

export type ObjectFilters = { description: string; location: string }

export async function listAvailableObjects(
  page: number,
  signal?: AbortSignal,
  filters?: ObjectFilters,
): Promise<{ objects: PublicObject[]; count: number }> {
  const source =
    filters && (filters.description || filters.location)
      ? supabase.rpc(
          'search_found_objects',
          { p_description: filters.description, p_location: filters.location },
          { count: 'exact' },
        )
      : supabase.from('found_objects').select('*', { count: 'exact' }).eq('status', 'available')
  let request = source
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1)
  if (signal) request = request.abortSignal(signal)
  const { data, error, count } = await request
  if (error) throw new AppError('No pudimos cargar los objetos encontrados. Inténtalo de nuevo.')
  return { objects: await photos(data ?? []), count: count ?? 0 }
}

export async function getAvailableObject(
  id: string,
  signal: AbortSignal,
): Promise<PublicObject | null> {
  const { data, error } = await supabase
    .from('found_objects')
    .select('*')
    .eq('id', id)
    .eq('status', 'available')
    .abortSignal(signal)
    .maybeSingle()
  if (error) throw new AppError('No pudimos consultar el objeto. Inténtalo de nuevo.')
  return data ? (await photos([data]))[0] : null
}

export function availableObjectQuery(id: string) {
  return queryOptions({
    queryKey: ['public-object', id],
    queryFn: ({ signal }) => getAvailableObject(id, signal),
    enabled: z.uuid().safeParse(id).success,
    staleTime: 0,
    refetchInterval: 30_000,
  })
}

export async function getInternalObject(id: string): Promise<InternalObject | null> {
  const { data, error } = await supabase.rpc('get_internal_found_object', { p_id: id })
  if (error)
    throw new AppError(
      'No pudimos consultar el registro. Comprueba que tu cuenta tenga acceso a LABFIS.',
    )
  if (!data) return null
  const row = internalSchema.parse(data)
  return (await photos([row]))[0]
}

export async function createFoundObject(
  input: Registration,
  id: string,
  userId: string,
): Promise<InternalObject> {
  if (!(await hasValidImageSignature(input.photo)))
    throw new AppError('La imagen no corresponde a un archivo JPG, PNG o WebP válido.', 'photo')
  const extension = PHOTO_EXTENSIONS[input.photo.type]
  if (!extension) throw new AppError('Selecciona una imagen JPG, PNG o WebP.', 'photo')
  const path = `${userId}/${id}/photo.${extension}`
  const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, input.photo, {
    upsert: false,
    contentType: input.photo.type,
    cacheControl: '300',
  })
  if (uploadError && uploadError.statusCode !== '409')
    throw new AppError(
      'No pudimos cargar la fotografía. Los datos del formulario se mantienen; vuelve a intentarlo.',
    )
  const { data, error } = await supabase.rpc('register_found_object', {
    p_id: id,
    p_reporter_name: input.reporter,
    p_description: input.description,
    p_reserved_traits: input.reservedTraits,
    p_found_location: input.location,
    p_found_on: input.date,
    p_found_laboratory: input.laboratory,
    p_found_time_slot: input.timeSlot,
    p_photo_path: path,
    p_photo_name: input.photo.name,
  })
  if (error) {
    if (/^(22|23|42|P0)/.test(error.code)) await supabase.storage.from(BUCKET).remove([path])
    if (error.code === '42501')
      throw new AppError(
        'Tu cuenta no está autorizada para registrar hallazgos. Contacta al responsable de LABFIS.',
      )
    throw new AppError(
      'No pudimos confirmar el registro. Conservamos tus datos; vuelve a intentar guardar para recuperar el resultado sin duplicarlo.',
    )
  }
  return (await photos([internalSchema.parse(data)]))[0]
}

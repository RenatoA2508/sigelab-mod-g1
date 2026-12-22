import { z } from 'zod'

export const PHOTO_LIMIT = 10 * 1024 * 1024
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const dateFormatError = 'Ingresa una fecha válida en formato DD/MM/AAAA.'

export const LABORATORY_CODES = [
  'E20/P3/E003',
  'E20/P3/E004',
  'E20/P3/E005',
  'E20/P3/E008',
  'E20/P3/E009',
  'E20/P3/E010',
  'E20/P4/E001',
  'E20/P4/E010',
  'E20/P5/E002',
  'E20/P5/E003',
  'E20/P5/E004',
] as const
export const OUTSIDE_LABORATORY = 'Fuera de un laboratorio'
export const FINDING_TIME_SLOTS = [
  '07:00–09:00',
  '09:00–11:00',
  '11:00–13:00',
  '14:00–16:00',
  '16:00–18:00',
  '18:00–20:00',
  'Fuera de horario',
] as const

export const registrationSchema = z.object({
  reporter: z
    .string()
    .trim()
    .min(1, 'Ingresa el nombre de quien reporta.')
    .max(200, 'Usa un máximo de 200 caracteres.'),
  description: z
    .string()
    .trim()
    .min(1, 'Ingresa una descripción del objeto.')
    .max(2000, 'Usa un máximo de 2000 caracteres.'),
  reservedTraits: z
    .string()
    .trim()
    .min(1, 'Describe al menos un rasgo privado del objeto.')
    .max(2000, 'Usa un máximo de 2000 caracteres.'),
  location: z.string().trim().max(200, 'Usa un máximo de 200 caracteres.'),
  laboratory: z
    .string()
    .pipe(
      z.enum([...LABORATORY_CODES, OUTSIDE_LABORATORY], 'Selecciona el laboratorio del hallazgo.'),
    ),
  timeSlot: z.string().pipe(z.enum(FINDING_TIME_SLOTS, 'Selecciona el horario del hallazgo.')),
  date: z
    .string()
    .trim()
    .min(1, 'Ingresa la fecha del hallazgo.')
    .regex(/^\d{2}\/\d{2}\/\d{4}$/, dateFormatError)
    .transform(dateToIso)
    .refine(isCalendarDate, dateFormatError),
  photo: photoSchema(),
})

export function photoSchema(requiredMessage = 'Adjunta una fotografía del objeto.') {
  return z
    .custom<File>((value) => value instanceof File, requiredMessage)
    .refine((file) => !file || file.size > 0, 'La imagen está vacía.')
    .refine((file) => !file || file.size <= PHOTO_LIMIT, 'La imagen debe pesar como máximo 10 MB.')
    .refine(
      (file) => !file || PHOTO_TYPES.includes(file.type),
      'Selecciona una imagen JPG, PNG o WebP.',
    )
}

export const PHOTO_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return false
  const date = new Date(`${value}T12:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function dateToIso(value: string): string {
  return value.split('/').reverse().join('-')
}

export function formatDateInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8)
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/')
}

export type Registration = z.infer<typeof registrationSchema>
export type RegistrationFields = z.input<typeof registrationSchema>
export type PublicObject = {
  id: string
  description: string
  found_location: string | null
  found_on: string
  photo_path: string
  status: 'available' | 'returned'
  created_at: string
  updated_at: string
  photoUrl: string | null
}
export type InternalObject = PublicObject & {
  reporter_name: string
  photo_original_name: string
  found_laboratory: string | null
  found_time_slot: string | null
  reserved_traits: string | null
}

export function displayDate(value: string): string {
  if (!isCalendarDate(value)) return value
  const [year, month, day] = value.split('-')
  return `${day}/${month}/${year}`
}

export async function hasValidImageSignature(file: File): Promise<boolean> {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  if (file.type === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (file.type === 'image/png')
    return [137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => bytes[i] === b)
  if (file.type === 'image/webp')
    return (
      String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
      String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
    )
  return false
}

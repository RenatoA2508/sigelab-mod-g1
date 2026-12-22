import { z } from 'zod'
import { isCalendarDate, photoSchema } from '../objects/model'

export const requestStatus = z.enum(['pending', 'verified', 'rejected', 'returned'])

export const statusLabels: Record<z.infer<typeof requestStatus>, string> = {
  pending: 'Pendiente de verificación',
  verified: 'Propiedad verificada',
  rejected: 'Propiedad no acreditada',
  returned: 'Devuelto',
}

export const requestSchema = z.object({
  name: z.string().trim().min(1, 'Ingresa tu nombre completo.').max(200),
  identification: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'Ingresa los 10 dígitos de tu cédula.'),
  date: z.string().refine(isCalendarDate, 'Elige una fecha válida.'),
  time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, 'Elige una hora válida.'),
  location: z.string().trim().min(1, 'Indica dónde crees que perdiste el objeto.').max(200),
})
export type RecoveryRequest = z.infer<typeof requestSchema>

export const verificationSchema = z.object({
  question: z.string().trim().min(1, 'Registra la pregunta distintiva.').max(2000),
  answer: z.string().trim().min(1, 'Registra la respuesta del solicitante.').max(2000),
  note: z.string().trim().max(2000),
})
export type Verification = z.infer<typeof verificationSchema>

export const handoverSchema = z.object({
  staffName: z.string().trim().min(1, 'Ingresa el nombre del personal que entrega.').max(200),
  photo: photoSchema('Adjunta una fotografía de la persona con el objeto que recibe.'),
})
export type Handover = z.infer<typeof handoverSchema>

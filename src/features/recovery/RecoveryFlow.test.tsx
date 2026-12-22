import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider, queryOptions } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AppError } from '../../lib/errors'
import { ObjectDetailPage } from '../objects/ObjectDetailPage'
import { availableObjectQuery } from '../objects/api'
import type { PublicObject } from '../objects/model'
import {
  confirmObjectReturn,
  getRecoveryStatus,
  getStaffRecoveryRequest,
  submitRecoveryRequest,
  verifyRecoveryRequest,
} from './api'
import { RequestPage } from './RequestPage'
import { StaffRequestPage } from './StaffRequestPage'
import { TrackingPage } from './TrackingPage'

vi.mock('../objects/api', () => ({ availableObjectQuery: vi.fn() }))
vi.mock('../auth/AuthProvider', () => ({
  useAuth: () => ({ session: { user: { id: 'staff-user' } } }),
}))
vi.mock('./api', () => ({
  confirmObjectReturn: vi.fn(),
  getRecoveryStatus: vi.fn(),
  getStaffRecoveryRequest: vi.fn(),
  submitRecoveryRequest: vi.fn(),
  verifyRecoveryRequest: vi.fn(),
}))

const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const token = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const object = {
  id,
  description: 'Mochila negra',
  found_location: 'Entrada',
  found_on: '2026-11-09',
  status: 'available',
  photoUrl: null,
  photo_path: 'photo.jpg',
  created_at: '2026-11-09T20:00:00Z',
  updated_at: '2026-11-09T20:00:00Z',
} as const
const staffRequest = {
  id,
  object_id: object.id,
  description: object.description,
  found_location: object.found_location,
  found_on: object.found_on,
  created_at: object.created_at,
  object_status: 'available',
  status: 'pending',
  reserved_traits: 'Iniciales en el bolsillo interior',
  claimant_name: 'Persona Solicitante',
  claimant_id: '0123456789',
  lost_on: '2026-11-08',
  lost_at: '10:30:00',
  lost_location: 'Patio del E20',
  verification_question: null,
  verification_answer: null,
  verification_note: null,
  verified_at: null,
  handover_staff_name: null,
  handover_photo_path: null,
  handoverPhotoUrl: null,
  handed_over_at: null,
} as const
const verification = {
  question: '¿Qué inscripción tiene en el interior?',
  answer: 'Mis iniciales',
  note: '',
}

function open(path: string) {
  const user = userEvent.setup()
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/objetos/:id" element={<ObjectDetailPage />} />
          <Route path="/objetos/:id/recuperar" element={<RequestPage />} />
          <Route path="/seguimiento" element={<TrackingPage />} />
          <Route path="/gestion/solicitudes/:id" element={<StaffRequestPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return user
}

function publicQuery(objectId: string, result: PublicObject | null) {
  return queryOptions({
    queryKey: ['public-object', objectId],
    queryFn: async () => result,
    enabled: true,
    staleTime: 0,
    refetchInterval: 30_000,
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(availableObjectQuery).mockImplementation((objectId) => publicQuery(objectId, object))
})

describe('HU-04 y HU-05: ficha, solicitud y seguimiento', () => {
  it('abre el detalle público y deja enviar los datos completos sin iniciar sesión', async () => {
    vi.mocked(getRecoveryStatus).mockResolvedValue({
      status: 'pending',
      created_at: object.created_at,
    })
    const user = open(`/objetos/${id}`)
    await user.click(await screen.findByRole('link', { name: 'Solicitar recuperación' }))
    await user.click(await screen.findByRole('button', { name: 'Enviar solicitud' }))
    expect(await screen.findByText('Ingresa los 10 dígitos de tu cédula.')).toBeVisible()
    expect(screen.getByText('Indica dónde crees que perdiste el objeto.')).toBeVisible()
    expect(submitRecoveryRequest).not.toHaveBeenCalled()
    await user.type(screen.getByLabelText('Nombre completo'), 'Persona Solicitante')
    await user.type(screen.getByLabelText('Cédula'), '0123456789')
    await user.type(screen.getByLabelText('Lugar aproximado de pérdida'), 'Patio del E20')
    fireEvent.change(screen.getByLabelText('Fecha aproximada de pérdida'), {
      target: { value: '2026-11-08' },
    })
    fireEvent.change(screen.getByLabelText('Hora aproximada de pérdida'), {
      target: { value: '10:30' },
    })
    await user.click(screen.getByRole('button', { name: 'Enviar solicitud' }))
    expect(await screen.findByRole('heading', { name: 'Solicitud recibida' })).toBeVisible()
    expect(await screen.findByText(/Pendiente de verificación/)).toBeVisible()
    const trackingToken = vi.mocked(submitRecoveryRequest).mock.calls[0][1]
    expect(screen.getByLabelText('Enlace privado de seguimiento')).toHaveValue(
      `${window.location.origin}/seguimiento#${trackingToken}`,
    )
    expect(submitRecoveryRequest).toHaveBeenCalledWith(id, trackingToken, {
      name: 'Persona Solicitante',
      identification: '0123456789',
      date: '2026-11-08',
      time: '10:30',
      location: 'Patio del E20',
    })
  })

  it('abre el estado desde el enlace privado en una sesión nueva', async () => {
    vi.mocked(getRecoveryStatus).mockResolvedValue({
      status: 'returned',
      created_at: object.created_at,
    })
    open(`/seguimiento#${token}`)
    expect(await screen.findByText(/Estado · Devuelto/)).toBeVisible()
    expect(getRecoveryStatus).toHaveBeenCalledWith(token, expect.any(AbortSignal))
    expect(screen.queryByText('0123456789')).not.toBeInTheDocument()
  })

  it('oculta la acción de solicitar desde el enlace de un objeto retirado', async () => {
    vi.mocked(availableObjectQuery).mockImplementation((objectId) => publicQuery(objectId, null))
    open(`/objetos/${id}`)
    expect(await screen.findByText('Este objeto ya no está disponible')).toBeVisible()
    expect(screen.queryByRole('link', { name: 'Solicitar recuperación' })).toBeNull()
  })

  it('cierra el formulario si el objeto se devuelve antes del envío', async () => {
    vi.mocked(submitRecoveryRequest).mockRejectedValue(new AppError('Ya fue devuelto', 'object'))
    const user = open(`/objetos/${id}/recuperar`)
    await user.type(await screen.findByLabelText('Nombre completo'), 'Persona Solicitante')
    await user.type(screen.getByLabelText('Cédula'), '0123456789')
    await user.type(screen.getByLabelText('Lugar aproximado de pérdida'), 'Patio del E20')
    fireEvent.change(screen.getByLabelText('Fecha aproximada de pérdida'), {
      target: { value: '2026-11-08' },
    })
    fireEvent.change(screen.getByLabelText('Hora aproximada de pérdida'), {
      target: { value: '10:30' },
    })
    await user.click(screen.getByRole('button', { name: 'Enviar solicitud' }))
    expect(await screen.findByText('Este objeto ya no está disponible')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Enviar solicitud' })).toBeNull()
  })
})

describe('HU-06: verificación presencial y evidencia privada', () => {
  it('habilita la entrega tras verificar y exige nombre y fotografía antes de confirmarla', async () => {
    vi.mocked(getStaffRecoveryRequest)
      .mockResolvedValueOnce(staffRequest)
      .mockResolvedValueOnce({
        ...staffRequest,
        status: 'verified',
        verification_question: verification.question,
        verification_answer: verification.answer,
        verified_at: object.created_at,
      })
      .mockResolvedValue({
        ...staffRequest,
        status: 'returned',
        object_status: 'returned',
        handover_staff_name: 'Personal de prueba',
        handed_over_at: object.created_at,
      })
    const user = open(`/gestion/solicitudes/${id}`)
    expect(await screen.findByText('Iniciales en el bolsillo interior')).toBeVisible()
    expect(screen.getByText('Patio del E20')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Confirmar entrega' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Confirmar propiedad' }))
    expect(await screen.findByText('Registra la pregunta distintiva.')).toBeVisible()
    expect(screen.getByText('Registra la respuesta del solicitante.')).toBeVisible()
    expect(verifyRecoveryRequest).not.toHaveBeenCalled()
    await user.type(screen.getByLabelText('Pregunta distintiva'), verification.question)
    await user.type(screen.getByLabelText('Respuesta del solicitante'), verification.answer)
    await user.click(screen.getByRole('button', { name: 'Confirmar propiedad' }))
    await waitFor(() => expect(verifyRecoveryRequest).toHaveBeenCalledWith(id, true, verification))
    await user.click(await screen.findByRole('button', { name: 'Confirmar entrega' }))
    expect(await screen.findByText('Ingresa el nombre del personal que entrega.')).toBeVisible()
    expect(
      await screen.findByText('Adjunta una fotografía de la persona con el objeto que recibe.'),
    ).toBeVisible()
    expect(confirmObjectReturn).not.toHaveBeenCalled()
    await user.type(screen.getByLabelText('Nombre del personal que entrega'), 'Personal de prueba')
    const photo = new File(['photograph'], 'entrega.jpg', { type: 'image/jpeg' })
    await user.upload(screen.getByLabelText('Fotografía de la persona con el objeto'), photo)
    await user.click(screen.getByRole('button', { name: 'Confirmar entrega' }))
    await waitFor(() =>
      expect(confirmObjectReturn).toHaveBeenCalledWith(id, 'staff-user', expect.any(String), {
        staffName: 'Personal de prueba',
        photo,
      }),
    )
    expect(await screen.findByRole('heading', { name: 'Entrega registrada' })).toBeVisible()
  })
})

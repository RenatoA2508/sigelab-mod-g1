import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useParams } from 'react-router-dom'
import { z } from 'zod'
import { ErrorNotice, Loading } from '../../components/Feedback'
import { ObjectPhoto } from '../../components/ObjectPhoto'
import { AppError, userMessage } from '../../lib/errors'
import { useAuth } from '../auth/AuthProvider'
import { displayDate } from '../objects/model'
import { confirmObjectReturn, getStaffRecoveryRequest, verifyRecoveryRequest } from './api'
import { handoverSchema, statusLabels, verificationSchema, type Verification } from './model'

const verificationFields = [
  ['question', 'Pregunta distintiva'],
  ['answer', 'Respuesta del solicitante'],
  ['note', 'Nota interna (opcional)'],
] as const

const reviewDate = new Intl.DateTimeFormat('es-EC', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Guayaquil',
})

function RequestFacts({ values }: { values: [string, string | null][] }) {
  return (
    <dl className="recovery-facts">
      {values
        .filter(([, value]) => value !== null)
        .map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
    </dl>
  )
}

function HandoverForm({
  id,
  userId,
  refresh,
}: {
  id: string
  userId: string
  refresh: () => Promise<unknown>
}) {
  const [staffName, setStaffName] = useState('')
  const [photo, setPhoto] = useState<File>()
  const [issues, setIssues] = useState<{ staffName?: string; photo?: string }>({})
  const operation = useRef<{ id: string; staffName: string; photo: File } | undefined>(undefined)
  const mutation = useMutation({
    mutationFn: async () => {
      const result = handoverSchema.safeParse({ staffName, photo })
      if (!result.success) {
        const errors = result.error.flatten().fieldErrors
        setIssues({ staffName: errors.staffName?.[0], photo: errors.photo?.[0] })
        return
      }
      setIssues({})
      const values = result.data
      if (
        operation.current?.staffName !== values.staffName ||
        operation.current?.photo !== values.photo
      )
        operation.current = { id: crypto.randomUUID(), ...values }
      try {
        await confirmObjectReturn(id, userId, operation.current.id, values)
      } catch (error) {
        if (error instanceof AppError && error.field === 'photo') {
          setIssues({ photo: error.message })
          return
        }
        throw error
      }
      await refresh()
    },
  })
  return (
    <form
      className="panel access-panel form-stack recovery-panel"
      noValidate
      aria-busy={mutation.isPending}
      onSubmit={(event) => {
        event.preventDefault()
        mutation.mutate()
      }}
    >
      <h2>Registrar entrega</h2>
      {mutation.isError && (
        <ErrorNotice title="No pudimos registrar la entrega">
          {userMessage(mutation.error)}
        </ErrorNotice>
      )}
      <fieldset disabled={mutation.isPending} className="form-stack">
        <legend className="sr-only">Datos de la entrega</legend>
        <div className="field">
          <label htmlFor="handover-staff">Nombre del personal que entrega</label>
          <input
            id="handover-staff"
            required
            maxLength={200}
            value={staffName}
            onChange={(event) => setStaffName(event.target.value)}
            aria-invalid={!!issues.staffName}
            aria-describedby={issues.staffName ? 'handover-staff-error' : undefined}
          />
          {issues.staffName && (
            <p className="field-error" id="handover-staff-error" role="alert">
              {issues.staffName}
            </p>
          )}
        </div>
        <div className="field">
          <label htmlFor="handover-photo">Fotografía de la persona con el objeto</label>
          <input
            id="handover-photo"
            type="file"
            required
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => setPhoto(event.target.files?.[0])}
            aria-invalid={!!issues.photo}
            aria-describedby={issues.photo ? 'handover-photo-error' : 'handover-photo-help'}
          />
          {issues.photo ? (
            <p className="field-error" id="handover-photo-error" role="alert">
              {issues.photo}
            </p>
          ) : (
            <p className="field-help" id="handover-photo-help">
              JPG, PNG o WebP de hasta 10 MB. Solo para el personal de LABFIS.
            </p>
          )}
        </div>
        <button className="button button--primary" type="submit">
          {mutation.isPending ? 'Registrando entrega…' : 'Confirmar entrega'}
        </button>
      </fieldset>
    </form>
  )
}

export function StaffRequestPage() {
  const { id = '' } = useParams()
  const { session } = useAuth()
  const queryClient = useQueryClient()
  const key = ['staff-recovery-request', session?.user.id, id]
  const isIdValid = z.uuid().safeParse(id).success
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => getStaffRecoveryRequest(id, signal),
    enabled: isIdValid,
    refetchInterval: 30_000,
  })
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Verification>({
    resolver: zodResolver(verificationSchema),
    defaultValues: { question: '', answer: '', note: '' },
  })
  async function refreshRequest() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: key }),
      queryClient.invalidateQueries({ queryKey: ['staff-recovery-requests'] }),
      queryClient.invalidateQueries({ queryKey: ['recovery-status'] }),
    ])
  }
  async function refreshAfterHandover() {
    await Promise.all([
      refreshRequest(),
      queryClient.invalidateQueries({ queryKey: ['available-objects'] }),
      queryClient.invalidateQueries({ queryKey: ['public-object'] }),
      queryClient.invalidateQueries({ queryKey: ['internal-object'] }),
    ])
  }
  const review = useMutation({
    mutationFn: ({ confirmed, values }: { confirmed: boolean; values: Verification }) =>
      verifyRecoveryRequest(id, confirmed, values),
    onSuccess: refreshRequest,
  })
  useEffect(() => {
    document.title = 'Verificar recuperación · SIGELAB'
  }, [])
  if (isIdValid && query.isPending) return <Loading label="Consultando la solicitud…" />
  if (query.isError)
    return (
      <ErrorNotice title="No pudimos abrir la solicitud">{userMessage(query.error)}</ErrorNotice>
    )
  const request = query.data
  const hasVerificationDetails = Boolean(
    request?.verification_question && request.verification_answer,
  )
  return (
    <section className="narrow-page">
      <Link className="text-button" to="/gestion/solicitudes">
        Volver a solicitudes
      </Link>
      <h1>{request ? request.description : 'Solicitud no encontrada'}</h1>
      {request && (
        <>
          <p className="status-label" role="status">
            {statusLabels[request.status]}
          </p>
          <section className="panel access-panel recovery-panel">
            <h2>Datos para la verificación presencial</h2>
            <RequestFacts
              values={[
                ['Solicitante', request.claimant_name],
                ['Cédula', request.claimant_id],
                ['Lugar aproximado de pérdida', request.lost_location],
                [
                  'Fecha y hora aproximadas de pérdida',
                  `${displayDate(request.lost_on)} · ${request.lost_at.slice(0, 5)}`,
                ],
                ['Fecha del hallazgo', displayDate(request.found_on)],
                ['Lugar del hallazgo', request.found_location],
                [
                  'Rasgos privados del objeto',
                  request.reserved_traits ?? 'Hallazgo anterior sin rasgos registrados.',
                ],
              ]}
            />
            <Link className="text-button" to={`/hallazgos/${request.object_id}/confirmacion`}>
              Consultar registro del hallazgo
            </Link>
          </section>
          {request.object_status === 'available' &&
            (request.status === 'pending' ||
              (request.status === 'verified' && !hasVerificationDetails)) && (
              <section className="panel access-panel recovery-panel">
                <h2>Verificar propiedad</h2>
                <p>
                  Comprueba la identidad, formula una pregunta sobre un rasgo distintivo del objeto
                  y registra la respuesta.
                </p>
                {review.isError && (
                  <ErrorNotice title="No pudimos registrar la verificación">
                    {userMessage(review.error)}
                  </ErrorNotice>
                )}
                <fieldset
                  className="form-stack"
                  disabled={review.isPending}
                  aria-busy={review.isPending}
                >
                  <legend className="sr-only">Resultado de verificación presencial</legend>
                  {verificationFields.map(([name, label]) => (
                    <div className="field" key={name}>
                      <label htmlFor={`verification-${name}`}>{label}</label>
                      <textarea
                        id={`verification-${name}`}
                        maxLength={2000}
                        rows={3}
                        required={name !== 'note'}
                        {...register(name)}
                        aria-invalid={!!errors[name]}
                        aria-describedby={errors[name] ? `verification-${name}-error` : undefined}
                      />
                      {errors[name] && (
                        <p className="field-error" role="alert" id={`verification-${name}-error`}>
                          {errors[name].message}
                        </p>
                      )}
                    </div>
                  ))}
                  <div className="recovery-actions">
                    <button
                      className="button button--primary"
                      type="button"
                      onClick={() => {
                        void handleSubmit((values) => review.mutate({ confirmed: true, values }))()
                      }}
                    >
                      Confirmar propiedad
                    </button>
                    <button
                      className="button button--secondary"
                      type="button"
                      onClick={() => {
                        void handleSubmit((values) => review.mutate({ confirmed: false, values }))()
                      }}
                    >
                      Rechazar solicitud
                    </button>
                  </div>
                </fieldset>
              </section>
            )}
          {request.verified_at && (
            <section className="panel access-panel recovery-panel">
              <h2>Verificación registrada</h2>
              <RequestFacts
                values={[
                  ['Fecha de verificación', reviewDate.format(new Date(request.verified_at))],
                  ['Pregunta distintiva', request.verification_question],
                  ['Respuesta del solicitante', request.verification_answer],
                  ['Nota interna', request.verification_note],
                ]}
              />
            </section>
          )}
          {request.status === 'verified' &&
            hasVerificationDetails &&
            request.object_status === 'available' &&
            session && (
              <HandoverForm id={id} userId={session.user.id} refresh={refreshAfterHandover} />
            )}
          {request.status === 'returned' && (
            <section className="panel access-panel recovery-panel">
              <h2>Entrega registrada</h2>
              <RequestFacts
                values={[
                  ['Personal que entregó', request.handover_staff_name],
                  [
                    'Fecha de entrega',
                    request.handed_over_at
                      ? reviewDate.format(new Date(request.handed_over_at))
                      : null,
                  ],
                ]}
              />
              <ObjectPhoto
                src={request.handoverPhotoUrl}
                className="handover-evidence"
                alt="Evidencia fotográfica de la entrega"
              />
            </section>
          )}
        </>
      )}
    </section>
  )
}

import { useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ErrorNotice, Loading } from '../../components/Feedback'
import { AppError, userMessage } from '../../lib/errors'
import { availableObjectQuery } from '../objects/api'
import { ObjectUnavailable } from '../objects/ObjectDetailPage'
import { submitRecoveryRequest } from './api'
import { requestSchema, type RecoveryRequest } from './model'

const fields = [
  { name: 'name', label: 'Nombre completo', type: 'text', autoComplete: 'name', maxLength: 200 },
  { name: 'identification', label: 'Cédula', type: 'text', inputMode: 'numeric', maxLength: 10 },
  {
    name: 'date',
    label: 'Fecha aproximada de pérdida',
    type: 'date',
    min: '0001-01-01',
    max: '9999-12-31',
  },
  { name: 'time', label: 'Hora aproximada de pérdida', type: 'time' },
  {
    name: 'location',
    label: 'Lugar aproximado de pérdida',
    type: 'text',
    maxLength: 200,
    placeholder: 'Ej. Pasillo del tercer piso',
  },
] as const

export function RequestPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const query = useQuery(availableObjectQuery(id))
  const operation = useRef<{ fingerprint: string; token: string } | undefined>(undefined)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RecoveryRequest>({
    resolver: zodResolver(requestSchema),
    defaultValues: { name: '', identification: '', date: '', time: '', location: '' },
  })

  useEffect(() => {
    document.title = 'Solicitar recuperación · SIGELAB'
  }, [])

  async function submit(values: RecoveryRequest) {
    const fingerprint = JSON.stringify([
      id,
      values.name,
      values.identification,
      values.date,
      values.time,
      values.location,
    ])
    if (operation.current?.fingerprint !== fingerprint)
      operation.current = { fingerprint, token: crypto.randomUUID() }
    const { token } = operation.current
    try {
      await submitRecoveryRequest(id, token, values)
      navigate(`/seguimiento#${token}`, { replace: true, state: { submitted: true } })
    } catch (error) {
      if (error instanceof AppError && error.field === 'object') {
        const objectQuery = availableObjectQuery(id)
        await queryClient.cancelQueries({ queryKey: objectQuery.queryKey })
        queryClient.setQueryData(objectQuery.queryKey, null)
        return
      }
      setError('root', { message: userMessage(error) })
    }
  }

  if (!z.uuid().safeParse(id).success) return <ObjectUnavailable />
  if (query.isPending) return <Loading label="Comprobando disponibilidad…" />
  if (query.isError)
    return (
      <ErrorNotice title="No pudimos consultar el objeto">{userMessage(query.error)}</ErrorNotice>
    )
  if (!query.data) return <ObjectUnavailable />
  return (
    <section className="narrow-page">
      <Link className="text-button" to={`/objetos/${id}`}>
        Volver al detalle
      </Link>
      <h1>Solicitar recuperación</h1>
      <p className="lead">{query.data.description}</p>
      <form
        className="panel access-panel form-stack recovery-panel"
        noValidate
        aria-busy={isSubmitting}
        onSubmit={(event) => {
          void handleSubmit(submit)(event)
        }}
      >
        {errors.root?.message && (
          <ErrorNotice title="Solicitud pendiente de envío">{errors.root.message}</ErrorNotice>
        )}
        <p>Estos datos se comparten con el personal de LABFIS para verificar tu solicitud.</p>
        <fieldset disabled={isSubmitting} className="form-grid">
          <legend className="sr-only">Datos obligatorios de la solicitud</legend>
          {fields.map(({ name, label, ...attributes }) => (
            <div className="field" key={name}>
              <label htmlFor={`claim-${name}`}>{label}</label>
              <input
                id={`claim-${name}`}
                {...attributes}
                {...register(name)}
                required
                aria-invalid={!!errors[name]}
                aria-describedby={errors[name] ? `claim-${name}-error` : undefined}
              />
              {errors[name] && (
                <p className="field-error" id={`claim-${name}-error`}>
                  {errors[name].message}
                </p>
              )}
            </div>
          ))}
        </fieldset>
        <button className="button button--primary" disabled={isSubmitting} type="submit">
          {isSubmitting ? 'Enviando solicitud…' : 'Enviar solicitud'}
        </button>
      </form>
    </section>
  )
}

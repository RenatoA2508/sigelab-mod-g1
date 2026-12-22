import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useLocation } from 'react-router-dom'
import { z } from 'zod'
import { ErrorNotice, Loading } from '../../components/Feedback'
import { userMessage } from '../../lib/errors'
import { getRecoveryStatus } from './api'
import { statusLabels } from './model'

export function TrackingPage() {
  const { hash, state } = useLocation()
  const token = hash.slice(1)
  const valid = z.uuid().safeParse(token).success
  const linkInput = useRef<HTMLInputElement>(null)
  const [copiedToken, setCopiedToken] = useState<string>()
  const query = useQuery({
    queryKey: ['recovery-status', token],
    queryFn: ({ signal }) => getRecoveryStatus(token, signal),
    enabled: valid,
    staleTime: 0,
    refetchInterval: 30_000,
  })
  useEffect(() => {
    document.title = 'Seguimiento de solicitud · SIGELAB'
  }, [])
  const link = `${window.location.origin}/seguimiento#${token}`
  const status = query.data?.status
  async function copyLink() {
    try {
      if (!navigator.clipboard) {
        linkInput.current?.focus()
        return
      }
      await navigator.clipboard.writeText(link)
      setCopiedToken(token)
    } catch {
      linkInput.current?.focus()
    }
  }
  return (
    <section className="narrow-page">
      <h1>{state?.submitted ? 'Solicitud recibida' : 'Seguimiento de solicitud'}</h1>
      {!valid || (query.isSuccess && !query.data) ? (
        <ErrorNotice title="Solicitud no encontrada">
          Abre el enlace privado completo que recibiste al enviar tu solicitud.
        </ErrorNotice>
      ) : query.isPending ? (
        <Loading label="Consultando el estado…" />
      ) : query.isError ? (
        <ErrorNotice title="No pudimos consultar tu solicitud">
          {userMessage(query.error)}
        </ErrorNotice>
      ) : (
        status && <p role="status">Estado · {statusLabels[status]}</p>
      )}
      {valid && (state?.submitted || status) && (
        <div className="panel access-panel form-stack">
          <div className="field">
            <label htmlFor="tracking-link">Enlace privado de seguimiento</label>
            <input
              id="tracking-link"
              type="text"
              readOnly
              ref={linkInput}
              value={link}
              onFocus={(event) => event.currentTarget.select()}
            />
            <p className="field-help">Guarda este enlace para volver a consultar tu solicitud.</p>
          </div>
          <button
            type="button"
            className="button button--secondary button--small"
            onClick={() => {
              void copyLink()
            }}
          >
            {copiedToken === token ? 'Enlace copiado' : 'Copiar enlace'}
          </button>
        </div>
      )}
      {valid && (status || query.isError) && (
        <button
          type="button"
          className="button button--secondary button--small"
          disabled={query.isFetching}
          onClick={() => {
            void query.refetch()
          }}
        >
          Actualizar estado
        </button>
      )}
      <Link className="button button--secondary" to="/objetos">
        Volver al catálogo
      </Link>
    </section>
  )
}

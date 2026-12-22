import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ErrorNotice, Loading } from '../../components/Feedback'
import { userMessage } from '../../lib/errors'
import { useAuth } from '../auth/AuthProvider'
import { listRecoveryRequests, REQUEST_PAGE_SIZE } from './api'
import { statusLabels } from './model'

const receivedDate = new Intl.DateTimeFormat('es-EC', {
  dateStyle: 'medium',
  timeZone: 'America/Guayaquil',
})

export function StaffRequestsPage() {
  const { session } = useAuth()
  const [page, setPage] = useState(0)
  const query = useQuery({
    queryKey: ['staff-recovery-requests', session?.user.id, page],
    queryFn: ({ signal }) => listRecoveryRequests(page, signal),
    refetchInterval: 30_000,
  })
  useEffect(() => {
    document.title = 'Solicitudes de recuperación · SIGELAB'
  }, [])
  return (
    <section className="narrow-page">
      <header className="catalog-toolbar">
        <h1>Solicitudes de recuperación</h1>
        <button
          type="button"
          className="button button--secondary button--small"
          disabled={query.isFetching}
          onClick={() => {
            void query.refetch()
          }}
        >
          Actualizar
        </button>
      </header>
      {query.isPending ? (
        <Loading label="Consultando solicitudes…" />
      ) : query.isError ? (
        <ErrorNotice title="No pudimos abrir las solicitudes">
          {userMessage(query.error)}
        </ErrorNotice>
      ) : query.data.count === 0 ? (
        <p>Por ahora no hay solicitudes de recuperación.</p>
      ) : (
        <>
          <ul className="recovery-list">
            {query.data.requests.map((request) => (
              <li key={request.id} className="panel recovery-list-item">
                <Link to={`/gestion/solicitudes/${request.id}`}>{request.description}</Link>
                <span>{statusLabels[request.status]}</span>
                <time dateTime={request.created_at}>
                  {receivedDate.format(new Date(request.created_at))}
                </time>
              </li>
            ))}
          </ul>
          {(page > 0 || query.data.count > REQUEST_PAGE_SIZE) && (
            <nav className="pagination" aria-label="Páginas de solicitudes">
              <button
                type="button"
                className="button button--secondary"
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
              >
                Anterior
              </button>
              <span>Página {page + 1}</span>
              <button
                type="button"
                className="button button--secondary"
                disabled={(page + 1) * REQUEST_PAGE_SIZE >= query.data.count}
                onClick={() => setPage(page + 1)}
              >
                Siguiente
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  )
}

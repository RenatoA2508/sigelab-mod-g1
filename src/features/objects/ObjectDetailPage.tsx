import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { z } from 'zod'
import { ErrorNotice, Loading } from '../../components/Feedback'
import { ObjectPhoto } from '../../components/ObjectPhoto'
import { userMessage } from '../../lib/errors'
import { availableObjectQuery } from './api'
import { displayDate } from './model'

export function ObjectUnavailable() {
  return (
    <section className="narrow-page">
      <h1>Este objeto ya no está disponible</h1>
      <Link className="button button--secondary" to="/objetos">
        Volver al catálogo
      </Link>
    </section>
  )
}

export function ObjectDetailPage() {
  const { id = '' } = useParams()
  const query = useQuery(availableObjectQuery(id))
  useEffect(() => {
    document.title = 'Detalle del hallazgo · SIGELAB'
  }, [])
  if (!z.uuid().safeParse(id).success) return <ObjectUnavailable />
  if (query.isPending) return <Loading label="Consultando el objeto…" />
  if (query.isError)
    return (
      <ErrorNotice title="No pudimos abrir el hallazgo">{userMessage(query.error)}</ErrorNotice>
    )
  const object = query.data
  if (!object) return <ObjectUnavailable />
  return (
    <section className="narrow-page">
      <Link className="text-button" to="/objetos">
        Volver al catálogo
      </Link>
      <h1>Detalle del hallazgo</h1>
      <article className="panel confirmation-record">
        <div>
          <span className="status-label">Disponible</span>
          <h2>{object.description}</h2>
          <dl>
            {object.found_location && (
              <div>
                <dt>Lugar del hallazgo</dt>
                <dd>{object.found_location}</dd>
              </div>
            )}
            <div>
              <dt>Fecha del hallazgo</dt>
              <dd>
                <time dateTime={object.found_on}>{displayDate(object.found_on)}</time>
              </dd>
            </div>
          </dl>
        </div>
        <ObjectPhoto
          className="confirmation-photo"
          src={object.photoUrl}
          alt="Fotografía del hallazgo"
        />
      </article>
      <Link className="button button--primary" to={`/objetos/${id}/recuperar`}>
        Solicitar recuperación
      </Link>
    </section>
  )
}

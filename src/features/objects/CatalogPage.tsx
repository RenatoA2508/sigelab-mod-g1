import { useEffect, useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CatalogView } from './CatalogView'
import { listAvailableObjects, type ObjectFilters } from './api'

const emptyFilters: ObjectFilters = { description: '', location: '' }

export function CatalogPage() {
  const [page, setPage] = useState(0)
  const [draft, setDraft] = useState(emptyFilters)
  const [filters, setFilters] = useState(emptyFilters)
  const query = useQuery({
    queryKey: ['available-objects', page, filters],
    queryFn: ({ signal }) => listAvailableObjects(page, signal, filters),
    refetchInterval: 240_000,
  })
  useEffect(() => {
    document.title = 'Objetos encontrados · SIGELAB'
  }, [])
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPage(0)
    setFilters({ description: draft.description.trim(), location: draft.location.trim() })
  }
  return (
    <CatalogView
      query={query}
      page={page}
      setPage={setPage}
      isFiltered={Boolean(filters.description || filters.location)}
      searchForm={
        <form className="catalog-search" onSubmit={search} aria-label="Buscar objetos">
          <div className="form-grid">
            <div className="field">
              <label htmlFor="search-description">Características</label>
              <input
                id="search-description"
                type="search"
                maxLength={200}
                value={draft.description}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="search-location">Lugar del hallazgo</label>
              <input
                id="search-location"
                type="search"
                maxLength={200}
                value={draft.location}
                onChange={(event) => setDraft({ ...draft, location: event.target.value })}
              />
            </div>
          </div>
          <div className="catalog-search-actions">
            <button className="button button--primary button--small" type="submit">
              Buscar
            </button>
            {(draft.description || draft.location || filters.description || filters.location) && (
              <button
                className="button button--secondary button--small"
                type="button"
                onClick={() => {
                  setDraft(emptyFilters)
                  setFilters(emptyFilters)
                  setPage(0)
                }}
              >
                Limpiar búsqueda
              </button>
            )}
          </div>
        </form>
      }
    />
  )
}

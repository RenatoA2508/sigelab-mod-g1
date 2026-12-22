import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import userEvent from '@testing-library/user-event'
import { CatalogPage } from './CatalogPage'
import { listAvailableObjects } from './api'
import { AppError } from '../../lib/errors'

vi.mock('./api', () => ({ listAvailableObjects: vi.fn(), PAGE_SIZE: 12 }))
function renderPage() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
describe('HU-02: estados del catálogo', () => {
  it('muestra el estado vacío con contador cero', async () => {
    vi.mocked(listAvailableObjects).mockResolvedValue({ objects: [], count: 0 })
    renderPage()
    expect(await screen.findByText('No hay objetos disponibles')).toBeVisible()
    expect(screen.getByText('0 OBJETOS DISPONIBLES')).toBeVisible()
  })
  it('muestra la información general del catálogo sin identidad del reportante', async () => {
    vi.mocked(listAvailableObjects).mockResolvedValue({
      objects: [
        {
          id: '1',
          description: 'Mochila negra',
          found_location: 'Laboratorio de Física 1',
          found_on: '2026-11-09',
          photo_path: 'photo.jpg',
          photoUrl: 'https://example.com/photo.jpg',
          status: 'available',
          created_at: '',
          updated_at: '',
        },
      ],
      count: 1,
    })
    renderPage()
    expect(await screen.findByRole('heading', { name: 'Mochila negra' })).toBeVisible()
    expect(screen.getByText('1 OBJETO DISPONIBLE')).toBeVisible()
    expect(screen.getByText('09/11/2026')).toBeVisible()
    expect(screen.queryByText('Juan Pérez')).not.toBeInTheDocument()
  })
  it('distingue un fallo del backend de un catálogo vacío', async () => {
    vi.mocked(listAvailableObjects).mockRejectedValue(new AppError('Servicio no disponible'))
    renderPage()
    expect(await screen.findByRole('alert')).toHaveTextContent('Servicio no disponible')
    expect(screen.queryByText('No hay objetos disponibles')).not.toBeInTheDocument()
  })
  it('envía los filtros al servidor y distingue una búsqueda sin coincidencias', async () => {
    vi.mocked(listAvailableObjects).mockResolvedValue({ objects: [], count: 0 })
    const user = userEvent.setup()
    renderPage()
    await user.type(screen.getByLabelText('Características'), ' Mochila ')
    await user.type(screen.getByLabelText('Lugar del hallazgo'), 'Pasillo')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))
    expect(await screen.findByText('No encontramos coincidencias')).toBeVisible()
    expect(listAvailableObjects).toHaveBeenLastCalledWith(0, expect.any(AbortSignal), {
      description: 'Mochila',
      location: 'Pasillo',
    })
    await user.click(screen.getByRole('button', { name: 'Limpiar búsqueda' }))
    expect(await screen.findByText('No hay objetos disponibles')).toBeVisible()
  })
})

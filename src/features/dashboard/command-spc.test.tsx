import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, test, vi } from 'vitest'
import { CommandSpc } from './command-spc'

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock('@/lib/supabase', () => ({ supabase: { rpc } }))
vi.mock('@/features/spc/control-chart', () => ({
  ControlChart: ({ data }: { data: unknown }) => <output>{JSON.stringify(data)}</output>,
}))

afterEach(() => { cleanup(); rpc.mockReset() })

test('does not ask for SPC data without a permitted project', () => {
  render(<MemoryRouter><CommandSpc en /></MemoryRouter>)
  expect(screen.getByText(/connected project with SPC access/)).toBeTruthy()
  expect(rpc).not.toHaveBeenCalled()
})

test('displays only the existing confirmed points and their server control limits', async () => {
  const project = '14c3a4a9-ad92-4e16-8b78-b805196a7544'
  const configuration = '94f9be62-2ea9-0932-0607-06b49dbf4850'
  const date = '2026-12-12T12:00:00+00:00'
  rpc.mockResolvedValueOnce({ data: { configs: [{ id: configuration, active: true, revision: 'Diameter', chart: 'I-MR', unit: 'mm' }] } })
    .mockResolvedValueOnce({ data: { groups: [
      { date, result: null }, { date, result: { point: { value: 12.1, limits: { lower: 11.9, upper: 12.2, center: 12 } } } },
    ] } })
  render(<MemoryRouter><CommandSpc project={project} en /></MemoryRouter>)
  expect((await screen.findByText(/"primary":12.1/, {}, { timeout: 5000 })).textContent).toContain('"lower":11.9')
  expect(rpc.mock.calls).toEqual([
    ['spc_atelier', { p_projet: project, p_configuration: null }],
    ['spc_atelier', { p_projet: project, p_configuration: configuration }],
  ])
})

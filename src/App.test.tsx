import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import App from './App'

afterEach(cleanup)

test('l’accueil présente les six Core Tools et permet de rejoindre leur liste', () => {
  render(<App />)

  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('CoreFlow 360')
  const link = screen.getByRole('link', { name: 'Voir les Core Tools' })
  const section = screen.getByRole('region', { name: 'Les six Core Tools' })

  expect(link.getAttribute('href')).toBe(`#${section.id}`)
  expect(within(section).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    'APQP', 'AMDEC', 'Plan de surveillance', 'MSA', 'SPC', 'PPAP',
  ])
})

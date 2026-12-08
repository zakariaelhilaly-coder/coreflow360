/// <reference types="node" />
// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('./ppap.css', import.meta.url), 'utf8')

function mediaRule(query: string) {
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return css.match(new RegExp(`@media \\(${escaped}\\) \\{([\\s\\S]*?)\\n\\}`, 'm'))?.[1] ?? ''
}

describe('PPAP responsive layout contracts', () => {
  it.each([390, 768, 1440])('defines the expected CSS rules at %i px', width => {
    expect(css).toContain('.ppap-shell { display: grid; gap: 18px; width: 100%; max-width: 100%; min-width: 0;')
    expect(css).toContain('overflow-x: clip')
    expect(css).toContain('.ppap-table-wrap { width: 100%; max-width: 100%; overflow-x: auto; }')

    if (width <= 480) {
      const mobile = mediaRule('max-width: 480px')
      expect(mobile).toContain('.ppap-element-grid { grid-template-columns: minmax(0, 1fr)')
      expect(mobile).toContain('.ppap-requirement-list article { grid-template-columns: 30px minmax(0, 1fr)')
    } else if (width >= 1120) {
      const wide = mediaRule('min-width: 1120px')
      expect(wide).toContain('.ppap-metrics { grid-template-columns: repeat(6, minmax(0, 1fr))')
    } else {
      expect(css).toContain('.ppap-dashboard-grid, .ppap-overview-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr))')
      expect(css).toContain('.ppap-metrics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr))')
    }
  })
})

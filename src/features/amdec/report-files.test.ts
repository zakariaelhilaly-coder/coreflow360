// @vitest-environment node
import { describe, expect, it } from 'vitest'
import ExcelJS from 'exceljs'
import { makePdf, makeWorkbook } from './report-files'

const rows = [['Q-NEXUS'], ['Périmètre', 'Corps de vanne'], [], ['Mode', 'NPR'], ['=1+1', 160]]

describe('AMDEC file exports', () => {
  it('writes a real XLSX with text cells, numeric scores and custom heading', async () => {
    const bytes = await makeWorkbook(rows, { title: 'Recette AMDEC' })
    expect([...bytes.subarray(0, 4)]).toEqual([80, 75, 3, 4])
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(Uint8Array.from(bytes).buffer)
    expect(workbook.worksheets[0].getCell('A1').value).toBe('Recette AMDEC')
    expect(workbook.worksheets[1].getCell('A2').value).toBe('=1+1')
    expect(workbook.worksheets[1].getCell('B2').value).toBe(160)
  })

  it('writes a real paginated PDF', async () => {
    const pdf = new TextDecoder().decode(await makePdf(rows))
    expect(pdf.startsWith('%PDF-')).toBe(true)
    expect(pdf).toContain('/Count 2')
  })
})

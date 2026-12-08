type Cell = string | number
export type ReportLayout = { title?: string; accent?: [number, number, number]; landscape?: boolean }

function sections(rows: Cell[][]) {
  const sections: Cell[][][] = [[]]
  for (const row of rows) {
    if (row.length === 0) sections.push([])
    else sections.at(-1)!.push(row)
  }
  return sections.filter(section => section.length)
}

export async function makeWorkbook(rows: Cell[][], layout: ReportLayout = {}) {
  const { default: ExcelJS } = await import('exceljs')
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Q-NEXUS'
  const rgb = (layout.accent ?? [31, 58, 95]).map(value => value.toString(16).padStart(2, '0')).join('')
  for (const [index, section] of sections(rows).entries()) {
    const heading = index === 0 ? [layout.title ?? section[0][0]] : section[0]
    const sheet = workbook.addWorksheet(index === 0 ? 'AMDEC' : String(heading[0]) + ' ' + index, {
      views: [{ state: 'frozen', ySplit: 1 }],
      pageSetup: { orientation: layout.landscape === false ? 'portrait' : 'landscape', fitToPage: true, fitToWidth: 1 },
    })
    sheet.addRow(heading)
    sheet.addRows(section.slice(1))
    sheet.eachRow((row,index)=>{
      row.height=index===1?24:20
      if(index>1&&index%2===0) row.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFF0F5F3'}}
    })
    const header = sheet.getRow(1)
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + rgb } }
    sheet.columns.forEach((column, position) => {
      column.width = Math.max(12, Math.min(46, ...section.map(row => String(row[position] ?? '').length + 3)))
      column.alignment = { vertical: 'top', wrapText: true }
    })
    if (index > 0) sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: heading.length } }
  }
  return new Uint8Array(await workbook.xlsx.writeBuffer())
}

export async function makePdf(rows: Cell[][], layout: ReportLayout = {}) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const document = new jsPDF({ format: 'a4', orientation: layout.landscape === false ? 'portrait' : 'landscape' })
  const [metadata, ...tables] = sections(rows)
  const title = layout.title ?? String(metadata[0][0])
  const color = layout.accent ?? [31, 58, 95]
  document.setProperties({ title, creator: 'Q-NEXUS' })
  document.setTextColor(...color)
  document.setFillColor(...color)
  document.rect(0,0,document.internal.pageSize.getWidth(),6,'F')
  document.setFontSize(17)
  document.text(title, 12, 17)
  autoTable(document, { body: metadata.slice(1).map(row => [String(row[0]), row.slice(1).join(' · ')]),
    startY: 23, margin: 12, styles: { fontSize: 10, overflow: 'linebreak' } })
  for (const section of tables) {
    document.addPage()
    autoTable(document, { head: [section[0].map(String)], body: section.slice(1).map(row => row.map(String)),
      margin: 12, headStyles: { fillColor: color }, styles: { fontSize: 8, overflow: 'linebreak', cellPadding: 2 } })
  }
  const total = document.getNumberOfPages()
  for (let page = 1; page <= total; page++) {
    document.setPage(page)
    document.setFontSize(8)
    document.setTextColor(...color)
    document.text('Q-NEXUS  /  ' + page + ' / ' + total, 12, document.internal.pageSize.getHeight() - 5)
  }
  return new Uint8Array(document.output('arraybuffer'))
}

export async function downloadReport(format: 'xlsx' | 'pdf', rows: Cell[][], layout?: ReportLayout) {
  const bytes = format === 'xlsx' ? await makeWorkbook(rows, layout) : await makePdf(rows, layout)
  const mime = format === 'xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/pdf'
  const url = URL.createObjectURL(new Blob([Uint8Array.from(bytes)], { type: mime }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'AMDEC-provisoire.' + format
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

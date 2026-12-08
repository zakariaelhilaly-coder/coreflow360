import type { Grid, Reference, StudyDetails, Version } from './model'
import { ratingFor } from './model'

export function reportRows(study: StudyDetails, version: Version, grids: Grid[], english: boolean, owners: Reference[] = []) {
  const c = version.content
  const rows: (string | number)[][] = [
    [english ? 'PROVISIONAL FMEA REPORT' : 'RAPPORT AMDEC PROVISOIRE'],
    [study.title, study.type, version.number, version.status],
    [english ? 'Scope' : 'Périmètre', c.scope],
    [english ? 'Objective' : 'Objectif', c.objective],
    [english ? 'Team' : 'Équipe', c.team],
    [],
    [english ? 'Function' : 'Fonction', 'Mode', english ? 'Effect' : 'Effet', 'Cause', 'S', 'O', 'D', 'NPR', 'AP',
      english ? 'Prevention' : 'Prévention', english ? 'Detection' : 'Détection'],
    ...c.risks.map(risk => {
      const result = ratingFor(risk.ratings, grids.find(grid => grid.id === risk.grid))
      return [c.functions.find(fn => fn.id === risk.fn)?.title ?? '', risk.mode, risk.effect, risk.cause,
        risk.ratings.s, risk.ratings.o, risk.ratings.d, result.rpn ?? '', result.ap ?? '—', risk.prevention, risk.detection]
    }),
    [],
    [english ? 'Action' : 'Action', english ? 'Owner' : 'Responsable', english ? 'Due' : 'Échéance',
      english ? 'Status' : 'Statut', english ? 'Evidence' : 'Preuve', 'S', 'O', 'D', 'NPR', 'AP'],
    ...c.actions.map(action => {
      const risk = c.risks.find(row => row.id === action.risk)
      const residual = action.residual && ratingFor(action.residual, grids.find(grid => grid.id === risk?.grid))
      return [action.description, owners.find(owner => owner.id === action.owner)?.label ?? action.owner, action.due, action.state, action.evidence,
        action.residual?.s ?? '', action.residual?.o ?? '', action.residual?.d ?? '', residual?.rpn ?? '', residual?.ap ?? '—']
    }),
  ]
  return rows
}

function xml(value: string) {
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

export function excelXml(rows: (string | number)[][]) {
  const body = rows.map(row => '<Row>' + row.map(value => {
    const type = typeof value === 'number' ? 'Number' : 'String'
    return '<Cell><Data ss:Type="' + type + '">' + xml(String(value)) + '</Data></Cell>'
  }).join('') + '</Row>').join('')
  return '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>' +
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">' +
    '<Worksheet ss:Name="AMDEC"><Table>' + body + '</Table></Worksheet></Workbook>'
}

export function downloadExcel(rows: (string | number)[][]) {
  const url = URL.createObjectURL(new Blob([excelXml(rows)], { type: 'application/xml;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'AMDEC-provisoire.xml'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

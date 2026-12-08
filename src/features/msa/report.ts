import type { Study } from './model'

export async function exportReport(format:'xlsx'|'pdf', study:Study,en?:boolean) {
  const l = (fr:string, english:string) => en ? english : fr
  const entries = [[l('Identifiant','Identifier'),study.id],[l('Méthode','Method'),study.methode],
    [l('Décision','Decision'),study.decision],['% R&R',String(study.pourcentage_rr ?? '')],['ndc',String(study.ndc ?? '')],
    [l('Échéance','Due date'),study.echeance ?? ''],[l('Restrictions','Restrictions'),study.restrictions ?? '']]
  if (format === 'pdf') {
    const { jsPDF } = await import('jspdf')
    const doc = new jsPDF()
    const { default: autoTable } = await import('jspdf-autotable')
    doc.setTextColor('#1F3A5F')
    doc.setFontSize(20)
    doc.text('Q-NEXUS | MSA', 14, 20)
    doc.setFontSize(10)
    doc.text(l('Synthèse de l’étude', 'Study summary'),14,29)
    autoTable(doc,{startY:35,body:entries,theme:'grid',styles:{overflow:'linebreak'}})
    doc.save(`q-nexus-msa-${study.id}.pdf`)
    return
  }
  const { Workbook } = await import('exceljs')
  const workbook = new Workbook()
  const summary = workbook.addWorksheet('Q-NEXUS MSA')
  summary.columns = [{width:24},{width:70}]
  summary.addRows(entries)
  const data = await workbook.xlsx.writeBuffer()
  const url = URL.createObjectURL(new Blob([data as ArrayBuffer],{ type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  const link = document.createElement('a')
  link.href=url
  link.download=`q-nexus-msa-${study.id}.xlsx`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url),1000)
}

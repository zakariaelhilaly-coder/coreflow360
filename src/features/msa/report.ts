import { z } from 'zod'
import type { Study } from './model'

const measured=z.number().nullable().optional()
const component=z.object({variance:measured,contributionPct:measured,studyVariationPct:measured,tolerancePct:measured})
const results=z.object({
  components:z.record(z.string(),component).optional(),ndc:measured,interactionP:measured,pooled:z.boolean().optional(),
  fleissKappa:measured,bias:measured,slope:measured,intercept:measured,center:measured,
  confidence95:z.array(z.number()).nullable().optional(),slopeConfidence95:z.array(z.number()).optional(),
  limits:z.array(z.number()).nullable().optional(),warnings:z.array(z.string()).optional(),
  reference:z.object({kappa:measured,agreement:measured,falsePositives:measured,falseNegatives:measured,
    labels:z.array(z.string()).optional(),confusion:z.array(z.array(z.number())).optional()}).nullable().optional(),
})
type Cell=string|number

export async function exportReport(format:'xlsx'|'pdf', study:Study, en?:boolean, raw?:unknown) {
  const l = (fr:string, english:string) => en ? english : fr
  const entries:Cell[][] = [[l('Identifiant','Identifier'),study.id],[l('Méthode','Method'),study.methode],
    [l('Décision','Decision'),study.decision],['% R&R',study.pourcentage_rr ?? ''],['ndc',study.ndc ?? ''],
    [l('Échéance','Due date'),study.echeance ?? ''],[l('Restrictions','Restrictions'),study.restrictions ?? '']]
  const data=results.safeParse(raw)
  const sections:{title:string;head:Cell[];body:Cell[][]}[]=[]
  if (data.success) {
    const r=data.data
    if (r.components) sections.push({title:l('Composantes de variation','Variance components'),
      head:[l('Composante','Component'),l('Variance','Variance'),l('Contribution %','Contribution %'),l('Variation étude %','Study variation %'),l('Tolérance %','Tolerance %')],
      body:Object.entries(r.components).map(([name,item])=>[name,item.variance??'',item.contributionPct??'',item.studyVariationPct??'',item.tolerancePct??''])})
    const indicators = [
      ['p interaction',r.interactionP],['κ Fleiss',r.fleissKappa],
      [l('Biais','Bias'),r.bias],[l('Pente','Slope'),r.slope],[l('Ordonnée','Intercept'),r.intercept],
      [l('Moyenne','Center'),r.center],['IC95',r.confidence95?.join(' – ')??r.slopeConfidence95?.join(' – ')],
      [l('Limites','Limits'),r.limits?.join(' – ')],['κ référence',r.reference?.kappa],
      [l('Accord avec référence','Reference agreement'),r.reference?.agreement==null?null:100*r.reference.agreement],
      [l('Faux positifs','False positives'),r.reference?.falsePositives],[l('Faux négatifs','False negatives'),r.reference?.falseNegatives],
    ].flatMap(([label,value])=>value==null?[]:[[label??'',value]])
    if (r.warnings?.length) indicators.push([l('Alertes','Warnings'),r.warnings.join(', ')])
    if (indicators.length) sections.push({title:l('Indicateurs','Indicators'),head:[l('Indicateur','Indicator'),l('Valeur','Value')],body:indicators})
    const labels=r.reference?.labels
    if (labels && r.reference?.confusion) sections.push({title:l('Matrice de confusion','Confusion matrix'),
      head:[l('Référence / observé','Reference / observed'),...labels],
      body:r.reference.confusion.map((row,i)=>[labels[i]??'',...row])})
  }
  const name=`q-nexus-msa-${study.id}`
  if (format === 'pdf') {
    const { jsPDF } = await import('jspdf')
    const doc = new jsPDF()
    const { default: autoTable } = await import('jspdf-autotable')
    doc.setTextColor('#1F3A5F')
    doc.setFontSize(20)
    doc.text('Q-NEXUS | MSA', 14, 20)
    doc.setFontSize(10)
    doc.text(l('Rapport statistique','Statistical report'),14,29)
    autoTable(doc,{startY:35,body:entries,theme:'grid',styles:{overflow:'linebreak'}})
    for (const section of sections) {
      doc.addPage()
      doc.text(section.title,14,17)
      const printable=(value:Cell)=>typeof value==='number' ? Number(value.toPrecision(6)).toString() : value
      autoTable(doc,{startY:23,head:[section.head.map(printable)],body:section.body.map(row=>row.map(printable)),
        theme:'grid',headStyles:{fillColor:[31,58,95]},styles:{overflow:'linebreak'},horizontalPageBreak:true})
    }
    doc.save(name+'.pdf')
    return
  }
  const { Workbook } = await import('exceljs')
  const workbook = new Workbook()
  const summary = workbook.addWorksheet('Q-NEXUS MSA')
  summary.columns = [{width:24},{width:70}]
  summary.addRows(entries)
  for (const section of sections) {
    const sheet=workbook.addWorksheet(section.title,{views:[{state:'frozen',ySplit:1}]})
    sheet.addRow(section.head)
    sheet.addRows(section.body)
    sheet.columns.forEach(column=>{column.width=24})
    sheet.getRow(1).eachCell(cell=>{
      cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF1F3A5F'}}
      cell.font={bold:true,color:{argb:'FFFFFFFF'}}
    })
  }
  const dataBuffer = await workbook.xlsx.writeBuffer()
  const url = URL.createObjectURL(new Blob([dataBuffer as ArrayBuffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))
  const link = document.createElement('a')
  link.href=url
  link.download=name+'.xlsx'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url),1000)
}

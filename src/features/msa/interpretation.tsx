import { z } from 'zod'

const variance = z.object({ variance:z.number().nonnegative() })
const statistics = z.object({
  components:z.object({ repeatability:variance,operator:variance,interaction:variance,gage:variance }),
  ndc:z.number().nullable(),
  interactionP:z.number().nullable().optional(),
  alpha:z.number().nullable().optional(),
  warnings:z.array(z.string()).optional(),
})

export function Interpretation({ data, en }: { data:unknown; en?:boolean }) {
  const analysis=statistics.safeParse(data)
  if (!analysis.success) return null
  const { components, ndc, interactionP, alpha, warnings }=analysis.data
  const l=(fr:string,english:string)=>en ? english : fr
  const fmt=(value:number)=>new Intl.NumberFormat(en ? 'en' : 'fr',{maximumSignificantDigits:4}).format(value)
  const rules=[]
  const gage=components.gage.variance
  if (gage>0) {
    const ev=100*components.repeatability.variance/gage
    const av=100*(components.operator.variance+components.interaction.variance)/gage
    if (ev>50) rules.push({
      name:l('Répétabilité majoritaire','Repeatability is the largest source'),
      value:`${fmt(ev)} %`, rule:l('Part de répétabilité dans la variance R&R > 50 %','Repeatability share of R&R variance > 50%'),
      action:l('Comparer la résolution aux écarts observés et contrôler le montage et la technique de mesure.',
        'Compare resolution with observed differences and review the fixture and measurement technique.'),
    })
    if (av>50) rules.push({
      name:l('Reproductibilité majoritaire','Reproducibility is the largest source'),
      value:`${fmt(av)} %`, rule:l('Part opérateur et interaction dans la variance R&R > 50 %','Operator plus interaction share of R&R variance > 50%'),
      action:l('Comparer les résultats par opérateur et revoir le mode opératoire.', 'Compare results by operator and review the work instruction.'),
    })
  }
  if (interactionP != null && alpha != null && interactionP<alpha) rules.push({
    name:l('Interaction opérateur–pièce détectée','Operator–part interaction detected'),
    value:`p = ${fmt(interactionP)}`,rule:`p < ${fmt(alpha)}`,
    action:l('Examiner les profils par pièce et opérateur pour repérer les écarts à expliquer.',
      'Review profiles by part and operator to locate differences that need explaining.'),
  })
  if (ndc != null && ndc<5) rules.push({
    name:l('Pouvoir de discrimination faible','Low discrimination'),
    value:`ndc = ${ndc}`, rule:l('Repère indicatif ndc < 5','Indicative screening threshold ndc < 5'),
    action:l('Vérifier la représentativité des pièces et comparer la résolution aux écarts utiles.',
      'Review part representativeness and compare resolution with differences of practical interest.'),
  })
  if (warnings?.includes('zero_total_variance')) rules.push({
    name:l('Variation totale non estimable','Total variation not estimable'),value:'0',rule:l('Variance totale nulle','Zero total variance'),
    action:l('Vérifier le plan et la résolution avant de conclure.','Review the design and resolution before drawing conclusions.'),
  })
  if (!rules.length) return null
  return <section><h3>{l('Interprétation des indicateurs','Indicator interpretation')}</h3>
    <ul className="msa-rules">{rules.map(rule=><li key={rule.name}>
      <strong>{rule.name} · {rule.value}</strong><p>{rule.rule}</p><p>{rule.action}</p>
    </li>)}</ul>
    <small>{l('Ces règles orientent l’analyse. Elles ne démontrent pas une cause et ne remplacent pas la décision approuvée.',
      'These rules guide the review. They establish neither a cause nor an approved decision.')}</small>
  </section>
}

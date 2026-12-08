import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Calculation } from '../../../packages/msa-engine'

type Point = { name: string; value: number | null }
const colors = ['#1f5279', '#007e75', '#6f4b8b', '#9b551a', '#305f33']

function Chart({ title, data, lines, limits }: {
  title: string; data: Point[] | Record<string, number | string | null>[]
  lines?: { key: string; label: string }[]; limits?: number[]
}) {
  const id = useId()
  const { t, i18n } = useTranslation()
  const formatter = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumFractionDigits: 5 })
  return <figure className="msa-chart" aria-labelledby={id}>
    <figcaption id={id}>{title}</figcaption>
    <ResponsiveContainer width="100%" height={220} minWidth={0}>
      {lines ? <LineChart data={data}>
        <CartesianGrid stroke="#e0e8ea" vertical={false} />
        <XAxis dataKey="name" minTickGap={24} tick={{ fontSize: 11 }} />
        <YAxis width={52} tick={{ fontSize: 11 }} domain={['auto', 'auto']} tickFormatter={formatter.format} />
        <Tooltip formatter={value => typeof value === 'number' ? formatter.format(value) : String(value)} />
        {lines.length > 1 && <Legend />}
        {limits?.map((limit, index) => <ReferenceLine key={index} y={limit} stroke={index === 1 ? '#527782' : '#a44928'}
          ifOverflow="extendDomain" strokeDasharray="5 4" />)}
        {lines.map((line, index) => <Line key={line.key} type="linear" dataKey={line.key} name={line.label}
          stroke={colors[index % colors.length]} strokeWidth={2} isAnimationActive={false} />)}
      </LineChart> : <BarChart data={data}>
        <CartesianGrid stroke="#e0e8ea" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 11 }} />
        <YAxis width={45} tick={{ fontSize: 11 }} /><Tooltip />
        <Bar dataKey="value" name={title} fill={colors[0]} isAnimationActive={false} />
      </BarChart>}
    </ResponsiveContainer>
    {limits && <p className="msa-limits">{t('msaLower')} {formatter.format(limits[0])} · {t('msaCenter')} {formatter.format(limits[1])} · {t('msaUpper')} {formatter.format(limits[2])}</p>}
  </figure>
}

export function Results({ calculation, heading, operators }: { calculation: Calculation; heading: string; operators: Record<string, string> }) {
  const { t, i18n } = useTranslation()
  const formatter = new Intl.NumberFormat(i18n.resolvedLanguage, { maximumSignificantDigits: 6 })
  const format = (value: number | null) => value === null ? t('msaUndefined') : formatter.format(value)
  const op = (value: string) => operators[value] ?? value
  const { result } = calculation
  return <section className="msa-results">
    <h3>{heading}</h3>
    <p>{t('msaEngine')} {calculation.engineVersion} · {calculation.parameters.parts} {t('msaPart').toLocaleLowerCase()} · {calculation.parameters.operators} {t('msaOperator').toLocaleLowerCase()} · {calculation.parameters.trials} {t('msaTrial').toLocaleLowerCase()}</p>
    {result.kind === 'variable' ? <>
      <dl className="msa-facts">
        <div><dt>{t('msaRR')}</dt><dd>{format(result.percentRR)} %</dd></div>
        <div><dt>{t('msaNdc')}</dt><dd>{format(result.ndc)}</dd></div>
        <div><dt>{t('msaTolerance')}</dt><dd>{format(result.percentTolerance)}{result.percentTolerance !== null && ' %'}</dd></div>
        <div><dt>{t('msaReproducibility')} · {t('msaVariance')}</dt><dd>{format(result.reproducibility)}</dd></div>
        <div><dt>{t('msaTotal')} · {t('msaVariance')}</dt><dd>{format(result.total)}</dd></div>
      </dl>
      <div className="msa-table"><table><caption>{t('msaContribution')}</caption><thead><tr>
        <th scope="col">{t('msaTerm')}</th><th scope="col">{t('msaVariance')}</th><th scope="col">%</th>
      </tr></thead><tbody>{result.contributions.map(row => <tr key={row.term}>
        <th scope="row">{t(`msa_${row.term}`)}</th><td>{format(result.variance[row.term as keyof typeof result.variance])}</td>
        <td>{format(row.percent)}</td>
      </tr>)}</tbody></table></div>
      {!!result.anova.length && <div className="msa-table"><table><caption>{t('msaAnovaTable')}</caption><thead><tr>
        <th scope="col">{t('msaTerm')}</th><th scope="col">{t('msaDf')}</th><th scope="col">{t('msaSs')}</th><th scope="col">{t('msaMs')}</th>
      </tr></thead><tbody>{result.anova.map(row => <tr key={row.term}>
        <th scope="row">{t(`msa_${row.term}`)}</th><td>{row.df}</td><td>{format(row.ss)}</td><td>{format(row.ms)}</td>
      </tr>)}</tbody></table></div>}
      <Chart title={t('msaContribution')} data={result.contributions.map(row => ({ name: t(`msa_${row.term}`), value: row.percent }))} />
      <Chart title={t('msaXChart')} data={result.cells.map(row => ({ name: `${row.part} · ${op(row.operator)}`, value: row.average }))}
        lines={[{ key: 'value', label: t('msaXChart') }]} limits={result.limits.x} />
      <Chart title={t('msaRChart')} data={result.cells.map(row => ({ name: `${row.part} · ${op(row.operator)}`, value: row.range }))}
        lines={[{ key: 'value', label: t('msaRChart') }]} limits={result.limits.r} />
      <Chart title={t('msaByPart')} data={result.partMeans} />
      <Chart title={t('msaByOperator')} data={result.operatorMeans.map(row => ({ ...row, name: op(row.name) }))} />
      <Chart title={t('msaInteraction')} data={result.partMeans.map(part => Object.fromEntries([
        ['name', part.name], ...result.cells.filter(row => row.part === part.name).map(row => [`operator-${row.operator}`, row.average]),
      ]))} lines={result.operatorMeans.map(row => ({ key: `operator-${row.name}`, label: op(row.name) }))} />
    </> : <>
      <p>{t('msaMissingReferences')} · {result.missingReferences}</p>
      <div className="msa-table"><table><caption>{t('msaAgreement')}</caption><thead><tr>
        <th scope="col">{t('msaTerm')}</th><th scope="col">{t('msaOperator')}</th><th scope="col">{t('msaSamples')}</th>
        <th scope="col">%</th><th scope="col">{t('msaKappa')}</th>
      </tr></thead><tbody>{result.agreement.map(row => <tr key={`${row.term}:${row.operator}`}>
        <th scope="row">{t(`msa_${row.term}`)}</th><td>{row.operator ? op(row.operator) : t('msaAllOperators')}</td>
        <td>{row.samples}</td><td>{format(row.percent)}</td><td>{format(row.kappa)}</td>
      </tr>)}</tbody></table></div>
      <Chart title={t('msaAgreement')} data={result.agreement.map(row => ({
        name: [t(`msa_${row.term}`), row.operator && op(row.operator)].filter(Boolean).join(' · '), value: row.percent,
      }))} />
      <Chart title={t('msaCategoryCounts')} data={result.categoryCounts.map(row => ({ name: row.name, value: row.count }))} />
    </>}
  </section>
}

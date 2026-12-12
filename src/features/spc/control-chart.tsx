import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export function ControlChart({ data, secondary, label, seriesLabels }: {
  data: { index: number; primary?: number; lower?: number; upper?: number; center?: number; dispersion?: number; dLower?: number; dUpper?: number; dCenter?: number }[]
  secondary?: boolean
  label: string
  seriesLabels?: { upper: string; lower: string; center: string; point: string }
}) {
  const limits = secondary ? ['dUpper', 'dLower', 'dCenter'] as const : ['upper', 'lower', 'center'] as const
  const limitNames = [seriesLabels?.upper, seriesLabels?.lower, seriesLabels?.center]
  const limitColor = (index: number) => index === 2 ? 'var(--qn-accent, #447C9D)' : 'var(--qn-brand-red, #E43744)'
  return <div className="spc-chart" role="img" aria-label={label}>
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 12, right: 18, bottom: 4, left: 0 }}>
        <CartesianGrid stroke="#e3ebeb" vertical={false} />
        <XAxis dataKey="index" tick={{ fontSize: 11 }} />
        <YAxis domain={['auto', 'auto']} tick={{ fontSize: 11 }} tickFormatter={value => Number(value).toFixed(3)} width={58} />
        <Tooltip formatter={value => Number(value).toFixed(5)} />
        {limits.map((key, index) =>
          <Line key={key} dataKey={key} name={limitNames[index]} stroke={limitColor(index)} dot={false} strokeDasharray="5 4" isAnimationActive={false} />)}
        {seriesLabels && data.length === 1 && limits.map((key, index) => data[0][key] !== undefined &&
          <ReferenceLine key={key} y={data[0][key]} stroke={limitColor(index)} strokeDasharray="5 4" />)}
        <Line dataKey={secondary ? 'dispersion' : 'primary'} name={seriesLabels?.point} stroke="var(--qn-ink, #1F345A)" strokeWidth={2} dot={{ r: 2 }} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  </div>
}

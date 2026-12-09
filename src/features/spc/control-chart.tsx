import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export function ControlChart({ data, secondary, label }: {
  data: { index: number; primary?: number; lower?: number; upper?: number; center?: number; dispersion?: number; dLower?: number; dUpper?: number; dCenter?: number }[]
  secondary?: boolean
  label: string
}) {
  return <div className="spc-chart" role="img" aria-label={label}>
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 12, right: 18, bottom: 4, left: 0 }}>
        <CartesianGrid stroke="#e3ebeb" vertical={false} />
        <XAxis dataKey="index" tick={{ fontSize: 11 }} />
        <YAxis domain={['auto', 'auto']} tick={{ fontSize: 11 }} tickFormatter={value => Number(value).toFixed(3)} width={58} />
        <Tooltip formatter={value => Number(value).toFixed(5)} />
        {[secondary ? 'dUpper' : 'upper', secondary ? 'dLower' : 'lower', secondary ? 'dCenter' : 'center'].map((key, index) =>
          <Line key={key} dataKey={key} stroke={index === 2 ? '#4F7EA1' : '#E63946'} dot={false} strokeDasharray="5 4" isAnimationActive={false} />)}
        <Line dataKey={secondary ? 'dispersion' : 'primary'} stroke="#1F3A5F" strokeWidth={2} dot={{ r: 2 }} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  </div>
}

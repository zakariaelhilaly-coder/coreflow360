import { lazy, Suspense, useEffect, useState } from 'react'
import { Activity, ChartNoAxesCombined } from 'lucide-react'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import { supabase } from '@/lib/supabase'
import { navigation } from '@/layouts/workspace-navigation'

const ControlChart = lazy(() => import('@/features/spc/control-chart').then(module => ({ default: module.ControlChart })))

const configurations = z.object({ configs: z.array(z.object({
  id: z.guid(), revision: z.string(), chart: z.string(), active: z.boolean(), unit: z.string().nullable(),
})) })
const samples = z.object({ groups: z.array(z.object({
  date: z.iso.datetime({ offset: true }),
  result: z.object({ point: z.object({
    value: z.number(),
    limits: z.object({ lower: z.number(), upper: z.number(), center: z.number() }),
  }).optional() }).nullable(),
})) })

function useSpcData<T>(project: string, configuration: string | null, schema: z.ZodType<T>) {
  const [value, setValue] = useState<T | null>()
  useEffect(() => {
    if (!supabase) return
    let active = true
    void (async () => {
      try {
        const response = await supabase.rpc('spc_atelier', { p_projet: project, p_configuration: configuration })
        const parsed = schema.safeParse(response.data)
        if (active) setValue(!response.error && parsed.success ? parsed.data : null)
      } catch {
        if (active) setValue(null)
      }
    })()
    return () => { active = false }
  }, [project, configuration, schema])
  return supabase ? value : null
}

export function CommandSpc({ project, en }: { project?: string; en: boolean }) {
  return <section className="qn-card cc-spc">
    <div className="cc-section">
      <h2><ChartNoAxesCombined size={19} aria-hidden="true" /> {en ? 'SPC · Process monitoring' : 'SPC · Suivi du processus'}</h2>
      {project && <Link to={navigation.spc.path}>{en ? 'Open SPC' : 'Ouvrir SPC'}</Link>}
    </div>
    {project && supabase ? <SpcSelection project={project} en={en} /> : <ChartEmpty>
      {en ? 'Confirmed measurements appear here in a connected project with SPC access.'
        : 'Les mesures confirmées s’affichent ici dans un projet connecté avec un accès SPC.'}
    </ChartEmpty>}
  </section>
}

function SpcSelection({ project, en }: { project: string; en: boolean }) {
  const data = useSpcData(project, null, configurations)
  const [selected, setSelected] = useState('')
  const current = data?.configs.find(item => item.id === selected) ?? data?.configs.find(item => item.active) ?? data?.configs[0]
  if (data === undefined) return <p role="status" className="qn-empty">{en ? 'Loading SPC configurations…' : 'Chargement des configurations SPC…'}</p>
  if (data === null) return <p role="alert" className="qn-empty">{en ? 'SPC data is unavailable.' : 'Les données SPC sont indisponibles.'}</p>
  if (!current) return <ChartEmpty>{en ? 'No visible SPC configurations in this project.' : 'Aucune configuration SPC visible dans ce projet.'}</ChartEmpty>
  return <>
    <label className="cc-spc-select">{en ? 'Characteristic and chart' : 'Caractéristique et carte'}
      <select value={current.id} onChange={event => setSelected(event.target.value)}>
        {data.configs.map(config => <option key={config.id} value={config.id}>{config.revision} · {config.chart}
          {config.active ? '' : ' · Inactive'}</option>)}
      </select>
    </label>
    <SpcSeries key={current.id} project={project} configuration={current.id} unit={current.unit} en={en} />
  </>
}

function SpcSeries({ project, configuration, unit, en }: {
  project: string; configuration: string; unit: string | null; en: boolean;
}) {
  const data = useSpcData(project, configuration, samples)
  if (data === undefined) return <p role="status" className="qn-empty">{en ? 'Loading confirmed measurements…' : 'Chargement des mesures confirmées…'}</p>
  if (data === null) return <p role="alert" className="qn-empty">{en ? 'Measurements are unavailable.' : 'Les mesures sont indisponibles.'}</p>
  const groups = data.groups.flatMap(group => group.result?.point ? [{ date: group.date, point: group.result.point }] : []).slice(-30)
  const points = groups.map(({ point }, index) => ({ index: index + 1, primary: point.value, ...point.limits }))
  if (!points.length) return <ChartEmpty>{en ? 'No confirmed chart points for this configuration.' : 'Aucun point de carte confirmé pour cette configuration.'}</ChartEmpty>
  const latest = groups.at(-1)!
  return <>
    <Suspense fallback={<p role="status" className="qn-empty">{en ? 'Loading chart…' : 'Chargement de la carte…'}</p>}>
      <ControlChart data={points} seriesLabels={en
        ? { point: 'Confirmed point', upper: 'Upper control limit', center: 'Center line', lower: 'Lower control limit' }
        : { point: 'Point confirmé', upper: 'Limite supérieure', center: 'Ligne centrale', lower: 'Limite inférieure' }}
        label={en ? 'Confirmed control-chart values, center line and control limits' : 'Points confirmés, ligne centrale et limites de contrôle'} />
    </Suspense>
    <ul className="cc-chart-legend">
      <li>{en ? 'Confirmed point' : 'Point confirmé'}</li>
      <li>{en ? 'Center line' : 'Ligne centrale'}</li>
      <li>{en ? 'Control limits' : 'Limites de contrôle'}</li>
    </ul>
    <p className="cc-foot">{en ? 'Latest point' : 'Dernier point'} · {new Intl.NumberFormat(en ? 'en-GB' : 'fr-FR', { maximumFractionDigits: 5 }).format(latest.point.value)}
      {unit ? ' ' + unit : ''} · <time dateTime={latest.date}>{new Intl.DateTimeFormat(en ? 'en-GB' : 'fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(latest.date))}</time></p>
  </>
}

function ChartEmpty({ children }: { children: string }) {
  return <div className="cc-chart-empty"><Activity size={25} aria-hidden="true" /><p>{children}</p></div>
}

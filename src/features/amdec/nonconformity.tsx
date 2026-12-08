import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { supabase } from '@/lib/supabase'

const optionsSchema = z.object({
  risks: z.array(z.object({ id: z.guid(), label: z.string() })),
  stations: z.array(z.object({ id: z.guid(), label: z.string() })),
})

export function Nonconformity({ version, refresh }: { version: string; refresh: () => Promise<void> }) {
  const { i18n } = useTranslation()
  const en = i18n.language === 'en'
  const [options, setOptions] = useState<z.infer<typeof optionsSchema>>()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    void supabase!.rpc('amdec_ecart_options', { p_version: version }).abortSignal(controller.signal).then(({ data, error }) => {
      if (controller.signal.aborted) return
      const parsed = optionsSchema.safeParse(data)
      if (error || !parsed.success) setFailed(true)
      else setOptions(parsed.data)
    })
    return () => controller.abort()
  }, [version])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const values = new FormData(form)
    setBusy(true); setFailed(false)
    try {
      const result = await supabase!.rpc('amdec_ecart_creer', { p_version: version,
        p_risque: z.guid().parse(values.get('risk')), p_poste: z.guid().parse(values.get('station')),
        p_description: z.string().trim().min(1).max(4000).parse(values.get('description')) })
      if (result.error) throw result.error
      form.reset()
      await refresh()
    } catch { setFailed(true) }
    finally { setBusy(false) }
  }

  return <div className="am-rule">
    {failed && <p role="alert">{en ? 'Nonconformity unavailable.' : 'Non-conformité indisponible.'}</p>}
    {!!options?.risks.length && !!options.stations.length && <form onSubmit={submit}>
      <h3>{en ? 'Report a nonconformity' : 'Déclarer une non-conformité'}</h3>
      <div className="am-grid"><label>{en ? 'Risk' : 'Risque'}<select name="risk">
        {options.risks.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        <label>{en ? 'Station' : 'Poste'}<select name="station">
          {options.stations.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        <label>Description<textarea name="description" maxLength={4000} required /></label></div>
      <div className="am-actions"><button disabled={busy}>{en ? 'Record finding' : 'Enregistrer l’écart'}</button></div>
    </form>}
  </div>
}

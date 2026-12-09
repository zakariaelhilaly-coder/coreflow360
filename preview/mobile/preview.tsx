import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Brand, LanguageControl } from '@/features/auth/auth-layout'
import { Workshop } from '@/features/atelier/workshop'
import { dexieStore } from '@/offline/dexie/store'
import { payloadFingerprint } from '@/offline/local-store/vault'
import type { Permit, Scope } from '@/offline/sync/contracts'
import type { Transport } from '@/offline/sync/queue'
import { engineVersion } from '../../packages/spc-engine/index.ts'
import '@/i18n'
import '@/index.css'
import '@/components/workspace/design.css'
import '@/features/admin/workspace.css'

const id = (suffix: number) => '12000000-0000-4000-8000-' + String(suffix).padStart(12, '0')
const scope: Scope = { actor: id(1), company: id(2), site: id(3), project: id(4) }
const configuration = id(5)
const line = id(6)
const order = id(7)
const instrument = id(8)
const station = id(9)
const confirmed = new Map<string, string>()
const transport: Transport = {
  async authorize() { return 'allowed' },
  async confirm(payload) {
    const hash = await payloadFingerprint(payload)
    const old = confirmed.get(payload.syncId)
    if (old && old !== hash) return { state: 'conflict' }
    confirmed.set(payload.syncId, hash)
    return { state: 'confirmed' }
  },
}
const openStore = async () => dexieStore('qnexus-mobile-fiction-v1')
const load = async (_scope: Scope, config: string | null) => ({
  configs: [{ id: configuration, revision: 'e-Drive · Alésage du rotor', chart: 'Xbar-R', active: true, station }],
  lines: config === configuration ? [{ id: line, label: 'MIC-105', method: 'Micromètre', instrument,
    reaction: 'Isoler le lot et avertir la qualité.' }] : [],
  orders: [{ id: order, code: 'OF-318' }],
})

export function Preview() {
  const { i18n } = useTranslation()
  const en = i18n.language?.startsWith('en')
  const [online, setOnline] = useState(true)
  const [scenario, setScenario] = useState('accepted')
  const prepare = async (): Promise<Permit> => {
    const now = Date.now()
    return {
      scope, configuration, revision: id(10), instrument, line, order, station, planVersion: id(11),
      instrumentCode: 'MIC-105', characteristic: 'CC-042 · Alésage du rotor', method: 'Micromètre', domain: 'e-Drive · rotor',
      reaction: en ? 'Contain the lot and notify quality.' : 'Isoler le lot et informer la qualité.',
      evaluatedAt: new Date(now).toISOString(), chart: 'Xbar-R', engine: engineVersion, size: 3, unit: 'mm',
      frequency: en ? 'Every lot' : 'Chaque lot', rules: ['N1'],
      reference: { chart: 'Xbar-R', version: engineVersion, size: 3,
        primary: { center: 12, lower: 11.98, upper: 12.015 } },
      qualification: { status: scenario === 'unknown' ? 'preuve_insuffisante' : scenario === 'expired' ? 'expire' : 'accepte',
        reason: 'fixture', calibration: id(12), study: id(13), version: id(14), restrictions: null,
        calibrationExpiresAt: new Date(now + (scenario === 'expired' ? -1 : 3600_000)).toISOString(),
        studyExpiresAt: new Date(now + 86_400_000).toISOString() },
    }
  }
  return <main className="qn workspace mobile-demo">
    <header className="mobile-status"><Brand /><LanguageControl /></header>
    <h1>{en ? 'e-Drive shop floor' : 'Atelier e-Drive'}</h1>
    <div className="mobile-status">
      <button type="button" className="qn-button" onClick={() => setOnline(value => !value)}>
        {online ? (en ? 'Simulate disconnection' : 'Simuler la coupure') : (en ? 'Restore network' : 'Rétablir le réseau')}
      </button>
      <select aria-label={en ? 'Fixture qualification' : 'Qualification fictive'} value={scenario} onChange={event => setScenario(event.target.value)}>
        <option value="accepted">{en ? 'Accepted' : 'Acceptée'}</option>
        <option value="expired">{en ? 'Expired' : 'Expirée'}</option>
        <option value="unknown">{en ? 'Missing evidence' : 'Preuve insuffisante'}</option>
      </select>
    </div>
    <Workshop scope={scope} online={online} transport={transport} load={load} prepare={prepare} openStore={openStore} demo />
  </main>
}

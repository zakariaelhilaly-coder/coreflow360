import { describe, expect, test } from 'vitest'
import type { StationControl } from './control-plan-model'
import { acknowledgeReminder, announceDue, reminderKey, updateStation } from './control-plan-reminders'

const start = Date.parse('2026-12-08T08:00:00Z')
const minute = 60_000
const row: StationControl = {
  id: 'version-1', line: 'line-1', label: 'Plan atelier', number: 1, effective: new Date(start).toISOString(),
  station: 'station-1', operation: 'Tournage', characteristic: 'Diamètre', instrument: 'Micromètre',
  method: 'Mesure', sampling: 2, frequency: 'Horaire', reminder: 10, reaction: 'Isoler', qualification: 'qualified',
}

describe('rappels du poste', () => {
  test('calcule la prochaine échéance, signale le retard une fois et préserve le résultat au redémarrage', () => {
    const key = reminderKey(row)
    const downloaded = updateStation(undefined, 'Poste A', [row], start, start + 22 * minute)
    expect(downloaded.current.reminders[key]).toEqual({ due: start + 30 * minute, announced: false })
    expect(announceDue(downloaded, start + 30 * minute - 1).due).toEqual([])
    const alerted = announceDue(downloaded, start + 30 * minute)
    expect(alerted.due).toEqual([row])
    const restored = JSON.parse(JSON.stringify(alerted.entry))
    expect(announceDue(restored, start + 50 * minute).due).toEqual([])
    const acknowledged = acknowledgeReminder(restored, key, start + 51 * minute)
    expect(acknowledged.current.reminders[key]).toEqual({ due: start + 60 * minute, announced: false })
  })

  test('le rafraîchissement de la même version conserve le rappel et une réponse plus ancienne est ignorée', () => {
    const downloaded = updateStation(undefined, 'Poste A', [row], start, start)
    const alerted = announceDue(downloaded, start + 11 * minute).entry
    const refreshed = updateStation(alerted, 'Poste A', [{ ...row, qualification: 'expired' }],
      start + 12 * minute, start + 12 * minute)
    expect(refreshed.current.reminders).toEqual(alerted.current.reminders)
    expect(refreshed.history).toHaveLength(0)
    expect(updateStation(refreshed, 'Poste A', [], start + minute, start + 13 * minute)).toBe(refreshed)
  })

  test('archive la version remplacée et désactive ses anciennes échéances', () => {
    const downloaded = updateStation(undefined, 'Poste A', [row], start, start)
    const second = { ...row, id: 'version-2', line: 'line-2', reminder: null }
    const replaced = updateStation(downloaded, 'Poste A', [second], start + minute, start + minute)
    expect(replaced.history).toEqual([{ syncedAt: start, controls: [row] }])
    expect(replaced.current.reminders).toEqual({})
    expect(announceDue(replaced, start + 30 * minute).due).toEqual([])
    const empty = updateStation(replaced, 'Poste A', [], start + 2 * minute, start + 2 * minute)
    expect(empty.current.controls).toEqual([])
    expect(empty.history.map(archive => archive.controls[0].id)).toEqual(['version-2', 'version-1'])
  })
})

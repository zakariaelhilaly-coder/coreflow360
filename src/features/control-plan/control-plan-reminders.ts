import type { StationControl } from './control-plan-model'

const minute = 60_000
export type Reminder = { due: number; announced: boolean }
export type StationSnapshot = {
  requestedAt: number
  syncedAt: number
  controls: StationControl[]
  reminders: Record<string, Reminder>
}
export type StationArchive = Omit<StationSnapshot, 'reminders' | 'requestedAt'>
export type StationEntry = { label: string; current: StationSnapshot; history: StationArchive[] }

export function reminderKey(control: StationControl) {
  return JSON.stringify([control.id, control.line, control.effective, control.reminder])
}

function nextDue(control: StationControl, now: number) {
  const interval = (control.reminder ?? 0) * minute
  const effective = Date.parse(control.effective)
  if (interval <= 0 || !Number.isFinite(effective)) return undefined
  return effective + Math.max(1, Math.floor((now - effective) / interval) + 1) * interval
}

function revisions(controls: StationControl[]) {
  return JSON.stringify([...new Set(controls.map(control => control.id))].sort())
}

export function updateStation(
  previous: StationEntry | undefined, label: string, controls: StationControl[], requestedAt: number, syncedAt: number,
): StationEntry {
  if (previous && previous.current.requestedAt > requestedAt) return previous
  const reminders: StationSnapshot['reminders'] = {}
  for (const control of controls) {
    const due = nextDue(control, syncedAt)
    if (due !== undefined) {
      const key = reminderKey(control)
      reminders[key] = previous?.current.reminders[key] ?? { due, announced: false }
    }
  }
  const history = [...(previous?.history ?? [])]
  if (previous?.current.controls.length && revisions(previous.current.controls) !== revisions(controls)) {
    history.unshift({ syncedAt: previous.current.syncedAt, controls: previous.current.controls })
  }
  return { label, current: { requestedAt, syncedAt, controls, reminders }, history }
}

export function announceDue(entry: StationEntry, now: number) {
  const due = entry.current.controls.filter(control => {
    const reminder = entry.current.reminders[reminderKey(control)]
    return reminder && reminder.due <= now && !reminder.announced
  })
  const reminders = { ...entry.current.reminders }
  for (const control of due) {
    const key = reminderKey(control)
    reminders[key] = { ...reminders[key], announced: true }
  }
  return { due, entry: due.length ? { ...entry, current: { ...entry.current, reminders } } : entry }
}

export function acknowledgeReminder(entry: StationEntry, key: string, now: number): StationEntry {
  const reminder = entry.current.reminders[key]
  const control = entry.current.controls.find(item => reminderKey(item) === key)
  if (!control || !reminder || reminder.due > now) return entry
  const due = nextDue(control, now)
  if (due === undefined) return entry
  return { ...entry, current: { ...entry.current, reminders: { ...entry.current.reminders, [key]: { due, announced: false } } } }
}

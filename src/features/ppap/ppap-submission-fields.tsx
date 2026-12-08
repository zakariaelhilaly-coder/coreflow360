import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Card, CardContent } from '@/components/ui/card'

export type DraftField = { label: string; kind?: 'date' | 'long' }

export function SubmissionPanel({ title, children }: { title: string; children: ReactNode }) {
  return <Card className="ppap-panel"><CardContent>
    <h3 className="ppap-submission-section-title">{title}</h3>
    {children}
  </CardContent></Card>
}

export function DraftFields({ fields, values, onChange }: {
  fields: readonly DraftField[]
  values: Record<string, string>
  onChange?: (field: string, value: string) => void
}) {
  const { t } = useTranslation()
  return fields.map(({ label, kind }) => {
    const value = values[label] ?? ''
    return <label key={label} className={kind === 'long' ? 'ppap-form-wide' : undefined}>
      {t(label)}
      {kind === 'long'
        ? <textarea rows={3} value={value} readOnly={!onChange} onChange={event => onChange?.(label, event.target.value)} />
        : <input type={kind ?? 'text'} value={value} readOnly={!onChange} onChange={event => onChange?.(label, event.target.value)} />}
    </label>
  })
}

export function SubmissionValues({ entries }: { entries: readonly (readonly [string, string | null | undefined])[] }) {
  const { t } = useTranslation()
  return <dl className="ppap-definition-list">{entries.map(([label, value]) =>
    <div key={label}><dt>{t(label)}</dt><dd>{value?.trim() || t('ppapDraftNoValue')}</dd></div>,
  )}</dl>
}

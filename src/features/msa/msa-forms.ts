import type { useTranslation } from 'react-i18next'

export const field = (form: FormData, key: string) => String(form.get(key) ?? '').trim()
export const timestamp = (value: string) => new Date(value).toISOString()
export type RunMsaAction = (action: () => Promise<unknown>, refresh?: boolean) => void

export function displayError(error: unknown, t: ReturnType<typeof useTranslation>['t']) {
  const code = error instanceof Error ? error.message : ''
  return /^[A-Za-z_]+$/.test(code) ? t(`msa_${code}`, { defaultValue: t('msaUnavailable') }) : t('msaUnavailable')
}

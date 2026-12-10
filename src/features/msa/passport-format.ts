import { z } from 'zod'

export const passportPrefix = 'QNX-MSA:'
const uuid = z.uuid()

export function parseInstrumentPassport(text: string): string | null {
  const value = text.trim()
  if (value.length !== passportPrefix.length + 36 || !value.startsWith(passportPrefix)) return null
  const match = uuid.safeParse(value.slice(passportPrefix.length))
  return match.success ? match.data.toLowerCase() : null
}

export function identifiesInstrument(input: string, target: { id: string; code: string }) {
  const value = input.trim()
  const id = parseInstrumentPassport(value)
  return id ? id === target.id.toLowerCase()
    : /^[\p{L}\p{N}_ .-]{1,64}$/u.test(value) && value.toUpperCase() === target.code.trim().toUpperCase()
}

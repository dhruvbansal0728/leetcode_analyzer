export const defaults = { n: '10,000', m: '', cases: '1', seconds: '1', rate: '100' }
export type Fields = typeof defaults
export type Settings = { n: number; m?: number; cases: number; seconds?: number; rate?: number }

export function positive(input: string, integer = false) {
  const raw = input.trim()
  if (raw.length > 48) throw Error('Number too long.')
  const decimal = /^(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i
  const power = /^(?:(\d+(?:\.\d+)?)\s*[*×]\s*)?10\s*\^\s*([+-]?\d+)$/.exec(raw)
  const value = power
    ? Number(power[1] ?? 1) * 10 ** Number(power[2])
    : decimal.test(raw)
      ? Number(raw.replaceAll(',', ''))
      : NaN
  if (!(value > 0 && value <= Number.MAX_SAFE_INTEGER) || (integer && !Number.isSafeInteger(value))) {
    throw Error(integer ? 'Use a positive whole number.' : 'Use a positive number.')
  }
  return value
}

export function validate(fields: Fields) {
  const errors: Partial<Record<keyof Fields, string>> = {}
  const values: Partial<Settings> = {}
  for (const key of Object.keys(defaults) as (keyof Fields)[]) {
    if (!fields[key].trim() && key !== 'cases' && key !== 'n') continue
    try {
      values[key] = positive(fields[key], !['seconds', 'rate'].includes(key))
    } catch (e) {
      errors[key] = (e as Error).message
    }
  }
  return { errors, settings: Object.keys(errors).length ? undefined : (values as Settings) }
}

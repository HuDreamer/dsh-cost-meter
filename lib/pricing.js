/**
 * DeepSeek price cards and the priced client view for dsh-cost-meter.
 *
 * Prices are CNY per one million tokens. The built-in DeepSeek cards and the
 * peak / off-peak calendar (including the 2026 and 2027 Beijing holidays) are
 * adapted from dsh-token-bill by leecisen (MIT, see LICENSE). This module is
 * pure: it has no Harness imports and can be tested with plain Node.
 */

/** Date the built-in DeepSeek prices were last checked. */
export const PRICES_AS_OF = '2026-11-08'

const RATE_FIELDS = Object.freeze(['input', 'cacheRead', 'cacheWrite', 'output'])
const TOKEN_FIELDS = Object.freeze(['input', 'cacheRead', 'cacheWrite', 'output', 'reasoning'])
const SLOTS = Object.freeze(['peak', 'offPeak'])
const PER_MILLION = 1_000_000

/** One rate card: CNY per million tokens. */
function card(input, cacheRead, output, cacheWrite = input) {
  return Object.freeze({ input, cacheRead, cacheWrite, output })
}

/** Built-in DeepSeek prices; off-peak is half of peak. */
export const BUILTIN_PRICES = Object.freeze({
  'deepseek-flash': Object.freeze({
    peak: card(2, 0.04, 8),
    offPeak: card(1, 0.02, 4),
  }),
  'deepseek-v4-pro': Object.freeze({
    peak: card(9, 0.3, 27),
    offPeak: card(4.5, 0.15, 13.5),
  }),
})

// Keys are canonical model spellings (lower case, dots written as dashes).
const MODEL_ALIASES = Object.freeze({
  'deepseek-v4-flash': 'deepseek-flash',
  'deepseek-v4-flash-vision-exp': 'deepseek-flash',
  'deepseek-v4-1-flash': 'deepseek-flash',
  'deepseek-v4-pro-0813': 'deepseek-v4-pro',
})

/**
 * Days off under the State Council's holiday notices for 2026 (2025-11-04)
 * and 2027 (2026-11-05), as Beijing dates. Weekends are off-peak anyway;
 * make-up workdays on weekends stay off-peak, because DeepSeek's rule counts
 * every weekend as off-peak.
 */
export const CN_HOLIDAYS = Object.freeze([
  // 2026 New Year
  '2026-01-01', '2026-01-02', '2026-01-03',
  // 2026 Spring Festival
  '2026-02-15', '2026-02-16', '2026-02-17', '2026-02-18', '2026-02-19',
  '2026-02-20', '2026-02-21', '2026-02-22', '2026-02-23',
  // 2026 Qingming
  '2026-04-04', '2026-04-05', '2026-04-06',
  // 2026 Labour Day
  '2026-05-01', '2026-05-02', '2026-05-03', '2026-05-04', '2026-05-05',
  // 2026 Dragon Boat
  '2026-06-19', '2026-06-20', '2026-06-21',
  // 2026 Mid-Autumn
  '2026-09-25', '2026-09-26', '2026-09-27',
  // 2026 National Day
  '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04', '2026-10-05',
  '2026-10-06', '2026-10-07',
  // 2027 New Year
  '2027-01-01', '2027-01-02', '2027-01-03',
  // 2027 Spring Festival
  '2027-02-05', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09',
  '2027-02-10', '2027-02-11', '2027-02-12', '2027-02-13',
  // 2027 Qingming
  '2027-04-03', '2027-04-04', '2027-04-05',
  // 2027 Labour Day
  '2027-05-01', '2027-05-02', '2027-05-03', '2027-05-04', '2027-05-05',
  // 2027 Dragon Boat
  '2027-06-09',
  // 2027 Mid-Autumn
  '2027-09-15',
  // 2027 National Day
  '2027-10-01', '2027-10-02', '2027-10-03', '2027-10-04', '2027-10-05',
  '2027-10-06', '2027-10-07',
])

/** Peak windows in Beijing minutes after midnight, as [start, end). */
const PEAK_WINDOWS = Object.freeze([[9 * 60, 12 * 60], [14 * 60, 18 * 60]])

/** Beijing has no daylight saving time, so a fixed offset is exact. */
const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const NO_HOLIDAYS = new Set()

/**
 * Beijing calendar facts of one instant.
 * @param {number} time - epoch milliseconds.
 * @returns {{ date: string, weekday: number, minute: number }} ISO date, 0 = Sunday, minutes after midnight.
 */
export function beijingParts(time) {
  const shifted = new Date(time + BEIJING_OFFSET_MS)
  return {
    date: shifted.toISOString().slice(0, 10),
    weekday: shifted.getUTCDay(),
    minute: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
  }
}

function readableTime(time) {
  return typeof time === 'number' && Number.isFinite(time)
}

/**
 * Beijing date of one instant, or '' when the time cannot be read.
 * @param {number} time - epoch milliseconds.
 * @returns {string} YYYY-MM-DD or ''.
 */
export function dateAt(time) {
  return readableTime(time) ? beijingParts(time).date : ''
}

function slotAtWith(time, holidays) {
  if (!readableTime(time)) return 'peak'
  const { date, weekday, minute } = beijingParts(time)
  if (weekday === 0 || weekday === 6 || holidays.has(date)) return 'offPeak'
  for (const [start, end] of PEAK_WINDOWS) {
    if (minute >= start && minute < end) return 'peak'
  }
  return 'offPeak'
}

/**
 * The time slot the fold records: weekday/time only. Holidays are applied
 * when the view prices each entry's date, so a holiday added in the config
 * re-prices old sessions too.
 * @param {number} time - epoch milliseconds.
 * @returns {'peak' | 'offPeak'} the slot.
 */
export function slotAt(time) {
  return slotAtWith(time, NO_HOLIDAYS)
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A non-negative finite price; numeric strings are accepted because YAML authors quote numbers. */
function priceValue(value) {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  return typeof number === 'number' && Number.isFinite(number) && number >= 0 ? number : undefined
}

/**
 * Normalize one user rate card. `input` and `output` are required unless the
 * base supplies them; cache fields default to the input price.
 * @param {unknown} raw - user value.
 * @param {object} [base] - rate card the missing fields inherit from.
 * @returns {object | undefined} a complete rate card, or undefined when unusable.
 */
export function normalizeRate(raw, base) {
  if (!isObject(raw)) return undefined
  const input = priceValue(raw.input) ?? base?.input
  const output = priceValue(raw.output) ?? base?.output
  if (input === undefined || output === undefined) return undefined
  const cacheRead = priceValue(raw.cacheRead ?? raw.cacheHit) ?? base?.cacheRead ?? input
  const cacheWrite = priceValue(raw.cacheWrite) ?? base?.cacheWrite ?? input
  return card(input, cacheRead, output, cacheWrite)
}

/**
 * Normalize one user price entry: a peak card and an optional off-peak card
 * whose missing fields inherit from the peak card. Without `offPeak`, the
 * model is billed at the same price all day.
 * @param {unknown} raw - user value.
 * @returns {{ peak: object, offPeak: object } | undefined} compiled entry.
 */
export function normalizeEntry(raw) {
  const peak = normalizeRate(raw)
  if (peak === undefined) return undefined
  const offPeak = isObject(raw.offPeak) ? normalizeRate(raw.offPeak, peak) : peak
  return Object.freeze({ peak, offPeak: offPeak ?? peak })
}

/**
 * One spelling for every way a model id reaches the Harness: lower case, a
 * gateway's `vendor/` prefix dropped, a Vertex `@version` suffix dropped, and
 * dots written as dashes.
 * @param {unknown} id - model id.
 * @returns {string} canonical id.
 */
export function canonicalModel(id) {
  let model = String(id ?? '').trim().toLowerCase()
  const slash = model.lastIndexOf('/')
  if (slash >= 0) model = model.slice(slash + 1)
  model = model.replace(/@.*$/, '')
  return model.replace(/\./g, '-')
}

function builtinPrice(model) {
  const canonical = canonicalModel(model)
  const key = MODEL_ALIASES[canonical] ?? canonical
  return BUILTIN_PRICES[key]
}

/**
 * Resolve the plugin's raw config into the pricing used by the view. Unknown
 * or malformed fields fall back to defaults instead of failing.
 * @param {unknown} config - the Loader row's config object.
 * @returns {{ timeOfDay: boolean, holidays: ReadonlySet<string>, priceFor: (provider: string, model: string) => object | undefined }} pricing facts.
 */
export function resolvePricing(config) {
  const cfg = isObject(config) ? config : {}
  const timeOfDay = cfg.timeOfDayPricing !== false
  const extraHolidays = Array.isArray(cfg.holidays)
    ? cfg.holidays
      .filter(day => typeof day === 'string' && DATE_PATTERN.test(day.trim()))
      .map(day => day.trim())
    : []
  const holidays = new Set([...CN_HOLIDAYS, ...extraHolidays])

  const models = new Map()
  if (isObject(cfg.models)) {
    for (const [key, raw] of Object.entries(cfg.models)) {
      const name = key.trim().toLowerCase()
      const entry = normalizeEntry(raw)
      if (name !== '' && entry !== undefined) models.set(name, entry)
    }
  }
  const fallback = isObject(cfg.fallback) ? normalizeEntry(cfg.fallback) : undefined

  /**
   * Price entry of one route: `provider/model` override, then `model`
   * override, then the built-in DeepSeek table, then the fallback.
   * @param {string} provider - provider id the message was routed through.
   * @param {string} model - model id.
   * @returns {object | undefined} compiled entry, or undefined when unpriced.
   */
  const priceFor = (provider, model) => {
    const m = String(model ?? '').trim().toLowerCase()
    const p = String(provider ?? '').trim().toLowerCase()
    return models.get(`${p}/${m}`) ?? models.get(m) ?? builtinPrice(m) ?? fallback
  }

  return Object.freeze({ timeOfDay, holidays, priceFor })
}

function count(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : 0
}

function emptyTokens() {
  return { input: 0, cacheRead: 0, cacheWrite: 0, output: 0, reasoning: 0 }
}

function hasTokens(buckets) {
  return count(buckets.input) + count(buckets.cacheRead) + count(buckets.cacheWrite) + count(buckets.output) > 0
}

function bucketCosts(buckets, rateCard) {
  return {
    input: count(buckets.input) * rateCard.input / PER_MILLION,
    cacheRead: count(buckets.cacheRead) * rateCard.cacheRead / PER_MILLION,
    cacheWrite: count(buckets.cacheWrite) * rateCard.cacheWrite / PER_MILLION,
    output: count(buckets.output) * rateCard.output / PER_MILLION,
  }
}

function sumCosts(costs) {
  return costs.input + costs.cacheRead + costs.cacheWrite + costs.output
}

function rounded(value) {
  return Number(value.toFixed(8))
}

/**
 * Price one ledger: route entries split by Beijing date and peak/off-peak
 * slot. A holiday date prices its peak entry at the off-peak card.
 * @param {ReadonlyArray<object>} ledger - fold ledger.
 * @param {object} pricing - result of resolvePricing.
 * @returns {object} token totals, cost totals, per-model rows, and off-peak savings.
 */
export function priceLedger(ledger, pricing) {
  const tokens = emptyTokens()
  const costs = { input: 0, cacheRead: 0, cacheWrite: 0, output: 0 }
  let cost = 0
  let saved = 0
  let complete = true
  const rows = new Map()

  for (const entry of ledger) {
    const price = pricing.priceFor(entry.provider, entry.model)
    const rowKey = `${entry.provider}\n${entry.model}`
    let row = rows.get(rowKey)
    if (row === undefined) {
      row = {
        provider: entry.provider,
        model: entry.model,
        tokens: 0,
        cost: price === undefined ? null : 0,
      }
      rows.set(rowKey, row)
    }
    const holiday = pricing.holidays.has(entry.date)
    for (const slot of SLOTS) {
      const buckets = entry[slot]
      if (!isObject(buckets)) continue
      for (const field of TOKEN_FIELDS) {
        tokens[field] += count(buckets[field])
        if (field !== 'reasoning') row.tokens += count(buckets[field])
      }
      if (!hasTokens(buckets)) continue
      if (price === undefined) {
        complete = false
        continue
      }
      const offPeak = pricing.timeOfDay && (slot === 'offPeak' || holiday)
      const peakCard = price.peak
      const activeCard = offPeak ? (price.offPeak ?? peakCard) : peakCard
      const parts = bucketCosts(buckets, activeCard)
      for (const field of RATE_FIELDS) costs[field] += parts[field]
      const total = sumCosts(parts)
      cost += total
      row.cost += total
      if (offPeak) saved += sumCosts(bucketCosts(buckets, peakCard)) - total
    }
  }

  const models = [...rows.values()]
    .map(row => ({ ...row, cost: row.cost === null ? null : rounded(row.cost) }))
    .sort((a, b) => {
      const ac = a.cost === null ? Number.POSITIVE_INFINITY : a.cost
      const bc = b.cost === null ? Number.POSITIVE_INFINITY : b.cost
      if (ac !== bc) return bc - ac
      return b.tokens - a.tokens
    })

  return {
    cost: rounded(cost),
    complete,
    tokens,
    costs: {
      input: rounded(costs.input),
      cacheRead: rounded(costs.cacheRead),
      cacheWrite: rounded(costs.cacheWrite),
      output: rounded(costs.output),
    },
    saved: rounded(saved),
    models,
  }
}

/**
 * The client view of one fold state. Pricing is applied here, at read time,
 * so editing prices re-prices every session without re-folding its log.
 * @param {object} state - fold state from lib/fold.js.
 * @param {object} pricing - result of resolvePricing.
 * @returns {object} JSON view.
 */
export function buildView(state, pricing) {
  const total = priceLedger(state.total, pricing)
  const prompt = total.tokens.input + total.tokens.cacheRead + total.tokens.cacheWrite
  const turn = state.turn === null || state.turn === undefined ? null : priceLedger(state.turn.ledger, pricing)
  const compaction = state.compactions > 0 ? priceLedger(state.compaction, pricing) : null
  return {
    v: 1,
    currency: 'CNY',
    pricesAsOf: PRICES_AS_OF,
    cost: total.cost,
    complete: total.complete,
    calls: state.calls,
    tokens: total.tokens,
    costs: total.costs,
    cacheHitRate: prompt > 0 ? Number((total.tokens.cacheRead / prompt).toFixed(4)) : null,
    tiered: pricing.timeOfDay,
    saved: total.saved,
    turn: turn === null ? null : { no: state.turn.no, cost: turn.cost, complete: turn.complete },
    compaction: compaction === null
      ? null
      : { calls: state.compactions, cost: compaction.cost, complete: compaction.complete },
    models: total.models,
  }
}

import test from 'node:test'
import assert from 'node:assert/strict'
import { foldEvent, initialState, parseState, PROJECTION_KEY } from '../lib/fold.js'
import {
  buildView,
  resolvePricing,
  slotAt,
  canonicalModel,
} from '../lib/pricing.js'

const PEAK = Date.parse('2026-12-15T10:00:00+08:00')
const OFF_PEAK = Date.parse('2026-12-15T22:00:00+08:00')
const HOLIDAY = Date.parse('2026-10-01T10:00:00+08:00')
const SATURDAY = Date.parse('2026-12-19T10:00:00+08:00')
const FLASH = { provider: 'deepseek-account', model: 'deepseek-flash' }

function header(config, time = PEAK) {
  return { seq: 0, type: 'request/header', time, data: { header: { config }, reason: 'initial' } }
}

function message(seq, turn, step, time, usage, source = FLASH) {
  return {
    seq,
    type: 'assistant/message',
    time,
    data: { turn, step, message: { role: 'assistant', source }, usage, stream: [] },
  }
}

function attempt(seq, turn, step, time, usage) {
  return {
    seq,
    type: 'assistant/attempt',
    time,
    data: {
      turn,
      step,
      stream: [{ type: 'chunk', time, chunk: { type: 'usage', usage } }],
    },
  }
}

function usage(inputTokens, outputTokens, extra = {}) {
  return {
    inputTokens,
    outputTokens,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    reasoningTokens: 0,
    ...extra,
  }
}

function fold(events, pricing = resolvePricing({}), inherited = 0) {
  let state = initialState(inherited)
  for (const event of events) state = foldEvent(state, event)
  return { state, view: buildView(state, pricing) }
}

test('canonical model ids and DeepSeek aliases resolve to the built-in cards', () => {
  assert.equal(canonicalModel('openrouter/DeepSeek-V4.1-Flash'), 'deepseek-v4-1-flash')
  assert.equal(canonicalModel('deepseek-flash@20260101'), 'deepseek-flash')

  const pricing = resolvePricing({})
  for (const model of ['deepseek-flash', 'deepseek-v4-flash', 'deepseek-v4.1-flash', 'DeepSeek-V4-Flash-Vision-Exp']) {
    const card = pricing.priceFor('deepseek-account', model)
    assert.equal(card.peak.output, 8, model)
    assert.equal(card.offPeak.output, 4, model)
  }
  assert.equal(pricing.priceFor('deepseek-account', 'deepseek-v4-pro').peak.output, 27)
  assert.equal(pricing.priceFor('deepseek-account', 'deepseek-unknown'), undefined)
})

test('peak and off-peak slots follow Beijing weekday time windows', () => {
  assert.equal(slotAt(PEAK), 'peak')
  assert.equal(slotAt(OFF_PEAK), 'offPeak')
  assert.equal(slotAt(SATURDAY), 'offPeak')
  // Weekdays before/after windows are off-peak.
  assert.equal(slotAt(Date.parse('2026-12-15T08:59:00+08:00')), 'offPeak')
  assert.equal(slotAt(Date.parse('2026-12-15T12:00:00+08:00')), 'offPeak')
  assert.equal(slotAt(Date.parse('2026-12-15T13:59:00+08:00')), 'offPeak')
  assert.equal(slotAt(Date.parse('2026-12-15T14:00:00+08:00')), 'peak')
  assert.equal(slotAt(Date.parse('2026-12-15T18:00:00+08:00')), 'offPeak')
})

test('a peak call prices input and output with the peak card', () => {
  const { view } = fold([
    header(FLASH),
    message(1, 1, 1, PEAK, usage(1_000, 200)),
  ])
  assert.equal(view.calls, 1)
  assert.equal(view.complete, true)
  assert.equal(view.tokens.input, 1_000)
  assert.equal(view.tokens.output, 200)
  // 1000 × 2 / 1M + 200 × 8 / 1M = 0.0036
  assert.equal(view.cost, 0.0036)
  assert.equal(view.costs.input, 0.002)
  assert.equal(view.costs.output, 0.0016)
  assert.equal(view.turn.cost, 0.0036)
  assert.equal(view.saved, 0)
  assert.equal(view.tiered, true)
})

test('an off-peak call uses half price and reports the savings', () => {
  const { view } = fold([
    header(FLASH, OFF_PEAK),
    message(1, 1, 1, OFF_PEAK, usage(1_000, 200)),
  ])
  assert.equal(view.cost, 0.0018)
  assert.equal(view.saved, 0.0018)
})

test('a weekday public holiday is priced off-peak all day', () => {
  assert.equal(slotAt(HOLIDAY), 'peak', 'the fold keeps weekday time only')
  const { view } = fold([
    header(FLASH, HOLIDAY),
    message(1, 1, 1, HOLIDAY, usage(1_000, 200)),
  ])
  assert.equal(view.cost, 0.0018)
  assert.equal(view.saved, 0.0018)
})

test('cache hits, cache writes, and reasoning tokens are priced separately', () => {
  const { view } = fold([
    header(FLASH),
    message(1, 1, 1, PEAK, usage(1_000, 200, {
      cacheReadTokens: 2_000,
      cacheWriteTokens: 500,
      reasoningTokens: 80,
    })),
  ])
  // input 1000×2 + cacheRead 2000×0.04 + cacheWrite 500×2 + output 200×8, all /1M
  assert.equal(view.cost, 0.00468)
  assert.equal(view.tokens.cacheRead, 2_000)
  assert.equal(view.tokens.cacheWrite, 500)
  assert.equal(view.tokens.reasoning, 80)
  assert.equal(view.cacheHitRate, 0.5714)
})

test('a settled attempt is replaced by its final message, not counted twice', () => {
  const { view, state } = fold([
    header(FLASH),
    attempt(1, 1, 1, PEAK, usage(1_000, 200)),
    message(2, 1, 1, PEAK, usage(1_000, 200)),
  ])
  assert.equal(state.calls, 1)
  assert.equal(view.tokens.input, 1_000)
  assert.equal(view.tokens.output, 200)
  assert.equal(view.cost, 0.0036)
})

test('a retried attempt adds to the total as a separate call', () => {
  const { view, state } = fold([
    header(FLASH),
    attempt(1, 1, 1, PEAK, usage(1_000, 100)),
    { seq: 2, type: 'llm/retry-started', time: PEAK, data: { turn: 1, step: 1 } },
    attempt(3, 1, 1, PEAK, usage(1_000, 100)),
    message(4, 1, 1, PEAK, usage(1_000, 100)),
  ])
  assert.equal(state.calls, 2)
  assert.equal(view.tokens.input, 2_000)
  assert.equal(view.tokens.output, 200)
})

test('compaction summaries are included and tracked separately', () => {
  const { view } = fold([
    header(FLASH),
    message(1, 1, 1, PEAK, usage(1_000, 200)),
    {
      seq: 2,
      type: 'compaction/summary',
      time: PEAK,
      data: { provider: 'deepseek-account', model: 'deepseek-flash', usage: usage(500, 100) },
    },
  ])
  assert.equal(view.compaction.calls, 1)
  assert.equal(view.compaction.cost, 0.0018)
  assert.equal(view.cost, 0.0054)
  assert.equal(view.tokens.input, 1_500)
  assert.equal(view.tokens.output, 300)
})

test('fork-inherited events are not billed again', () => {
  const inherited = message(1, 1, 1, PEAK, usage(1_000, 200))
  const own = message(2, 2, 1, PEAK, usage(10, 2))
  const { view } = fold([inherited, own], resolvePricing({}), 2)
  assert.equal(view.calls, 1)
  assert.equal(view.tokens.input, 10)
  assert.equal(view.cost, 0.000036)
})

test('an unpriced model marks the view incomplete and lists a null-cost row', () => {
  const unknown = { provider: 'openai', model: 'gpt-unknown' }
  const { view } = fold([
    header(unknown),
    message(1, 1, 1, PEAK, usage(1_000, 200), unknown),
  ])
  assert.equal(view.complete, false)
  assert.equal(view.cost, 0)
  assert.equal(view.models.length, 1)
  assert.equal(view.models[0].cost, null)
  assert.equal(view.models[0].tokens, 1_200)
})

test('custom model prices, provider overrides, fallback, and holiday config apply at view time', () => {
  const pricing = resolvePricing({
    timeOfDayPricing: false,
    holidays: ['2026-12-15'],
    models: {
      'deepseek-account/deepseek-flash': {
        input: 3,
        cacheRead: 0.03,
        output: 9,
      },
    },
    fallback: { input: 1, cacheRead: 0.1, output: 2 },
  })
  const unknown = { provider: 'x', model: 'custom-model' }
  const { view } = fold([
    header(unknown),
    message(1, 1, 1, PEAK, usage(1_000, 200), unknown),
  ], pricing)
  // timeOfDayPricing: false → fallback peak card for everything
  assert.equal(view.cost, 0.0014)
  assert.equal(view.tiered, false)
  assert.equal(view.saved, 0)
  assert.equal(view.complete, true)

  const override = resolvePricing({
    models: {
      'deepseek-account/deepseek-flash': { input: 3, cacheRead: 0.03, output: 9, offPeak: { input: 1, output: 3 } },
    },
  })
  const flash = fold([
    header(FLASH),
    message(1, 1, 1, PEAK, usage(1_000, 200)),
  ], override).view
  // peak: 1000×3 + 200×9 = 4800/1M; offPeak inherits cacheRead from peak and input/output from offPeak.
  assert.equal(flash.cost, 0.0048)
  assert.equal(flash.saved, 0)
  const off = fold([
    header(FLASH),
    message(1, 1, 1, OFF_PEAK, usage(1_000, 200)),
  ], override).view
  assert.equal(off.cost, 0.0016)
})

test('projection metadata stays stable and state validation rejects malformed checkpoints', () => {
  assert.equal(PROJECTION_KEY, 'dshCostMeter')
  const { state } = fold([header(FLASH), message(1, 1, 1, PEAK, usage(10, 2))])
  assert.equal(parseState(state), state)
  assert.throws(() => parseState({ ...state, total: [{ provider: '', model: '', date: '', peak: {}, offPeak: {} }] }))
})

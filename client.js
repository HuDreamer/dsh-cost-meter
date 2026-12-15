/**
 * Browser half of dsh-cost-meter.
 *
 *  - `sidebar.panellist`: the Cost button in the left sidebar. Its id also
 *    selects the main panel below, so clicking the button opens the page.
 *  - `main` (key `cost-meter`): the conversation cost page. It reads the
 *    `dshCostMeter` session projection from the session list summaries and
 *    renders the current conversation plus every listed conversation.
 *
 * Plain JavaScript on purpose, so the package needs no build step. It only
 * requires React from the shell's shared module table.
 */
window.__ModuleLoader__.load({
  id: 'dsh-cost-meter',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    /** Projection key written by the Host half (lib/fold.js). */
    const KEY = 'dshCostMeter'
    /** Locale namespace owned by this plugin. */
    const NS = 'dshCostMeter'
    const STYLE_KEY = 'dsh-cost-meter/style'
    /** Must equal the sidebar.panellist id and the main slot key. */
    const PANEL_ID = 'cost-meter'
    const FALLBACK_PRICES_AS_OF = '2026-11-08'

    const zh = {
      'panel.title': '费用',
      'page.title': '对话费用',
      'page.intro': '按 DeepSeek 官方 API 人民币价目估算每个对话的 token 消耗与费用，仅供参考。',
      'action.back': '回到当前对话',
      'current.label': '当前对话',
      'current.none': '当前没有打开的对话。在左侧选择一个对话，或从下方列表打开。',
      'current.noData': '这个对话还没有可统计的用量。发送一条消息或重新打开一次后再看看。',
      'summary.title': '已统计对话合计',
      'summary.count': '已统计 {count} / {total} 个对话',
      'summary.incomplete': '合计不完整：有对话缺少数据，或使用了未定价模型；未定价部分没有计入。',
      'token.input': '输入 · 未命中缓存',
      'token.cacheRead': '输入 · 命中缓存',
      'token.cacheWrite': '缓存写入',
      'token.output': '输出（含思考）',
      'stat.calls': '模型调用',
      'stat.callsValue': '{n} 次',
      'stat.cacheHit': '缓存命中率',
      'stat.reasoning': '其中思考',
      'stat.lastTurn': '最近一轮',
      'stat.compaction': '上下文压缩（{n} 次）',
      'stat.saved': '空闲时段节省',
      'models.title': '按模型',
      'models.unpriced': '未定价',
      'models.note': '有模型未配置价格，这部分没有计入合计；可在插件配置的 models 或 fallback 中补充。',
      'models.partial': '仅含已定价模型',
      'list.title': '所有对话',
      'list.empty': '还没有对话。',
      'list.loading': '正在读取对话列表…',
      'list.hint': '点按对话可打开该对话。',
      'list.missing': '打开一次对话后统计',
      'list.current': '当前',
      'list.open': '打开对话 {title}',
      'row.meta': '{tokens} tokens · 模型调用 {calls} 次',
      'data.loading': '正在载入用量数据…',
      'data.loadingShort': '载入中…',
      'data.error': '读取用量数据失败，请重新打开或刷新后重试。',
      'data.errorShort': '读取失败',
      'data.migration': '这个会话需要先升级格式，才能统计费用。',
      'data.migrationShort': '需要升级',
      'cost.qualifier': '估算 · API 等价价',
      'cost.unpriced': '未定价',
      'footnote': '费用 = 各类 token × 官方价目 ÷ 100 万，按调用发生时的北京时间区分高峰/空闲。内置价目核对日期 {date}；DeepSeek 账号按等价 API 费用估算。旧对话首次打开后才统计；带 + 的金额表示还有未定价模型未计入。',
    }

    const en = {
      'panel.title': 'Cost',
      'page.title': 'Conversation cost',
      'page.intro': 'Estimated token use and cost for each conversation from official DeepSeek API CNY list prices, for reference only.',
      'action.back': 'Back to current conversation',
      'current.label': 'Current conversation',
      'current.none': 'No conversation is open. Choose one in the sidebar or from the list below.',
      'current.noData': 'No usage data yet. Send a message or reopen the conversation and check again.',
      'summary.title': 'Total of counted conversations',
      'summary.count': '{count} of {total} conversations counted',
      'summary.incomplete': 'Incomplete total: some conversations lack data or use models without a configured price; unpriced usage is excluded.',
      'token.input': 'Input · cache miss',
      'token.cacheRead': 'Input · cache hit',
      'token.cacheWrite': 'Cache write',
      'token.output': 'Output (incl. thinking)',
      'stat.calls': 'Model calls',
      'stat.callsValue': '{n}',
      'stat.cacheHit': 'Cache hit rate',
      'stat.reasoning': 'Thinking tokens',
      'stat.lastTurn': 'Last turn',
      'stat.compaction': 'Compaction ({n}×)',
      'stat.saved': 'Off-peak savings',
      'models.title': 'By model',
      'models.unpriced': 'No price',
      'models.note': 'Some models have no configured price and are not included in the total. Add them under models or fallback in the plugin config.',
      'models.partial': 'Priced models only',
      'list.title': 'All conversations',
      'list.empty': 'No conversations yet.',
      'list.loading': 'Reading conversations…',
      'list.hint': 'Select a conversation to open it.',
      'list.missing': 'Open once to count',
      'list.current': 'Current',
      'list.open': 'Open conversation {title}',
      'row.meta': '{tokens} tokens · model calls: {calls}',
      'data.loading': 'Loading usage data…',
      'data.loadingShort': 'Loading…',
      'data.error': 'Could not load usage data. Reopen or refresh and try again.',
      'data.errorShort': 'Load failed',
      'data.migration': 'This conversation needs a format migration before it can be counted.',
      'data.migrationShort': 'Migration needed',
      'cost.qualifier': 'Estimate · API-equivalent',
      'cost.unpriced': 'No price',
      'footnote': 'Cost = tokens × official per-million price, using peak/off-peak Beijing time at each call. Built-in prices checked {date}; DeepSeek account usage is estimated at equivalent API rates. Earlier conversations are counted after being opened once. Amounts marked + leave out models without a configured price.',
    }

    function interpolate(template, params) {
      if (!params) return template
      return template.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match))
    }

    /** Used only when a slot renders without a locale seat. */
    function fallbackT(key, params) {
      return interpolate(en[key] !== undefined ? en[key] : key, params)
    }

    function translator(t) {
      return typeof t === 'function' ? t : fallbackT
    }

    function isObject(value) {
      return value !== null && typeof value === 'object' && !Array.isArray(value)
    }

    /** This plugin's view in its current shape, or null. */
    function readView(value) {
      if (!isObject(value) || value.v !== 1) return null
      if (typeof value.cost !== 'number' || !isObject(value.tokens) || !isObject(value.costs)) return null
      if (!Array.isArray(value.models)) return null
      return value
    }

    /** The view of one Session from either the summary row or the loaded projection store. */
    function viewOf(session, loaded) {
      if (!isObject(session)) return null
      const fromRow = isObject(session.projectionValues) ? session.projectionValues[KEY] : undefined
      if (fromRow !== undefined) return readView(fromRow)
      const store = loaded && loaded[session.id]
      const fromStore = store && isObject(store.values) ? store.values[KEY] : undefined
      return readView(fromStore)
    }

    /**
     * Projection view plus the store's load state for one Session, so a
     * loading, failed, or migration-blocked projection is not reported as "no data".
     */
    function sessionData(session, loaded) {
      const view = viewOf(session, loaded)
      const store = loaded && loaded[session.id]
      if (view !== null) return { view, status: 'ready', error: '' }
      if (store && store.state === 'loading') return { view: null, status: 'loading', error: '' }
      if (store && store.state === 'error') {
        const error = store.error && typeof store.error.message === 'string' ? store.error.message : ''
        return { view: null, status: 'error', error }
      }
      if (store && store.state === 'migration-required') return { view: null, status: 'migration', error: '' }
      return { view: null, status: 'missing', error: '' }
    }

    function totalTokens(view) {
      const t = view.tokens
      return (t.input || 0) + (t.cacheRead || 0) + (t.cacheWrite || 0) + (t.output || 0)
    }

    // ---- formatting ----------------------------------------------------------

    function group(text) {
      const [whole, fraction] = text.split('.')
      const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
      return fraction === undefined ? grouped : `${grouped}.${fraction}`
    }

    function formatMoney(cost) {
      if (typeof cost !== 'number' || !Number.isFinite(cost) || cost <= 0) return '¥0'
      const value = Number(cost.toPrecision(6))
      if (value < 0.0001) return '<¥0.0001'
      let text
      if (value < 0.01) text = value.toFixed(4)
      else if (value < 1) text = value.toFixed(3)
      else text = value.toFixed(2)
      return `¥${group(text)}`
    }

    function formatTokens(value) {
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return '0'
      const scaled = n => (n >= 100 ? String(Math.round(n)) : String(Math.round(n * 10) / 10))
      if (value < 1e3) return String(Math.round(value))
      if (value < 999500) return `${scaled(value / 1e3)}k`
      if (value < 999500000) return `${scaled(value / 1e6)}M`
      return `${scaled(value / 1e9)}B`
    }

    function formatPercent(rate) {
      if (typeof rate !== 'number' || !Number.isFinite(rate)) return '—'
      return `${Math.round(rate * 100)}%`
    }

    function moneyText(amount, complete, t) {
      if (!(amount > 0) && complete !== true) return t('cost.unpriced')
      return formatMoney(amount) + (complete === true ? '' : '+')
    }

    function costText(view, t) {
      return moneyText(view.cost, view.complete === true, t)
    }

    function sessionTitle(session) {
      return session.displayTitle || session.title || session.id || '?'
    }

    // ---- components ----------------------------------------------------------

    const BUCKETS = [
      { key: 'input', label: 'token.input', tone: 'dcm-tone-1' },
      { key: 'cacheRead', label: 'token.cacheRead', tone: 'dcm-tone-2' },
      { key: 'cacheWrite', label: 'token.cacheWrite', tone: 'dcm-tone-3' },
      { key: 'output', label: 'token.output', tone: 'dcm-tone-4' },
    ]

    function TokenPanel({ view, t }) {
      const total = totalTokens(view)
      const rows = BUCKETS.filter(bucket => bucket.key !== 'cacheWrite' || (view.tokens.cacheWrite || 0) > 0)
      const segments = rows
        .filter(bucket => (view.tokens[bucket.key] || 0) > 0)
        .map(bucket => ({
          key: bucket.key,
          tone: bucket.tone,
          width: total > 0 ? Math.max((view.tokens[bucket.key] / total) * 100, 1) : 0,
        }))
      const showMoney = view.complete === true || view.cost > 0
      const partialTitle = view.complete === true ? undefined : t('models.partial')
      return h(React.Fragment, null,
        h('div', { className: 'dcm-bar', 'aria-hidden': true },
          segments.map(segment => h('span', {
            key: segment.key,
            className: `dcm-seg ${segment.tone}`,
            style: { width: `${segment.width}%` },
          }))),
        h('dl', { className: 'dcm-grid' },
          rows.map(bucket => h(React.Fragment, { key: bucket.key },
            h('dt', null,
              h('span', { className: `dcm-swatch ${bucket.tone}`, 'aria-hidden': true }),
              h('span', { className: 'dcm-label-text' }, t(bucket.label))),
            h('dd', null, formatTokens(view.tokens[bucket.key] || 0)),
            h('dd', { className: 'dcm-money', title: partialTitle }, showMoney ? formatMoney(view.costs[bucket.key] || 0) : '—')))))
    }

    function Stats({ view, t }) {
      const items = [
        { key: 'calls', label: t('stat.calls'), value: t('stat.callsValue', { n: view.calls }) },
      ]
      if (typeof view.cacheHitRate === 'number') {
        items.push({ key: 'hit', label: t('stat.cacheHit'), value: formatPercent(view.cacheHitRate) })
      }
      if (view.tokens.reasoning > 0) {
        items.push({ key: 'reasoning', label: t('stat.reasoning'), value: formatTokens(view.tokens.reasoning) })
      }
      if (view.turn) {
        items.push({ key: 'turn', label: t('stat.lastTurn'), value: moneyText(view.turn.cost, view.turn.complete === true, t) })
      }
      if (view.compaction) {
        items.push({
          key: 'compaction',
          label: t('stat.compaction', { n: view.compaction.calls }),
          value: moneyText(view.compaction.cost, view.compaction.complete === true, t),
        })
      }
      if (view.tiered === true && view.saved > 0) {
        items.push({ key: 'saved', label: t('stat.saved'), value: formatMoney(view.saved) })
      }
      return h('div', { className: 'dcm-stats' },
        items.map(item => h('div', { key: item.key, className: 'dcm-stat' },
          h('span', { className: 'dcm-stat-label' }, item.label),
          h('span', { className: 'dcm-stat-value' }, item.value))))
    }

    function ModelPanel({ view, t }) {
      const rows = view.models
      if (rows.length <= 1 && !rows.some(row => row.cost === null)) return null
      return h('div', { className: 'dcm-models' },
        h('div', { className: 'dcm-subtitle' }, t('models.title')),
        h('div', { className: 'dcm-model-list' },
          rows.map(row => h('div', { key: `${row.provider}\n${row.model}`, className: 'dcm-model-row' },
            h('span', { className: 'dcm-model-name', title: row.provider ? `${row.provider} / ${row.model}` : row.model },
              row.model || '?'),
            h('span', { className: 'dcm-model-tokens' }, formatTokens(row.tokens)),
            h('span', { className: row.cost === null ? 'dcm-model-cost dcm-missing' : 'dcm-model-cost' },
              row.cost === null ? t('models.unpriced') : formatMoney(row.cost))))))
    }

    function CurrentCard({ session, data, pending, t }) {
      if (session === null || session === undefined) {
        return h('section', { className: 'dcm-card', 'aria-busy': pending ? 'true' : undefined },
          h('p', { className: 'dcm-note' }, pending ? t('list.loading') : t('current.none')))
      }
      const title = sessionTitle(session)
      const view = data.view
      const hasData = view !== null && (view.calls > 0 || view.compaction !== null)
      const loading = !hasData && (data.status === 'loading' || pending)
      let notice = null
      if (!hasData) {
        if (loading) notice = h('p', { className: 'dcm-note' }, t('data.loading'))
        else if (data.status === 'error') notice = h('p', { className: 'dcm-note dcm-warn', role: 'alert', title: data.error || undefined }, t('data.error'))
        else if (data.status === 'migration') notice = h('p', { className: 'dcm-note dcm-warn' }, t('data.migration'))
        else notice = h('p', { className: 'dcm-note' }, t('current.noData'))
      }
      return h('section', {
        className: 'dcm-card',
        'aria-labelledby': 'dcm-current-title',
        'aria-busy': loading ? 'true' : undefined,
      },
      h('div', { className: 'dcm-card-head' },
        h('div', { className: 'dcm-card-heading' },
          h('div', { className: 'dcm-eyebrow' }, t('current.label')),
          h('h2', { className: 'dcm-card-title', id: 'dcm-current-title', title }, title)),
        hasData
          ? h('div', { className: 'dcm-current-side' },
            h('div', { className: 'dcm-current-cost' }, costText(view, t)),
            h('div', { className: 'dcm-current-qualifier' }, t('cost.qualifier')))
          : null),
      !hasData
        ? notice
        : h(React.Fragment, null,
          view.complete === true ? null : h('p', { className: 'dcm-note dcm-warn' }, t('models.note')),
          h(TokenPanel, { view, t }),
          h(Stats, { view, t }),
          h(ModelPanel, { view, t })))
    }

    function SummaryCard({ rows, loaded, t }) {
      if (rows.length === 0) return null
      let counted = 0
      let total = 0
      let complete = true
      for (const session of rows) {
        const view = viewOf(session, loaded)
        if (view === null) continue
        counted += 1
        total += view.cost
        if (view.complete !== true) complete = false
      }
      const incomplete = counted < rows.length || !complete
      const cost = counted === 0 || (!(total > 0) && !complete)
        ? '—'
        : formatMoney(total) + (complete ? '' : '+')
      return h('section', { className: 'dcm-card dcm-total-card', 'aria-labelledby': 'dcm-summary-title' },
        h('div', { className: 'dcm-total-text' },
          h('h2', { className: 'dcm-section-title', id: 'dcm-summary-title' }, t('summary.title')),
          h('span', { className: 'dcm-muted' }, t('summary.count', { count: counted, total: rows.length })),
          incomplete ? h('span', { className: 'dcm-muted' }, t('summary.incomplete')) : null),
        h('div', { className: 'dcm-total-side' },
          h('div', { className: 'dcm-total-cost' }, cost),
          h('span', { className: 'dcm-total-qualifier' }, t('cost.qualifier'))))
    }

    function ConversationList({ rows, loaded, currentId, openSession, pending, t }) {
      if (rows.length === 0) {
        return h('section', { className: 'dcm-section', 'aria-labelledby': 'dcm-list-title' },
          h('h2', { className: 'dcm-section-title', id: 'dcm-list-title' }, t('list.title')),
          h('p', { className: 'dcm-empty', 'aria-busy': pending ? 'true' : undefined },
            pending ? t('list.loading') : t('list.empty')))
      }
      return h('section', { className: 'dcm-section', 'aria-labelledby': 'dcm-list-title' },
        h('div', { className: 'dcm-section-head' },
          h('h2', { className: 'dcm-section-title', id: 'dcm-list-title' }, t('list.title')),
          h('span', { className: 'dcm-hint' }, t('list.hint'))),
        h('ul', { className: 'dcm-list' },
          rows.map(session => {
            const data = sessionData(session, loaded)
            const view = data.view
            const title = sessionTitle(session)
            const active = session.id === currentId
            const meta = view !== null
              ? t('row.meta', { tokens: formatTokens(totalTokens(view)), calls: view.calls })
              : data.status === 'loading' ? t('data.loadingShort')
                : data.status === 'error' ? t('data.errorShort')
                  : data.status === 'migration' ? t('data.migrationShort')
                    : t('list.missing')
            return h('li', { key: session.id },
              h('button', {
                type: 'button',
                className: 'dcm-row',
                'aria-current': active ? 'page' : undefined,
                disabled: typeof openSession !== 'function',
                onClick: () => {
                  if (typeof openSession === 'function') openSession(session.id)
                },
              },
              h('span', { className: 'dcm-row-main' },
                h('span', { className: 'dcm-row-title' },
                  h('span', { className: 'dcm-row-name' }, title),
                  active ? h('span', { className: 'dcm-tag' }, t('list.current')) : null),
                h('span', { className: 'dcm-row-meta' }, meta)),
              h('span', { className: view === null ? 'dcm-row-cost dcm-missing' : 'dcm-row-cost' },
                view === null ? '—' : costText(view, t))))
          })))
    }

    function CostPage(props) {
      const t = translator(props.t)
      const byId = props.useSessions(state => state.byId) || {}
      const loaded = props.useSessions(state => state.projectionsBySession) || {}
      const phase = props.useSessions(state => state.phase)
      const openSession = props.openSession
      const rows = Object.keys(byId)
        .map(id => byId[id])
        .filter(session => isObject(session))
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      const current = rows.find(session => ((session.retainedBy && session.retainedBy.mainView) || 0) > 0)
      const currentData = current
        ? sessionData(current, loaded)
        : { view: null, status: 'missing', error: '' }
      const listPending = phase === 'pending' && rows.length === 0
      let pricesAsOf = FALLBACK_PRICES_AS_OF
      for (const session of rows) {
        const view = viewOf(session, loaded)
        if (view && typeof view.pricesAsOf === 'string') {
          pricesAsOf = view.pricesAsOf
          break
        }
      }
      const canOpen = typeof openSession === 'function'
      return h('section', { className: 'dcm-page', 'data-cost-meter-panel': '' },
        h('div', { className: 'dcm-inner' },
          h('header', { className: 'dcm-head' },
            h('div', { className: 'dcm-heading' },
              h('h1', { className: 'dcm-title' }, t('page.title')),
              h('p', { className: 'dcm-intro' }, t('page.intro'))),
            current && canOpen
              ? h('button', {
                type: 'button',
                className: 'dcm-btn',
                onClick: () => openSession(current.id),
              }, t('action.back'))
              : null),
          h(CurrentCard, { session: current, data: currentData, pending: listPending, t }),
          h(SummaryCard, { rows, loaded, t }),
          h(ConversationList, {
            rows,
            loaded,
            currentId: current ? current.id : undefined,
            openSession: canOpen ? openSession : undefined,
            pending: listPending,
            t,
          }),
          h('p', { className: 'dcm-footnote' }, t('footnote', { date: pricesAsOf }))))
    }

    /** The sidebar glyph; the sidebar owns the button, label, and selected state around it. */
    function CostIcon(props) {
      const size = props.size || 18
      return h('svg', {
        viewBox: '0 0 36 36',
        width: size,
        height: size,
        fill: 'none',
        'aria-hidden': true,
        focusable: 'false',
      },
      h('circle', { cx: 18, cy: 18, r: 12.5, stroke: 'currentColor', strokeWidth: 2 }),
      h('path', {
        d: 'M13.5 11.5 18 17l4.5-5.5M18 17v9.5M13.8 19.5h8.4M13.8 22.5h8.4',
        stroke: 'currentColor',
        strokeWidth: 2.4,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }))
    }

    // ---- styles --------------------------------------------------------------

    // Theme tokens only, so light, dark, and skins follow the host. The page
    // mirrors the Plugin Manager page's inset column and row patterns.
    const CSS = [
      '.dcm-page{box-sizing:border-box;height:100%;overflow-y:auto;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);padding:28px clamp(20px,4vw,48px) 48px;--dsh-scrollbar-thumb:var(--dsw-alias-scrollbar-bg-l2);--dsh-scrollbar-thumb-hover:var(--dsw-alias-scrollbar-hover-l2);}',
      '.dcm-inner{box-sizing:border-box;display:flex;flex-direction:column;gap:24px;width:100%;max-width:960px;margin:0 auto;}',
      '.dcm-head{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:12px 16px;}',
      '.dcm-heading{min-width:0;}',
      '.dcm-title{margin:0;font-size:20px;font-weight:500;line-height:28px;}',
      '.dcm-intro{margin:4px 0 0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary);}',
      '.dcm-btn{flex:none;font:inherit;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary);background:transparent;border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-sm);padding:4px 10px;cursor:pointer;}',
      '.dcm-btn:focus-visible,.dcm-row:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:1px;}',
      '@media (hover:hover){.dcm-btn:hover,.dcm-row:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);}}',
      '.dcm-row:active{background:var(--dsw-alias-interactive-bg-hover);}',
      '.dcm-card{box-sizing:border-box;display:flex;flex-direction:column;gap:12px;border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-bg-layer-2);padding:16px;}',
      '.dcm-card-head{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:8px 12px;}',
      '.dcm-card-heading{min-width:0;}',
      '.dcm-eyebrow{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);}',
      '.dcm-card-title{margin:0;font-size:16px;font-weight:500;line-height:24px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.dcm-current-cost{flex:none;font-size:26px;font-weight:500;line-height:34px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary);white-space:nowrap;}',
      '.dcm-current-side{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:2px;min-width:0;margin-left:auto;}',
      '.dcm-current-qualifier{font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary);white-space:nowrap;}',
      '.dcm-note{margin:0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary);}',
      '.dcm-warn{color:var(--dsw-alias-label-secondary);}',
      '.dcm-bar{display:flex;gap:2px;height:6px;border-radius:999px;background:var(--dsw-alias-bg-layer-3);overflow:hidden;}',
      '.dcm-seg{flex:none;min-width:2px;height:100%;border-radius:2px;background:var(--dsw-alias-state-business-primary);}',
      '.dcm-tone-1{opacity:1;}',
      '.dcm-tone-2{opacity:.55;}',
      '.dcm-tone-3{opacity:.35;}',
      '.dcm-tone-4{opacity:.75;}',
      '.dcm-grid{display:grid;grid-template-columns:minmax(0,1fr) auto auto;column-gap:12px;row-gap:4px;align-items:baseline;margin:0;}',
      '.dcm-grid dt{display:flex;align-items:center;min-width:0;font-size:12px;line-height:20px;color:var(--dsw-alias-label-secondary);}',
      '.dcm-label-text{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.dcm-grid dd{margin:0;text-align:right;white-space:nowrap;font-size:12px;line-height:20px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-tertiary);}',
      '.dcm-grid dd.dcm-money{color:var(--dsw-alias-label-primary);}',
      '.dcm-swatch{display:inline-block;flex:none;width:8px;height:8px;border-radius:2px;margin-right:6px;background:var(--dsw-alias-state-business-primary);}',
      '.dcm-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(132px,1fr));gap:10px 16px;}',
      '.dcm-stat{display:flex;flex-direction:column;gap:2px;min-width:0;}',
      '.dcm-stat-label{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);}',
      '.dcm-stat-value{font-size:14px;line-height:22px;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums;}',
      '.dcm-models{display:flex;flex-direction:column;gap:6px;border-top:.5px solid var(--dsw-alias-border-l2);padding-top:12px;}',
      '.dcm-subtitle{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);}',
      '.dcm-model-list{display:flex;flex-direction:column;gap:4px;}',
      '.dcm-model-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;column-gap:12px;align-items:baseline;font-size:12px;line-height:20px;}',
      '.dcm-model-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);}',
      '.dcm-model-tokens{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-tertiary);}',
      '.dcm-model-cost{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary);}',
      '.dcm-missing{color:var(--dsw-alias-label-secondary);}',
      '.dcm-total-card{flex-direction:row;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:8px 16px;}',
      '.dcm-total-side{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:2px;margin-left:auto;}',
      '.dcm-total-qualifier{font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary);white-space:nowrap;}',
      '.dcm-total-text{min-width:0;display:flex;flex-direction:column;gap:2px;}',
      '.dcm-section-title{margin:0;font-size:14px;line-height:22px;font-weight:500;}',
      '.dcm-muted{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);}',
      '.dcm-total-cost{flex:none;white-space:nowrap;font-size:22px;line-height:30px;font-weight:500;font-variant-numeric:tabular-nums;}',
      '.dcm-section{display:flex;flex-direction:column;gap:8px;}',
      '.dcm-section-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;}',
      '.dcm-hint{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);}',
      '.dcm-list{list-style:none;margin:0 -8px;padding:0;display:flex;flex-direction:column;gap:2px;}',
      '.dcm-row{box-sizing:border-box;display:flex;align-items:center;gap:12px;width:100%;min-width:0;min-height:44px;padding:10px 8px;font:inherit;color:inherit;text-align:left;background:transparent;border:0;border-radius:var(--dsw-radius-lg);cursor:pointer;}',
      '.dcm-row:disabled{cursor:default;}',
      '.dcm-row-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px;}',
      '.dcm-row-title{display:flex;align-items:center;gap:6px;min-width:0;}',
      '.dcm-row-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;line-height:22px;}',
      '.dcm-tag{flex:none;padding:0 6px;border:.5px solid var(--dsw-alias-border-l2);border-radius:999px;font-size:10px;line-height:16px;color:var(--dsw-alias-label-secondary);}',
      '.dcm-row-meta{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);}',
      '.dcm-row-cost{flex:none;white-space:nowrap;font-size:13px;line-height:20px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-primary);}',
      '.dcm-empty{margin:0;padding:16px;border:.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-lg);font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary);}',
      '.dcm-footnote{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);}',
      '@media (pointer:coarse){.dcm-btn{min-height:44px;padding:8px 14px;}}',
    ].join('')

    /** Install (or refresh) this plugin's one stylesheet. */
    function ensureStyles() {
      if (typeof document === 'undefined') return null
      let tag = document.querySelector(`style[data-plugin-css=${JSON.stringify(STYLE_KEY)}]`)
      if (tag === null) {
        tag = document.createElement('style')
        tag.dataset.plugin = 'dsh-cost-meter'
        tag.dataset.pluginCss = STYLE_KEY
        document.head.appendChild(tag)
      }
      tag.textContent = CSS
      return tag
    }

    return {
      name: 'dsh-cost-meter',
      inject: ['slots', 'locale'],
      /**
       * Register the stylesheet, dictionaries, sidebar entry, and the page it
       * opens. Each rides this plugin's fiber, so turning the plugin off
       * removes them all.
       * @param ctx - client plugin context.
       */
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        ctx.effect(() => {
          const tag = ensureStyles()
          return () => {
            if (tag !== null) tag.remove()
          }
        }, 'dsh-cost-meter: stylesheet')
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-cost-meter: dictionaries')
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
          inject: () => {
            const workspace = ctx.get('uiWorkspace')
            if (workspace && typeof workspace.openSession === 'function') {
              return { openSession: (sessionId) => workspace.openSession(sessionId) }
            }
            return {}
          },
        }, CostPage))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 5,
          label: () => t('panel.title'),
          locale: NS,
        }, CostIcon))
      },
    }
  },
})

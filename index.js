/**
 * Host half of dsh-cost-meter: registers the `dshCostMeter` session projection.
 *
 * The bundle has no runtime dependencies. It reads the raw Loader row config
 * (see `lib/pricing.js` for the accepted fields) and registers one pure fold
 * plus a priced client view.
 */
import { createCostProjection } from './lib/fold.js'
import { resolvePricing } from './lib/pricing.js'

export const name = 'dsh-cost-meter'

export const inject = ['sessionProjections']

/**
 * Register the conversation cost projection under this plugin's fiber;
 * unloading the plugin releases it. A config edit restarts the plugin and
 * re-prices every view without re-folding session logs.
 * @param {object} ctx - Cordis context with the `sessionProjections` service.
 * @param {unknown} config - raw row config from cordis.patch.yml.
 */
export async function apply(ctx, config) {
  const pricing = resolvePricing(config)
  await ctx.sessionProjections.register(createCostProjection(pricing))
}

import { Platform } from 'react-native'
import type { AnalyticsClient } from './analyticsClient'
import { loadClient } from './analyticsLoader'
import { createPreferenceStore } from './preferenceStore'

/**
 * Anonymous usage data, sent to PostHog: the screens a reader opens and a
 * short list of actions. app/(main)/privacy.tsx tells the reader what this
 * file sends, and the Data safety form in Play Console tells Google Play.
 * Change all three together.
 *
 * This file holds no PostHog code. The client loads on demand, through
 * lib/analyticsLoader.ts, so a build with no project, a reader who turned the
 * switch off, and the static export never load the SDK.
 */

/**
 * The PostHog project that receives the events. PostHog calls this value the
 * project token. It can only write events, and PostHog makes it to be public,
 * so it is safe behind EXPO_PUBLIC_. The name leaves out "token" because the
 * credential rule in eslint.config.mjs rejects that word in an env name.
 *
 * Read on each call, not once: Expo inlines the value in a build, and a test
 * sets it at run time.
 */
const project = () => process.env.EXPO_PUBLIC_POSTHOG_PROJECT ?? ''

const host = () => process.env.EXPO_PUBLIC_POSTHOG_HOST || 'https://eu.i.posthog.com'

/**
 * Each event and its properties. An event carries public film numbers only:
 * no search text, no film title, and nothing that names the reader.
 */
export type AnalyticsEvents = {
  film_saved: { film_id: number }
  film_removed: { film_id: number }
  /** `site` is a share to a site from the web menu. The site has no name here. */
  film_shared: { film_id: number; method: 'sheet' | 'copy' | 'site' }
  trailer_opened: { video_key: string }
  search_performed: { results: number }
}

export const STORAGE_KEY = 'reelist.analytics.v1'

type Preference = {
  enabled: boolean
  /** Whether the device copy was read. Nothing is sent before that. */
  loaded: boolean
}

const store = createPreferenceStore<Preference>({
  key: STORAGE_KEY,
  initial: () => ({ enabled: true, loaded: false }),
  parse: ({ enabled }) => (typeof enabled === 'boolean' ? { enabled } : {}),
  serialize: ({ enabled }) => ({ enabled }),
})

/** Turns the stored string back into a choice. */
export const parseStored = store.parseStored

/** The choice of the reader, and whether the device copy was read. */
export const useAnalyticsPreference = store.useStore

/**
 * False for a build with no project. The about screen hides its switch then.
 * The same answer in the static export and in the browser, so the page
 * hydrates without a mismatch.
 */
export const analyticsConfigured = (): boolean => project() !== ''

/** The static export runs in Node, and it must send nothing. */
const canSend = (): boolean =>
  analyticsConfigured() && (Platform.OS !== 'web' || typeof window !== 'undefined')

type Call = (client: AnalyticsClient) => void

/**
 * The calls that came before the client was ready: the first screen, in
 * practice. A cap, because the client never arrives when the chunk fails to
 * load.
 */
const MAX_PENDING = 20
let pending: Call[] = []
let client: AnalyticsClient | null = null
let starting: Promise<void> | null = null

/**
 * The web waits for an idle moment, so the SDK does not compete with the
 * first paint and the hydration. Safari has no `requestIdleCallback`, and
 * there the load starts on the next task.
 */
function whenIdle(run: () => void): void {
  if (Platform.OS !== 'web') run()
  else if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(run, { timeout: 2000 })
  } else setTimeout(run, 0)
}

function start(): void {
  starting ??= new Promise<void>((resolve) => whenIdle(resolve))
    .then(loadClient)
    .then(({ createClient }) => {
      client = createClient(project(), host())
      // The reader can turn the switch off while the client loads.
      const { enabled } = store.getState()
      client.setEnabled(enabled)
      if (enabled) for (const call of pending) call(client)
      pending = []
    })
    .catch(() => {
      // No analytics for this run. The app does not need it.
      pending = []
    })
}

/**
 * Applies the choice of the reader. Call it when the choice loads or changes.
 */
export function syncAnalytics(): void {
  const { enabled, loaded } = store.getState()
  if (!canSend() || !loaded) return
  if (!enabled) pending = []
  if (client) client.setEnabled(enabled)
  else if (enabled) start()
}

export function setAnalyticsEnabled(enabled: boolean): void {
  store.choose({ enabled, loaded: true })
  syncAnalytics()
}

function send(call: Call): void {
  if (!canSend()) return
  const { enabled, loaded } = store.getState()
  if (loaded && !enabled) return
  if (client) call(client)
  else if (pending.length < MAX_PENDING) pending.push(call)
}

export function track<E extends keyof AnalyticsEvents>(
  event: E,
  properties: AnalyticsEvents[E],
): void {
  send((to) => to.capture(event, properties))
}

/**
 * One screen view.
 *
 * `route` is the route pattern, `/movie/[id]`, so PostHog groups all film
 * pages. `path` is the path with no query: a query can hold the search text.
 */
export function trackScreen(route: string, path: string): void {
  send((to) => to.screen(route, path))
}

/**
 * The route pattern of the segments that Expo Router reports: `/movie/[id]`
 * for `['(main)', 'movie', '[id]']`. A group is not part of an address.
 */
export const screenRoute = (segments: readonly string[]): string =>
  `/${segments.filter((segment) => !segment.startsWith('(')).join('/')}`

/** Back to the start state, for a test. */
export function resetAnalytics(): void {
  store.reset()
  pending = []
  client = null
  starting = null
}

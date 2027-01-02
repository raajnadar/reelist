import { Linking } from 'react-native'

import { createClient } from './analyticsClient'

// The real SDK, not a mock, with the network replaced. This is the check that
// the options in lib/analyticsClient.ts do what the privacy page says.

type Sent = { url: string; body: string }
const sent: Sent[] = []

beforeEach(() => {
  sent.length = 0
  jest.useFakeTimers()
  global.fetch = jest.fn(async (url: unknown, init?: { body?: unknown }) => {
    sent.push({ url: String(url), body: String(init?.body ?? '') })
    return {
      status: 200,
      ok: true,
      text: async () => '{"status":1}',
      json: async () => ({ status: 1 }),
      headers: { get: () => null },
    }
  }) as unknown as typeof fetch
})

afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

type Batch = {
  batch: {
    event: string
    options?: { process_person_profile?: boolean }
    properties: Record<string, unknown>
  }[]
}

/**
 * Each property that the privacy page tells the reader about. When an SDK
 * update adds one, this test fails: add it here and tell the reader on the
 * page, or remove it in lib/analyticsClient.ts.
 */
const TOLD = [
  '$device_type',
  '$os_name',
  '$os_version',
  '$locale',
  '$timezone',
  '$screen_height',
  '$screen_width',
  '$screen_name',
  'route',
  'path',
  'film_id',
  'from_background',
  // No data about the reader: the SDK name and version, and its own flags.
  '$lib',
  '$lib_version',
  '$is_identified',
  '$geoip_disable',
  '$recording_status',
]

it('sends anonymous events to PostHog, and asks for no flags', async () => {
  const client = createClient('phc_test', 'https://eu.i.posthog.com')

  client.screen('/movie/[id]', '/movie/603')
  client.capture('film_saved', { film_id: 603 })
  await jest.advanceTimersByTimeAsync(60_000)

  // The SDK always reads the project config, from the asset host of PostHog.
  expect(sent.map(({ url }) => url)).toEqual([
    'https://eu-assets.i.posthog.com/array/phc_test/config',
    'https://eu.i.posthog.com/i/v1/analytics/events',
  ])

  const { batch } = JSON.parse(sent[1].body) as Batch
  expect(batch.map(({ event }) => event)).toEqual([
    'Application Opened',
    '$screen',
    'film_saved',
  ])
  for (const event of batch) {
    expect(event.options?.process_person_profile).toBe(false)
    expect(event.properties.$geoip_disable).toBe(true)
    expect(event.properties.$recording_status).toBe('disabled')
    expect(TOLD).toEqual(expect.arrayContaining(Object.keys(event.properties)))
  }
})

it('does not send the link that opened the app', async () => {
  jest
    .spyOn(Linking, 'getInitialURL')
    .mockResolvedValue('https://reelist.raajnadar.in/search?q=inception')

  createClient('phc_test', 'https://eu.i.posthog.com')
  await jest.advanceTimersByTimeAsync(60_000)

  const { batch } = JSON.parse(sent[1].body) as Batch
  expect(batch.map(({ event }) => event)).toEqual(['Application Opened'])
  expect(batch[0].properties).not.toHaveProperty('url')
  expect(sent[1].body).not.toContain('inception')
})

it('sends nothing after the reader turns the switch off', async () => {
  const client = createClient('phc_test', 'https://eu.i.posthog.com')
  await jest.advanceTimersByTimeAsync(60_000)
  sent.length = 0

  client.setEnabled(false)
  client.capture('film_saved', { film_id: 603 })
  await jest.advanceTimersByTimeAsync(60_000)

  expect(sent).toEqual([])
})

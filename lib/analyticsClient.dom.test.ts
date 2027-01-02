import posthog from 'posthog-js/dist/module.slim'
import { createClient } from './analyticsClient.web'

jest.mock('posthog-js/dist/module.slim', () => ({
  __esModule: true,
  default: { init: jest.fn(), capture: jest.fn() },
}))

type Event = { event: string; properties: Record<string, unknown> }
type Config = { before_send: (event: Event) => Event | null } & Record<string, unknown>

const init = posthog.init as unknown as jest.Mock
const capture = posthog.capture as unknown as jest.Mock

const start = () => {
  const client = createClient('phc_test', 'https://eu.i.posthog.com')
  const config = init.mock.calls[0][1] as Config
  return { client, config }
}

beforeEach(() => jest.clearAllMocks())

// The privacy page promises each of these. A change here changes the page.
it('keeps no visitor ID in the browser, and asks for anonymous events only', () => {
  const { config } = start()

  expect(config).toMatchObject({
    api_host: 'https://eu.i.posthog.com',
    persistence: 'memory',
    person_profiles: 'never',
    autocapture: false,
    disable_session_recording: true,
    advanced_disable_flags: true,
  })
})

it('sends a page view with the path and no query', () => {
  const { client } = start()

  jest.useFakeTimers()
  client.screen('/search', '/search')
  jest.runAllTimers()
  jest.useRealTimers()

  expect(capture).toHaveBeenCalledWith('$pageview', {
    $current_url: `${window.location.origin}/search`,
    $pathname: '/search',
    route: '/search',
    path: '/search',
  })
})

it('takes the search text and the page title out of each event', () => {
  const { config } = start()

  const sent = config.before_send({
    event: '$pageleave',
    properties: {
      $current_url: 'https://reelist.raajnadar.in/search?q=inception#top',
      $referrer: 'https://example.com/find?q=private+words',
      $pathname: '/search',
      title: 'A stale title',
    },
  })

  expect(sent?.properties).toEqual({
    $current_url: 'https://reelist.raajnadar.in/search',
    $referrer: 'https://example.com/find',
    $pathname: '/search',
    $geoip_disable: true,
  })
})

it('sends nothing after the reader turns the switch off', () => {
  const { client, config } = start()
  const event = { event: '$pageleave', properties: {} }

  client.setEnabled(false)
  expect(config.before_send(event)).toBeNull()

  client.setEnabled(true)
  expect(config.before_send(event)).not.toBeNull()
})

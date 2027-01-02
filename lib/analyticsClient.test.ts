import { createClient } from './analyticsClient'

const mockPostHog = {
  capture: jest.fn(),
  screen: jest.fn(() => Promise.resolve()),
  optIn: jest.fn(() => Promise.resolve()),
  optOut: jest.fn(() => Promise.resolve()),
}
const mockConstructor = jest.fn((project: string, options: object) => mockPostHog)

jest.mock('posthog-react-native', () => ({
  __esModule: true,
  default: function PostHog(project: string, options: object) {
    return mockConstructor(project, options)
  },
}))

beforeEach(() => jest.clearAllMocks())

// The privacy page promises each of these. A change here changes the page.
it('asks PostHog for anonymous events, with no location and no flags', () => {
  createClient('phc_test', 'https://eu.i.posthog.com')

  expect(mockConstructor).toHaveBeenCalledWith(
    'phc_test',
    expect.objectContaining({
      host: 'https://eu.i.posthog.com',
      personProfiles: 'never',
      disableGeoip: true,
      preloadFeatureFlags: false,
      disableSurveys: true,
    }),
  )
  const options = mockConstructor.mock.calls[0][1]
  expect(options).not.toHaveProperty('enableSessionReplay')
  expect(options).not.toHaveProperty('errorTracking')
})

it('sends a screen with its route and its path', () => {
  const client = createClient('phc_test', 'https://eu.i.posthog.com')

  client.screen('/movie/[id]', '/movie/603')

  expect(mockPostHog.screen).toHaveBeenCalledWith('/movie/[id]', {
    route: '/movie/[id]',
    path: '/movie/603',
  })
})

it('keeps the choice of the reader in the SDK', () => {
  const client = createClient('phc_test', 'https://eu.i.posthog.com')

  client.setEnabled(false)
  expect(mockPostHog.optOut).toHaveBeenCalled()

  client.setEnabled(true)
  expect(mockPostHog.optIn).toHaveBeenCalled()
})

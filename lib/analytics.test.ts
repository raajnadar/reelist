import AsyncStorage from '@react-native-async-storage/async-storage'
import { act, renderHook, waitFor } from '@testing-library/react-native'
import {
  STORAGE_KEY,
  parseStored,
  screenRoute,
  setAnalyticsEnabled,
  syncAnalytics,
  track,
  trackScreen,
  useAnalyticsPreference,
} from './analytics'
import * as loader from './analyticsLoader'

const mockClient = { capture: jest.fn(), screen: jest.fn(), setEnabled: jest.fn() }
const mockCreateClient = jest.fn((project: string, host: string) => mockClient)

const PROJECT = 'phc_test'

/** Reads the device copy, as the ScreenTracker does when the app starts. */
async function start() {
  const { result } = renderHook(() => useAnalyticsPreference())
  await waitFor(() => expect(result.current.loaded).toBe(true))
  act(() => syncAnalytics())
  return result
}

beforeEach(() => {
  jest.clearAllMocks()
  process.env.EXPO_PUBLIC_POSTHOG_PROJECT = PROJECT
  // A spy, not a module mock: jest.setup.js loads lib/analytics, and with it
  // the real loader, before a mock in this file can replace it.
  jest.spyOn(loader, 'loadClient').mockResolvedValue({ createClient: mockCreateClient })
})

afterEach(() => {
  delete process.env.EXPO_PUBLIC_POSTHOG_PROJECT
  delete process.env.EXPO_PUBLIC_POSTHOG_HOST
})

it('loads no client and sends nothing in a build with no project', async () => {
  delete process.env.EXPO_PUBLIC_POSTHOG_PROJECT

  await start()
  track('film_saved', { film_id: 603 })

  expect(mockCreateClient).not.toHaveBeenCalled()
})

it('sends to EU Cloud unless the build names a host', async () => {
  await start()

  await waitFor(() =>
    expect(mockCreateClient).toHaveBeenCalledWith(PROJECT, 'https://eu.i.posthog.com'),
  )
})

it('holds the first screen until the choice is read, then sends it', async () => {
  trackScreen('/movie/[id]', '/movie/603')
  expect(mockCreateClient).not.toHaveBeenCalled()

  await start()

  await waitFor(() =>
    expect(mockClient.screen).toHaveBeenCalledWith('/movie/[id]', '/movie/603'),
  )
})

it('sends an event with its properties', async () => {
  await start()
  await waitFor(() => expect(mockCreateClient).toHaveBeenCalled())

  track('search_performed', { results: 12 })

  expect(mockClient.capture).toHaveBeenCalledWith('search_performed', { results: 12 })
})

it('loads no client for a reader who turned the switch off', async () => {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ enabled: false }))
  trackScreen('/', '/')

  const result = await start()
  track('film_saved', { film_id: 603 })

  expect(result.current.enabled).toBe(false)
  expect(mockCreateClient).not.toHaveBeenCalled()
})

it('stops when the reader turns the switch off, and starts again', async () => {
  await start()
  await waitFor(() => expect(mockCreateClient).toHaveBeenCalled())

  act(() => setAnalyticsEnabled(false))
  track('film_saved', { film_id: 603 })

  expect(mockClient.setEnabled).toHaveBeenLastCalledWith(false)
  expect(mockClient.capture).not.toHaveBeenCalled()
  await waitFor(async () =>
    expect(await AsyncStorage.getItem(STORAGE_KEY)).toBe('{"enabled":false}'),
  )

  act(() => setAnalyticsEnabled(true))
  track('film_saved', { film_id: 603 })

  expect(mockClient.setEnabled).toHaveBeenLastCalledWith(true)
  expect(mockClient.capture).toHaveBeenCalledWith('film_saved', { film_id: 603 })
})

it('drops the held events when the reader turns the switch off first', async () => {
  trackScreen('/', '/')

  act(() => setAnalyticsEnabled(false))
  act(() => setAnalyticsEnabled(true))

  await waitFor(() => expect(mockCreateClient).toHaveBeenCalled())
  expect(mockClient.screen).not.toHaveBeenCalled()
})

describe('screenRoute', () => {
  it('leaves the group out of the route', () => {
    expect(screenRoute(['(main)', 'movie', '[id]'])).toBe('/movie/[id]')
    expect(screenRoute(['(main)'])).toBe('/')
    expect(screenRoute(['search'])).toBe('/search')
  })
})

describe('parseStored', () => {
  it('takes a stored choice, and nothing that is not one', () => {
    expect(parseStored('{"enabled":false}')).toEqual({ enabled: false })
    expect(parseStored('{"enabled":"no"}')).toEqual({})
    expect(parseStored('not json')).toEqual({})
  })
})

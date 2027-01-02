import { render, waitFor } from '@testing-library/react-native'
import * as loader from '../lib/analyticsLoader'
import { ScreenTracker } from './ScreenTracker'

const mockClient = { capture: jest.fn(), screen: jest.fn(), setEnabled: jest.fn() }

let mockPath = '/'
let mockSegments: string[] = ['(main)']

jest.mock('expo-router', () => ({
  usePathname: () => mockPath,
  useSegments: () => mockSegments,
}))

beforeEach(() => {
  jest.clearAllMocks()
  process.env.EXPO_PUBLIC_POSTHOG_PROJECT = 'phc_test'
  // A spy for the reason lib/analytics.test.ts gives.
  jest.spyOn(loader, 'loadClient').mockResolvedValue({ createClient: () => mockClient })
  mockPath = '/'
  mockSegments = ['(main)']
})

afterEach(() => {
  delete process.env.EXPO_PUBLIC_POSTHOG_PROJECT
})

it('reports the first screen, then each screen the reader opens', async () => {
  const screen = render(<ScreenTracker />)

  await waitFor(() => expect(mockClient.screen).toHaveBeenCalledWith('/', '/'))

  mockPath = '/movie/603'
  mockSegments = ['(main)', 'movie', '[id]']
  screen.rerender(<ScreenTracker />)

  expect(mockClient.screen).toHaveBeenLastCalledWith('/movie/[id]', '/movie/603')
  expect(mockClient.screen).toHaveBeenCalledTimes(2)
})

it('reports a screen one time when the layout draws again', async () => {
  const screen = render(<ScreenTracker />)
  await waitFor(() => expect(mockClient.screen).toHaveBeenCalledTimes(1))

  // A new array with the same segments, as Expo Router gives on each render.
  mockSegments = ['(main)']
  screen.rerender(<ScreenTracker />)

  expect(mockClient.screen).toHaveBeenCalledTimes(1)
})

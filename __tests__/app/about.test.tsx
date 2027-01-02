import AsyncStorage from '@react-native-async-storage/async-storage'
import { act, fireEvent, waitFor, within } from '@testing-library/react-native'
import componentsPackage from '@rootnative/components/package.json'
import corePackage from '@rootnative/core/package.json'
import inertiaPackage from '@rootnative/inertia/package.json'
import { Linking } from 'react-native'
import AboutScreen from '../../app/about'
import { STORAGE_KEY as ANALYTICS_KEY } from '../../lib/analytics'
import { useAppearance } from '../../lib/appearance'
import { useLanguage } from '../../lib/language'
import { useRegion } from '../../lib/region'
import { renderWithProviders } from '../../lib/test-utils'
import { haptic } from '../../lib/haptics'

jest.mock('../../lib/haptics', () => ({ haptic: jest.fn() }))
const mockHaptic = haptic as jest.Mock

// Outside `app/` for the reason movie/[id].test.tsx records: a test file inside
// `app/` becomes an Expo Router route.

const mockPush = jest.fn()
const mockBack = jest.fn()
const mockReplace = jest.fn()
const mockCanGoBack = jest.fn(() => true)
const mockDismissTo = jest.fn()

jest.mock('expo-router', () =>
  jest.requireActual('../../lib/test-utils').expoRouterMock(() => ({
    push: mockPush,
    dismissTo: mockDismissTo,
    back: mockBack,
    replace: mockReplace,
    canGoBack: mockCanGoBack,
  })),
)

// The role reads the root stack, which this render has none of.
// lib/useRootScreenRole.test.tsx checks it in a real router.
jest.mock('../../lib/useRootScreenRole', () => ({ useRootScreenRole: () => undefined }))

// Spied rather than replaced with a module mock. `Linking` is one export of
// the react-native module the whole render tree imports, and a factory mock of
// it hands every other consumer an object without the members it reads.
const openURL = jest.spyOn(Linking, 'openURL').mockImplementation(() => Promise.resolve())

beforeEach(() => {
  jest.clearAllMocks()
  mockCanGoBack.mockReturnValue(true)
})

/**
 * The screen's job is to make a claim checkable by pressing something. These
 * tests check the pressing, not the wording: each one asserts that the control
 * reached the store the whole app reads, which is what makes the claim true.
 */

it('sets light, dark, or the system setting', () => {
  const screen = renderWithProviders(<AboutScreen />)

  act(() => {
    fireEvent.press(screen.getByTestId('mode-dark'))
  })

  expect(renderHookOnStore().result.mode).toBe('dark')
})

// The menu opens on the chip and closes on the item. The choice is checked in
// the store the detail screen reads, which is what makes the setting real.
it('sets the country the watch providers are read for', () => {
  const screen = renderWithProviders(<AboutScreen />)

  act(() => {
    fireEvent.press(screen.getByTestId('region-chip'))
  })
  act(() => {
    fireEvent.press(screen.getByTestId('region-IN'))
  })

  expect(renderRegionOnStore()).toMatchObject({ code: 'IN', chosen: true })
  // The chip, not the menu item: the menu is still leaving when this runs.
  expect(screen.getByLabelText('Region: India. Change')).toBeTruthy()
})

// On iOS a `transparentModal` route draws over the root host, so a menu there
// opens out of view. The card has a host of its own.
it.each([
  ['region', 'region-device'],
  ['language', 'language-none'],
])('draws the %s menu in the host of the card', (menu, item) => {
  const screen = renderWithProviders(<AboutScreen />)

  act(() => {
    fireEvent.press(screen.getByTestId(`${menu}-chip`))
  })

  expect(within(screen.getByTestId('about-host')).getByTestId(item)).toBeTruthy()
})

it('draws the tooltip of the close button in the host of the card', () => {
  const screen = renderWithProviders(<AboutScreen />)

  fireEvent(screen.getByLabelText('Close'), 'longPress')

  expect(within(screen.getByTestId('about-host')).getByText('Close')).toBeTruthy()
})

it('sets the language the reader wants films in first', () => {
  const screen = renderWithProviders(<AboutScreen />)

  act(() => {
    fireEvent.press(screen.getByTestId('language-chip'))
  })
  act(() => {
    fireEvent.press(screen.getByTestId('language-ta'))
  })

  expect(renderLanguageOnStore()).toBe('ta')
  expect(screen.getByLabelText('Preferred film language: Tamil. Change')).toBeTruthy()
})

it('clears the language preference', () => {
  const screen = renderWithProviders(<AboutScreen />)

  act(() => {
    fireEvent.press(screen.getByTestId('language-chip'))
  })
  act(() => {
    fireEvent.press(screen.getByTestId('language-ta'))
  })
  act(() => {
    fireEvent.press(screen.getByTestId('language-chip'))
  })
  act(() => {
    fireEvent.press(screen.getByTestId('language-none'))
  })

  expect(renderLanguageOnStore()).toBeNull()
})

it('goes back to the device region', () => {
  const screen = renderWithProviders(<AboutScreen />)

  act(() => {
    fireEvent.press(screen.getByTestId('region-chip'))
  })
  act(() => {
    fireEvent.press(screen.getByTestId('region-IN'))
  })
  act(() => {
    fireEvent.press(screen.getByTestId('region-chip'))
  })
  act(() => {
    fireEvent.press(screen.getByTestId('region-device'))
  })

  expect(renderRegionOnStore()).toMatchObject({ code: 'US', chosen: false })
})

it('shows the version of each package that is installed', () => {
  // Read here from the same place the screen reads it, and the screen reads it
  // from the package rather than from a string of its own. A hardcoded version
  // would survive a `yarn upgrade` and then state a number that is not what is
  // running — a wrong fact on a page whose whole job is to be checkable.
  const screen = renderWithProviders(<AboutScreen />)

  for (const { version } of [corePackage, componentsPackage, inertiaPackage]) {
    expect(version).toMatch(/^\d+\.\d+\.\d+/)
    expect(screen.getAllByText(version).length).toBeGreaterThan(0)
  }
})

it('opens the documentation', async () => {
  const screen = renderWithProviders(<AboutScreen />)

  fireEvent.press(screen.getByText('RootNative UI documentation'))

  await waitFor(() => expect(openURL).toHaveBeenCalledWith('https://rootnative.org/ui/'))
})

it('opens this app on GitHub', async () => {
  const screen = renderWithProviders(<AboutScreen />)

  fireEvent.press(screen.getByText('Reelist on GitHub'))

  await waitFor(() =>
    expect(openURL).toHaveBeenCalledWith('https://github.com/raajnadar/reelist'),
  )
})

// The TMDB API terms require the logo and this exact notice. A test on the
// words, unlike the tests above: a reworded notice breaks the terms.
it('credits TMDB with its logo and the notice its terms require', async () => {
  const screen = renderWithProviders(<AboutScreen />)

  expect(
    screen.getByText(
      'This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.',
    ),
  ).toBeTruthy()

  fireEvent.press(screen.getByTestId('tmdb-logo'))
  await waitFor(() => expect(openURL).toHaveBeenCalledWith('https://www.themoviedb.org/'))
})

// Closes the sheet first: a push from the sheet adds a second copy of the
// `(main)` group above it. See app/_layout.tsx.
it('opens the privacy policy in the app, under the sheet', () => {
  const screen = renderWithProviders(<AboutScreen />)

  fireEvent.press(screen.getByText('Privacy policy'))

  expect(mockDismissTo).toHaveBeenCalledWith('/privacy')
  expect(mockPush).not.toHaveBeenCalled()
  expect(openURL).not.toHaveBeenCalled()
})

it('opens each package where its source is', async () => {
  // The URL comes from the package's own `repository` field, not a copy written
  // here, so a package that moves takes its link with it. Inertia is deliberately checked
  // beside the other two: it lives in a different repository, and a list that
  // pointed all three at one would state something untrue.
  const screen = renderWithProviders(<AboutScreen />)

  fireEvent.press(screen.getByTestId('repo-@rootnative/components'))
  await waitFor(() =>
    expect(openURL).toHaveBeenLastCalledWith('https://github.com/rootnative/ui'),
  )

  fireEvent.press(screen.getByTestId('repo-@rootnative/inertia'))
  await waitFor(() =>
    expect(openURL).toHaveBeenLastCalledWith('https://github.com/rootnative/inertia'),
  )
})

it('closes when the scrim around the card is pressed', () => {
  // The scrim is the dark area outside the card. Pressing it is what a reader
  // expects of a dialog, and it is deliberately not announced, so this is the
  // only place that behaviour is checked.
  const screen = renderWithProviders(<AboutScreen />)

  // `includeHiddenElements` is the assertion, not a workaround: the query only
  // needs it because the scrim really is out of the accessibility tree, which
  // is what the comment above says it should be.
  fireEvent.press(screen.getByTestId('about-scrim', { includeHiddenElements: true }))
  expect(mockBack).toHaveBeenCalled()
})

it('closes', () => {
  const screen = renderWithProviders(<AboutScreen />)

  fireEvent.press(screen.getByLabelText('Close'))
  expect(mockBack).toHaveBeenCalled()
})

it('returns to the home screen when there is nowhere to go back to', () => {
  // The web build allows a deep link straight to /about, and a modal opened
  // that way has no screen under it. A dismiss that called `back` alone would
  // leave the reader on a dead page.
  mockCanGoBack.mockReturnValue(false)

  const screen = renderWithProviders(<AboutScreen />)

  fireEvent.press(screen.getByLabelText('Close'))
  expect(mockBack).not.toHaveBeenCalled()
  expect(mockReplace).toHaveBeenCalledWith('/')
})

/**
 * Reads the appearance store the way a screen does.
 *
 * `renderHook` would mount a second tree; the store is a module, so reading it
 * through one render of the hook is enough and keeps the assertion about the
 * store rather than about a second component.
 */
function renderHookOnStore() {
  let result = { mode: '' }

  function Probe() {
    const appearance = useAppearance()
    result = { mode: appearance.mode }
    return null
  }

  renderWithProviders(<Probe />)
  return { result }
}

/** Reads the region store the way `renderHookOnStore` reads the appearance. */
function renderRegionOnStore() {
  let result = { code: '', chosen: false }

  function Probe() {
    const region = useRegion()
    result = { code: region.code, chosen: region.chosen }
    return null
  }

  renderWithProviders(<Probe />)
  return result
}

/** Reads the language store the same way. */
function renderLanguageOnStore() {
  let result: string | null = ''

  function Probe() {
    result = useLanguage().code
    return null
  }

  renderWithProviders(<Probe />)
  return result
}

it('ticks on a new theme, and not on the one already picked', () => {
  const screen = renderWithProviders(<AboutScreen />)

  act(() => {
    fireEvent.press(screen.getByTestId('mode-dark'))
  })
  expect(mockHaptic).toHaveBeenCalledTimes(1)
  expect(mockHaptic).toHaveBeenCalledWith('select')

  act(() => {
    fireEvent.press(screen.getByTestId('mode-dark'))
  })
  expect(mockHaptic).toHaveBeenCalledTimes(1)
})

describe('the usage data switch', () => {
  afterEach(() => {
    delete process.env.EXPO_PUBLIC_POSTHOG_PROJECT
  })

  it('is not there in a build with no PostHog project', () => {
    const screen = renderWithProviders(<AboutScreen />)

    expect(screen.queryByTestId('usage-switch')).toBeNull()
  })

  it('turns the usage data off in the store the app reads', async () => {
    process.env.EXPO_PUBLIC_POSTHOG_PROJECT = 'phc_test'
    const screen = renderWithProviders(<AboutScreen />)

    act(() => {
      fireEvent.press(screen.getByTestId('usage-switch'))
    })

    await waitFor(async () =>
      expect(await AsyncStorage.getItem(ANALYTICS_KEY)).toBe('{"enabled":false}'),
    )
  })
})

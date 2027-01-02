// Reanimated ships its own Jest mock. Without it, any component that calls a
// Reanimated hook throws, which is every card in this app.
require('react-native-reanimated').setUpTests()

// AsyncStorage is a native module, so it does not exist in Jest. The package
// ships this mock, which keeps the values in memory for the life of the file.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
)

// The device region comes from a native module. A fixed locale keeps every
// test on one country, and a test that needs another sets the mock itself.
jest.mock('expo-localization', () => ({
  getLocales: jest.fn(() => [{ languageTag: 'en-US', regionCode: 'US' }]),
}))

// All eight stores live for the life of the process, and a Jest module registry
// is shared by every test in a file. Without this, the second render of a screen
// in one file reads the first render's answer and never calls the mocked API, a
// film saved by one test is still saved in the next, a theme mode chosen by
// one test is still applied in the next, and a search button measured by one
// test is where the next test's search sheet starts.
const { clearCache } = require('./lib/resourceCache')
const { resetWatchlist } = require('./lib/watchlist')
const { resetAppearance } = require('./lib/appearance')
const { resetRegion } = require('./lib/region')
const { resetLanguage } = require('./lib/language')
const { clearSearchOrigin } = require('./lib/searchOrigin')
const { resetAnalytics } = require('./lib/analytics')
const AsyncStorage = require('@react-native-async-storage/async-storage')

// lib/tips imports lib/pip and lib/linkPreview, which read their native modules
// as they load. A require at the top loads them before a test file can mock
// `expo`, and lib/pip.test.ts then gets the copy without the module. So it
// loads at the first test, and only once: a second require after a
// `jest.resetModules()` loads a second copy of the module graph, and that
// breaks lib/tmdb.test.ts.
let tips

beforeEach(async () => {
  clearCache()
  resetWatchlist()
  resetAppearance()
  resetRegion()
  resetLanguage()
  tips ??= require('./lib/tips')
  tips.resetTips()
  clearSearchOrigin()
  resetAnalytics()
  // The mock keeps its own values as well, so the store and the device copy
  // have to be emptied together.
  await AsyncStorage.clear()
})

// expo-network's native module is a stub here, and its stub listener has no
// `remove`. A connected device with no events is what every screen test
// expects; lib/network.test.ts drives the real store with its own mock.
jest.mock('expo-network', () => ({
  addNetworkStateListener: () => ({ remove: () => {} }),
  getNetworkStateAsync: () => Promise.resolve({}),
}))

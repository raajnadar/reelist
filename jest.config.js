// All projects write their transform cache here rather than to the system
// temporary directory. A repository path can be restored in CI, which turns a
// cold run into a warm one. See .github/workflows/ci.yml.
const cacheDirectory = '<rootDir>/.jest-cache'

// `jest-expo` supplies the Expo SDK 58 preset: the React Native transform, the
// module mocks, and the platform-aware resolver. Do not replace it with a plain
// `babel-jest` setup — the app imports native modules that only this preset
// stubs.
// The proxy is server code, not app code. It uses the Web Request/Response API
// that Node supplies and the React Native preset does not, so it runs as its
// own project in a node environment. `yarn test` still runs every project.
const proxyProject = {
  displayName: 'proxy',
  cacheDirectory,
  testEnvironment: 'node',
  testMatch: ['<rootDir>/proxy/**/*.test.ts'],
  // babel-preset-expo is already a dependency and strips the types. The proxy
  // imports nothing from the app, so it needs no other transform.
  transform: {
    '^.+\\.ts$': ['babel-jest', { presets: ['babel-preset-expo'] }],
    '^.+\\.js$': ['babel-jest', { presets: ['babel-preset-expo'] }],
  },
  // `@material/material-color-utilities` ships ESM only, so the poster colour
  // route needs it transformed. Every other package stays as it is.
  transformIgnorePatterns: ['node_modules/(?!@material/material-color-utilities/)'],
}

const appProject = {
  displayName: 'app',
  preset: 'jest-expo',
  cacheDirectory,

  // The preset ignores node_modules by default, but every React Native package
  // ships untranspiled ESM. These have to go through Babel or the run fails on
  // an `import` statement.
  // `@rootnative/*` and `@material/material-color-utilities` are ESM-only, and
  // the theme pulls in both. They are the two entries here that are not part of
  // the stock Expo list. `standard-navigation` is part of the stock list: it is
  // an ESM-only package that expo-router imports from its own entry point.
  transformIgnorePatterns: [
    'node_modules/(?!(?:jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|standard-navigation|@rootnative/.*|@material/material-color-utilities)',
    // The Reanimated Babel plugin is part of the transformer, so transforming it
    // makes Babel report a reentrant plugin. Same for the RN Babel preset. Both
    // entries come from the jest-expo preset, which the line above replaces.
    '/node_modules/react-native-reanimated/plugin/',
    '/node_modules/@react-native/babel-preset/',
  ],

  // `@rootnative/*` ships ESM only — the package `main` is an `.mjs` file with
  // no CommonJS build. Jest's default transform matches .js/.jsx/.ts/.tsx only,
  // so without these two entries the .mjs is loaded raw and the run dies on its
  // first `import`. `transformIgnorePatterns` alone does not help: a file that
  // no transform matches is never transformed, allowed or not.
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'mjs', 'json', 'node'],
  transform: {
    '^.+\\.mjs$': 'babel-jest',
  },

  // See jest.resolver.js: Reanimated and Worklets need their inert files in
  // Jest, and that only happens through a resolver.
  resolver: '<rootDir>/jest.resolver.js',

  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],

  // `dist/` holds the exported web build, which contains a copy of the bundled
  // source. Without this, Jest finds those copies and runs each test twice.
  testPathIgnorePatterns: [
    '<rootDir>/node_modules/',
    '<rootDir>/dist/',
    '<rootDir>/.expo/',
    // The proxy and the DOM tests have their own projects.
    '<rootDir>/proxy/',
    '\\.dom\\.test\\.',
  ],
}

// A test that hydrates the static web export needs a DOM. Since Jest 30,
// jsdom makes `window` non-configurable, and the React Native setup of the
// app project redefines `window` and throws. The `jest-expo` web preset has
// a DOM and does not load that setup.
const domProject = {
  displayName: 'dom',
  preset: 'jest-expo/web',
  cacheDirectory,
  testMatch: ['<rootDir>/{app,components,lib}/**/*.dom.test.ts?(x)'],
  // The preset maps `react-native` to react-native-web. The web build runs on
  // `@rootnative/web` (see metro.config.js), so the tests run on it too. It
  // ships ESM, so it needs the Babel pass of the app project.
  moduleNameMapper: {
    '^react-native$': '@rootnative/web-expo',
    '^react-native-web$': '@rootnative/web-expo',
    '^react-native-web/(.*)$': '@rootnative/web-expo/$1',
  },
  transformIgnorePatterns: appProject.transformIgnorePatterns,
  // `renderHook` renders through `react-test-renderer`, which logs a
  // deprecation error unless this flag is set. The React Native setup sets it
  // for the app project.
  globals: { IS_REACT_NATIVE_TEST_ENVIRONMENT: true },
}

module.exports = {
  projects: [appProject, domProject, proxyProject],

  // Jest defaults to one worker for each core but one. That is the wrong shape
  // for this suite: every worker is a separate process, so each one transforms
  // and requires the whole React Native module graph again. The duplicated work
  // costs more than the parallelism returns. Measured on 8 cores, 328 tests:
  //
  //   workers     | cold cache | warm cache
  //   ------------|------------|-----------
  //   7 (default) |       87 s |      20 s
  //   4           |       56 s |      19 s
  //   2           |       51 s |      21 s
  //
  // Two workers still hold two projects in flight, and a machine with more
  // cores gains nothing here.
  maxWorkers: 2,
  collectCoverageFrom: [
    'lib/**/*.ts',
    'components/**/*.tsx',
    'app/**/*.tsx',
    'proxy/api/**/*.ts',
  ],
}

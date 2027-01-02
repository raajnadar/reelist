import { AppBar } from '@rootnative/components/appbar'
import { Button } from '@rootnative/components/button'
import { Chip } from '@rootnative/components/chip'
import { Divider } from '@rootnative/components/divider'
import { Menu } from '@rootnative/components/menu'
import { PortalHost } from '@rootnative/components/portal'
import { Switch } from '@rootnative/components/switch'
import { Typography } from '@rootnative/components/typography'
import componentsPackage from '@rootnative/components/package.json'
import { PageHead } from '@rootnative/seo/expo-router'
import { metadataFor, noindexMeta } from '../lib/head'
import {
  useBreakpoint,
  useTheme,
  useWindowDimensions,
  type ThemeMode,
} from '@rootnative/core'
import corePackage from '@rootnative/core/package.json'
import { Motion, Stagger } from '@rootnative/inertia'
import inertiaPackage from '@rootnative/inertia/package.json'
import { Link, type Href } from 'expo-router'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { TmdbLogo } from '../components/TmdbLogo'
import {
  analyticsConfigured,
  setAnalyticsEnabled,
  useAnalyticsPreference,
} from '../lib/analytics'
import { setMode, useAppearance } from '../lib/appearance'
import { haptic } from '../lib/haptics'
import { LANGUAGE_OPTIONS, languageName, setLanguage, useLanguage } from '../lib/language'
import { REGIONS, deviceRegion, regionName, setRegion, useRegion } from '../lib/region'
import { NEW_TAB } from '../lib/share'
import { BUTTON_SIZE } from '../lib/buttonSize'
import { useRootScreenRole } from '../lib/useRootScreenRole'
import { useWebKey } from '../lib/useWebKey'
import { useGoBack } from '../lib/useGoBack'

export const generateMetadata = () => metadataFor(noindexMeta('About'))

const DOCS_URL = 'https://rootnative.org/ui/'
const SOURCE_URL = 'https://github.com/raajnadar/reelist'
const TMDB_URL = 'https://www.themoviedb.org/'

/**
 * The notice the TMDB API terms require, word for word. Do not rewrite it in
 * the style of the rest of the screen.
 */
const TMDB_NOTICE =
  'This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.'

/**
 * The card's width on anything wider than a phone, and the widest the text ever
 * runs inside it.
 *
 * Left unbounded on a desktop monitor a paragraph ran past 1400 px, about three
 * times a readable measure. The same number does both jobs, so the column and
 * the card that holds it can never disagree.
 */
const MAX_WIDTH = 640

/** The tallest the card grows on a wide screen, as a share of the window. */
const MAX_HEIGHT_RATIO = 0.86

/**
 * How dark the area around the card goes.
 *
 * The MD3 `scrim` role is a solid colour — black in every theme — and the spec
 * applies it at 32%. Painted at full strength it does exactly what it looks
 * like it should not: it hides the film screen behind the card, which is the
 * one thing a transparent modal was chosen to keep.
 */
const SCRIM_OPACITY = 0.32

/**
 * The portal host of the card, for its menus and the tooltip of its bar. The
 * route is a `transparentModal`, and on iOS the root host is under the modal,
 * so an overlay there is out of view.
 */
const ABOUT_HOST = 'about'

/**
 * The web link to the repository of a package. Not its `homepage`: a package
 * can point that at its docs site, as the ui packages do, and the list below
 * promises the source.
 */
function repoUrl(pkg: { repository: { url: string } }) {
  return pkg.repository.url.replace(/^git\+/, '').replace(/\.git$/, '')
}

/**
 * The three packages, and the version of each one that is running.
 *
 * The version is read from the package rather than written here. All three
 * publish `./package.json` in their exports, so this is the number actually
 * installed and it cannot fall out of step with a copy in this file.
 */
const PACKAGES: { name: string; version: string; repo: string; role: string }[] = [
  {
    name: '@rootnative/core',
    version: corePackage.version,
    repo: repoUrl(corePackage),
    role: 'The theme: colour, type, spacing, and corners.',
  },
  {
    name: '@rootnative/components',
    version: componentsPackage.version,
    repo: repoUrl(componentsPackage),
    role: 'The parts: buttons, cards, chips, dialogs, and more.',
  },
  {
    name: '@rootnative/inertia',
    version: inertiaPackage.version,
    // A different repository from the two above, which is worth showing rather
    // than flattening: the animation layer ships on its own release cycle.
    repo: repoUrl(inertiaPackage),
    role: 'The movement: every fade, slide, and press.',
  },
]

const MODES: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

/**
 * The settings sheet: the light and dark control first, then what the app is
 * and what draws it, below a rule for the reader who wants it.
 */
export default function AboutScreen() {
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const { mode } = useAppearance()
  const region = useRegion()
  const language = useLanguage()
  const usage = useAnalyticsPreference()

  /**
   * The countries the menu offers: the device's own first, then the list.
   *
   * The device country is offered even when the list does not hold it, so a
   * reader in a country the list skips is not locked out of their own. It is
   * built here rather than in the store, because it is a fact about this menu
   * rather than about the region.
   */
  const device = deviceRegion()
  const others = REGIONS.filter((r) => r.code !== device)

  /**
   * A phone gets the whole window; anything wider gets a card.
   *
   * `useBreakpoint` is the library's own reading of the window size class.
   * Below `medium` a centred card with margins would be a worse full-screen
   * page, so on a phone the card simply fills the space and drops its corner.
   */
  const roomy = useBreakpoint() !== 'compact'
  const { height } = useWindowDimensions()

  /**
   * The card's corner.
   *
   * `cornerNone` rather than a literal 0: a phone's card meets the screen edge
   * on every side, and a rounded corner there would cut a notch out of the
   * page and show the film screen through it.
   */
  const cardRadius = roomy ? theme.shape.cornerExtraLarge : theme.shape.cornerNone

  const dismiss = useGoBack()
  useWebKey('Escape', dismiss)
  const landmark = useRootScreenRole()

  return (
    /*
      The route is a `transparentModal`, so this view is painted over the film
      screen rather than instead of it. Everything the reader sees here — the
      scrim, the card, its corner — is drawn below, which is why the corner can
      come from the theme the card is about to change.
    */
    <View style={styles.layer} role={landmark}>
      <PageHead title="About" noindex />
      {/*
        The scrim. A press on it dismisses, which is what a reader expects of
        the dark area around a dialog, and it is the reason this is a Pressable
        rather than a plain view with a background colour.

        On a phone the card covers it completely, so it is only ever reachable
        where it is also visible.
      */}
      <Pressable
        onPress={dismiss}
        testID="about-scrim"
        // Out of the accessibility tree on purpose. It is a second way to do
        // what the close button already does, so announcing it would give a
        // screen reader two controls with one meaning and no way to tell them
        // apart. Pointer users get the shortcut; everyone keeps the button.
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        focusable={false}
        style={[
          styles.scrim,
          { backgroundColor: theme.colors.scrim, opacity: SCRIM_OPACITY },
        ]}
      />

      <Motion.View
        initial={{ opacity: 0, translateY: 16 }}
        animate={{ opacity: 1, translateY: 0 }}
        transition="enter"
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.background,
            borderRadius: cardRadius,
          },
          roomy
            ? { width: MAX_WIDTH, maxHeight: Math.round(height * MAX_HEIGHT_RATIO) }
            : styles.cardFull,
        ]}
      >
        {/*
          A close cross, not a back arrow. This is a modal, so the reader
          dismisses it; a back arrow would promise a place to go back to.

          Only the phone's full-height card meets the status bar, so only it
          takes `insetTop`. The bar reads the inset from the SafeAreaProvider,
          so it is correct on the first paint of this `transparentModal`.
        */}
        <AppBar
          title="About Reelist"
          insetTop={!roomy}
          canGoBack
          navigationIcon="close"
          onBackPress={dismiss}
          tooltipHostName={ABOUT_HOST}
        />

        <Motion.ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 32 }]}
        >
          {/*
          The reading column. `alignItems: 'center'` on the content container
          would shrink every child to its own text width, so the centring is
          done by a wrapper that still claims the full width up to the cap.
        */}
          <View style={styles.column}>
            {/*
            One cascade for the whole screen, so the sections arrive in reading
            order instead of together.
          */}
            <Stagger interval={70}>
              <Motion.View
                initial={{ opacity: 0, translateY: 12 }}
                animate={{ opacity: 1, translateY: 0 }}
                transition="enter"
                style={styles.modes}
              >
                <Typography variant="titleMedium" style={styles.modesTitle}>
                  Light and dark
                </Typography>
                <View style={styles.chips}>
                  {MODES.map((item) => (
                    <Chip
                      key={item.value}
                      variant="filter"
                      selected={item.value === mode}
                      onPress={() => {
                        if (item.value !== mode) haptic('select')
                        setMode(item.value)
                      }}
                      testID={`mode-${item.value}`}
                    >
                      {item.label}
                    </Chip>
                  ))}
                </View>
                <Typography
                  variant="bodySmall"
                  color={theme.colors.onSurfaceVariant}
                  style={styles.note}
                >
                  The app follows your device setting until you change it here.
                </Typography>
              </Motion.View>

              {/*
                The language of the films the reader wants first. It leads the
                home screen with a row in that language and starts the genre
                grid on it. The text of the app does not change.
              */}
              <Motion.View
                initial={{ opacity: 0, translateY: 12 }}
                animate={{ opacity: 1, translateY: 0 }}
                transition="enter"
                style={styles.section}
              >
                <Typography variant="titleMedium" style={styles.modesTitle}>
                  Films first in
                </Typography>
                <View style={styles.chips}>
                  <Menu
                    maxHeight={320}
                    hostName={ABOUT_HOST}
                    testID="language-menu"
                    anchor={
                      <Chip
                        variant="assist"
                        leadingIcon="translate"
                        testID="language-chip"
                        accessibilityLabel={`Preferred film language: ${
                          language.code ? languageName(language.code) : 'No preference'
                        }. Change`}
                      >
                        {language.code ? languageName(language.code) : 'No preference'}
                      </Chip>
                    }
                  >
                    <Menu.Item
                      label="No preference"
                      leadingIcon={language.code ? undefined : 'check'}
                      selected={!language.code}
                      onPress={() => setLanguage(null)}
                      testID="language-none"
                    />
                    <Divider />
                    {LANGUAGE_OPTIONS.map((item) => (
                      <Menu.Item
                        key={item.value}
                        label={item.label}
                        leadingIcon={item.value === language.code ? 'check' : undefined}
                        selected={item.value === language.code}
                        onPress={() => setLanguage(item.value)}
                        testID={`language-${item.value}`}
                      />
                    ))}
                  </Menu>
                </View>
                <Typography
                  variant="bodySmall"
                  color={theme.colors.onSurfaceVariant}
                  style={styles.note}
                >
                  The home screen leads with popular films in this language, and the genre
                  grid starts on it.
                </Typography>
              </Motion.View>

              {/*
                The country the watch providers are read for. A menu rather
                than chips, because the list is long, and capped in height so
                it scrolls rather than filling the window.
              */}
              <Motion.View
                initial={{ opacity: 0, translateY: 12 }}
                animate={{ opacity: 1, translateY: 0 }}
                transition="enter"
                style={styles.section}
              >
                <Typography variant="titleMedium" style={styles.modesTitle}>
                  Where to watch
                </Typography>
                <View style={styles.chips}>
                  <Menu
                    maxHeight={320}
                    hostName={ABOUT_HOST}
                    testID="region-menu"
                    anchor={
                      <Chip
                        variant="assist"
                        leadingIcon="map-marker-outline"
                        testID="region-chip"
                        accessibilityLabel={`Region: ${regionName(region.code)}. Change`}
                      >
                        {regionName(region.code)}
                      </Chip>
                    }
                  >
                    <Menu.Item
                      label={`Follow device (${regionName(device)})`}
                      leadingIcon={region.chosen ? undefined : 'check'}
                      selected={!region.chosen}
                      onPress={() => setRegion(null)}
                      testID="region-device"
                    />
                    <Divider />
                    {others.map((item) => (
                      <Menu.Item
                        key={item.code}
                        label={item.name}
                        leadingIcon={
                          region.chosen && item.code === region.code ? 'check' : undefined
                        }
                        selected={region.chosen && item.code === region.code}
                        onPress={() => setRegion(item.code)}
                        testID={`region-${item.code}`}
                      />
                    ))}
                  </Menu>
                </View>
                <Typography
                  variant="bodySmall"
                  color={theme.colors.onSurfaceVariant}
                  style={styles.note}
                >
                  Streaming services differ by country. The app follows your device region
                  until you pick one here.
                </Typography>
              </Motion.View>

              {/*
                Only in a build that has a PostHog project. A switch that
                changes nothing is worse than no switch.
              */}
              {analyticsConfigured() ? (
                <Motion.View
                  initial={{ opacity: 0, translateY: 12 }}
                  animate={{ opacity: 1, translateY: 0 }}
                  transition="enter"
                  style={styles.section}
                >
                  <Typography variant="titleMedium" style={styles.modesTitle}>
                    Usage data
                  </Typography>
                  <View style={styles.usage}>
                    <Typography variant="bodyLarge" style={styles.usageLabel}>
                      Share anonymous usage data
                    </Typography>
                    <Switch
                      value={usage.enabled}
                      onValueChange={(enabled) => {
                        haptic('select')
                        setAnalyticsEnabled(enabled)
                      }}
                      accessibilityLabel="Share anonymous usage data"
                      testID="usage-switch"
                    />
                  </View>
                  <Typography
                    variant="bodySmall"
                    color={theme.colors.onSurfaceVariant}
                    style={styles.note}
                  >
                    Reelist counts the screens you open and some actions, such as a save
                    or a share. It sends no name and no search text. The privacy policy
                    tells you more.
                  </Typography>
                </Motion.View>
              ) : null}

              {/*
                The part for a developer. No heading of its own: the app bar
                already says "About Reelist".
              */}
              <Motion.View
                initial={{ opacity: 0, translateY: 12 }}
                animate={{ opacity: 1, translateY: 0 }}
                transition="enter"
                style={styles.aboutHead}
              >
                <Divider style={styles.rule} />
                <Typography variant="bodyMedium" color={theme.colors.onSurfaceVariant}>
                  Reelist is a film browser. Look up a film, watch the trailer, read about
                  the cast, and keep the ones you want to see later. One app runs on
                  iPhone, on Android, and in a web browser.
                </Typography>
                <Typography
                  variant="bodyMedium"
                  color={theme.colors.onSurfaceVariant}
                  style={styles.para}
                >
                  Every button, card, and chip in it is drawn by RootNative UI, a toolkit
                  for React Native apps. It starts with Google’s Material Design 3 and
                  lets you replace it.
                </Typography>
              </Motion.View>

              <Section title="Three packages" lead="Press a name to open its source.">
                {PACKAGES.map((item) => (
                  <View key={item.name} style={styles.package}>
                    <View style={styles.packageHead}>
                      <Link href={item.repo as Href} asChild>
                        <Pressable
                          accessibilityRole="link"
                          accessibilityLabel={`${item.name} on GitHub`}
                          testID={`repo-${item.name}`}
                          hrefAttrs={NEW_TAB}
                        >
                          <Typography variant="titleSmall" color={theme.colors.primary}>
                            {item.name}
                          </Typography>
                        </Pressable>
                      </Link>
                      <Typography
                        variant="labelSmall"
                        color={theme.colors.onSurfaceVariant}
                      >
                        {item.version}
                      </Typography>
                    </View>
                    <Typography variant="bodySmall" color={theme.colors.onSurfaceVariant}>
                      {item.role}
                    </Typography>
                  </View>
                ))}
              </Section>

              <Section title="Film data">
                <Link href={TMDB_URL} asChild>
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel="TMDB website"
                    testID="tmdb-logo"
                    hrefAttrs={NEW_TAB}
                    style={styles.tmdbLogo}
                  >
                    <TmdbLogo />
                  </Pressable>
                </Link>
                <Typography
                  variant="bodySmall"
                  color={theme.colors.onSurfaceVariant}
                  style={styles.note}
                >
                  {TMDB_NOTICE}
                </Typography>
              </Section>

              <Section title="Read more">
                <View style={styles.links}>
                  <Link href={DOCS_URL} asChild>
                    <Button
                      variant="tonal"
                      size={BUTTON_SIZE.inline}
                      leadingIcon="book-open-variant"
                      hrefAttrs={NEW_TAB}
                    >
                      RootNative UI documentation
                    </Button>
                  </Link>
                  {/*
                  This app, not the library. Everything the page claims is in
                  one small repository, so a reader can go and check it — the
                  same reason each look prints the call that builds it.
                */}
                  <Link href={SOURCE_URL} asChild>
                    <Button
                      variant="outlined"
                      size={BUTTON_SIZE.inline}
                      leadingIcon="github"
                      hrefAttrs={NEW_TAB}
                    >
                      Reelist on GitHub
                    </Button>
                  </Link>
                  {/* `dismissTo` closes this sheet first, so the policy opens in
                      the group under it, not in a second copy of the group
                      above the sheet. See app/_layout.tsx. */}
                  <Link href="/privacy" dismissTo asChild>
                    <Button
                      variant="outlined"
                      size={BUTTON_SIZE.inline}
                      leadingIcon="shield-lock-outline"
                    >
                      Privacy policy
                    </Button>
                  </Link>
                </View>
              </Section>
            </Stagger>
          </View>
        </Motion.ScrollView>
      </Motion.View>

      <PortalHost name={ABOUT_HOST} testID="about-host" />
    </View>
  )
}

/**
 * One block of the page: a rule, a heading, an optional lead, and the control.
 *
 * It is a `Motion.View` so that `<Stagger>` in the screen above can give it a
 * slot in the cascade. A plain View would hold the section's content but take
 * no delay of its own, and the whole page would arrive at once.
 */
function Section({
  title,
  lead,
  children,
}: {
  title: string
  lead?: string
  children: ReactNode
}) {
  const theme = useTheme()

  return (
    <Motion.View
      initial={{ opacity: 0, translateY: 12 }}
      animate={{ opacity: 1, translateY: 0 }}
      transition="enter"
      style={styles.section}
    >
      <Divider style={styles.rule} />
      <Typography variant="titleMedium">{title}</Typography>
      {lead ? (
        <Typography
          variant="bodySmall"
          color={theme.colors.onSurfaceVariant}
          style={styles.lead}
        >
          {lead}
        </Typography>
      ) : null}
      {children}
    </Motion.View>
  )
}

const styles = StyleSheet.create({
  // Centres the card over the scrim. The layer itself stays transparent: the
  // navigator already made this route see-through.
  layer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  card: { overflow: 'hidden' },
  cardFull: { flex: 1, alignSelf: 'stretch' },
  body: { paddingHorizontal: 16, paddingTop: 8, alignItems: 'center' },
  column: { width: '100%', maxWidth: MAX_WIDTH },
  // No rule above it, unlike a section: nothing comes before it on the page.
  modes: { marginTop: 8 },
  modesTitle: { marginBottom: 12 },
  section: { marginTop: 28 },
  aboutHead: { marginTop: 28 },
  rule: { marginBottom: 16 },
  lead: { marginTop: 4, marginBottom: 12 },
  para: { marginTop: 10 },
  note: { marginTop: 10 },
  package: { marginTop: 12, gap: 2 },
  packageHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  tmdbLogo: { alignSelf: 'flex-start', paddingVertical: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  usage: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  usageLabel: { flex: 1 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
})

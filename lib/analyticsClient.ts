import PostHog from 'posthog-react-native'

/**
 * What lib/analytics.ts needs from PostHog. The Android and iOS apps get this
 * file. The web gets lib/analyticsClient.web.ts, which uses the browser SDK.
 */
export type AnalyticsClient = {
  capture: (event: string, properties: Record<string, string | number>) => void
  screen: (route: string, path: string) => void
  setEnabled: (enabled: boolean) => void
}

/**
 * The SDK keeps a random installation ID and the unsent events in a file of
 * the app. `optOut` is kept there too, so a reader who turned the switch off
 * stays off before lib/analytics.ts reads its own copy.
 *
 * Only events go out. `personProfiles: 'never'` makes each event anonymous,
 * and the other options stop the requests for feature flags and surveys. The
 * SDK has no session replay, no touch capture, and no error capture unless an
 * option turns it on.
 */
export function createClient(project: string, host: string): AnalyticsClient {
  const posthog = new PostHog(project, {
    host,
    personProfiles: 'never',
    preloadFeatureFlags: false,
    disableRemoteFeatureFlags: true,
    disableSurveys: true,
    setDefaultPersonProperties: false,
    // The privacy page says that nothing finds a location from the IP address.
    disableGeoip: true,
    // "Application Opened" has the link that opened the app, and a search
    // link holds the search text.
    before_send: (event) => {
      delete event.properties?.url
      return event
    },
  })

  return {
    capture: (event, properties) => {
      posthog.capture(event, properties)
    },
    screen: (route, path) => {
      void posthog.screen(route, { route, path })
    },
    setEnabled: (enabled) => {
      void (enabled ? posthog.optIn() : posthog.optOut())
    },
  }
}

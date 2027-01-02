// The slim build has the event code only: no autocapture, no session replay,
// and no surveys. It is half the size of the default build.
import posthog from 'posthog-js/dist/module.slim'
import type { AnalyticsClient } from './analyticsClient'

/**
 * An address with no query and no fragment. The search page keeps the search
 * text in its query, and a referrer can hold the search text of another site.
 */
const withoutQuery = (value: unknown): unknown =>
  typeof value === 'string' && /^https?:\/\//.test(value) ? value.split(/[?#]/)[0] : value

function cleanAddresses(properties: Record<string, unknown> | undefined): void {
  if (!properties) return
  for (const name of Object.keys(properties)) {
    properties[name] = withoutQuery(properties[name])
  }
}

/**
 * `persistence: 'memory'` keeps the visitor ID in the page only. The SDK
 * writes no cookie and nothing to the storage of the browser, so the site
 * needs no cookie notice, and each page load is a new visitor to PostHog.
 *
 * The switch is `before_send`, not `opt_out_capturing`, because the opt-out
 * of the SDK writes its own entry to the storage of the browser.
 */
export function createClient(project: string, host: string): AnalyticsClient {
  let sending = true

  posthog.init(project, {
    api_host: host,
    persistence: 'memory',
    person_profiles: 'never',
    autocapture: false,
    // lib/analytics.ts sends each page view, with the path and no query.
    capture_pageview: false,
    capture_pageleave: true,
    // The page leave event can hold how far the reader scrolled.
    disable_scroll_properties: true,
    disable_session_recording: true,
    disable_surveys: true,
    advanced_disable_flags: true,
    // The SDK can load more of its code from PostHog at run time. This stops it.
    disable_external_dependency_loading: true,
    before_send: (event) => {
      if (!sending || !event) return null
      cleanAddresses(event.properties)
      cleanAddresses(event.$set)
      cleanAddresses(event.$set_once)
      // The title at this moment is the title of the page before.
      delete event.properties.title
      // The privacy page says that nothing finds a location from the IP
      // address. The browser SDK has no option for this, only the property.
      event.properties.$geoip_disable = true
      return event
    },
  })

  return {
    capture: (event, properties) => {
      posthog.capture(event, properties)
    },
    screen: (route, path) => {
      // The route effect runs before Expo Router changes the browser address.
      // After the delay, the SDK reads the new address for the properties it
      // adds. The address given here does not depend on the delay.
      setTimeout(() => {
        posthog.capture('$pageview', {
          $current_url: window.location.origin + path,
          $pathname: path,
          route,
          path,
        })
      }, 0)
    },
    setEnabled: (enabled) => {
      sending = enabled
    },
  }
}

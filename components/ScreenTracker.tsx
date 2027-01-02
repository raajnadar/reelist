import { usePathname, useSegments } from 'expo-router'
import { useEffect } from 'react'
import {
  screenRoute,
  syncAnalytics,
  trackScreen,
  useAnalyticsPreference,
} from '../lib/analytics'

/**
 * Reports each screen the reader opens to lib/analytics.ts, and starts the
 * analytics when the choice of the reader is known.
 *
 * A component with no output, not a hook in the root layout: the path changes
 * on each navigation, and a hook there would render the whole layout again.
 */
export function ScreenTracker() {
  const path = usePathname()
  const route = screenRoute(useSegments())
  const { enabled, loaded } = useAnalyticsPreference()

  useEffect(syncAnalytics, [enabled, loaded])

  useEffect(() => {
    trackScreen(route, path)
  }, [route, path])

  return null
}

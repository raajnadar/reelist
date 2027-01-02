/**
 * Loads the PostHog client in a chunk of its own, so the entry bundle of the
 * web does not hold the SDK.
 *
 * A file of its own, because Jest cannot run a dynamic import. A test
 * replaces this file.
 */
export const loadClient = () => import('./analyticsClient')

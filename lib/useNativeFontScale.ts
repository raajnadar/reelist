import { useWindowDimensions } from '@rootnative/core'
import { Platform } from 'react-native'

/**
 * How much the system text size scales text on a phone: 1 at the default
 * size. A box that reserves room for lines of text multiplies its height by
 * this, so it grows with its text, and a row of cards stays level.
 *
 * Always 1 on web. The static export renders each page at a scale of 1, and
 * a box that grew after hydration would move the rows under the reader. At a
 * large browser font size a card with a one-line title is a little shorter
 * there, which is the accepted cost.
 */
export function useNativeFontScale(): number {
  const { fontScale } = useWindowDimensions()
  return Platform.OS === 'web' ? 1 : fontScale
}

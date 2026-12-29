import { useEffect, useState } from 'react'
import { AccessibilityInfo } from 'react-native'

/**
 * Whether VoiceOver or TalkBack is on. Always false on the web, where no API
 * tells.
 */
export function useScreenReader() {
  const [enabled, setEnabled] = useState(false)

  useEffect(() => {
    let live = true
    void AccessibilityInfo.isScreenReaderEnabled().then((on) => {
      if (live) setEnabled(on)
    })
    const subscription = AccessibilityInfo.addEventListener(
      'screenReaderChanged',
      setEnabled,
    )
    return () => {
      live = false
      subscription.remove()
    }
  }, [])

  return enabled
}

/**
 * @jest-environment jsdom
 */
import { act } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { useAutoplay } from './useAutoplay'

// React DOM, not React Native, for the reason lib/useServerPainted.dom.test.tsx
// records: the subject is the static web export.
/* eslint-disable @typescript-eslint/no-require-imports */
const { renderToString } = require('react-dom/server.node') as {
  renderToString: (node: ReactNode) => string
}
const { hydrateRoot } = require('react-dom/client') as {
  hydrateRoot: (
    container: Element,
    node: ReactNode,
    options: { onRecoverableError: (error: unknown) => void },
  ) => { unmount: () => void }
}
/* eslint-enable @typescript-eslint/no-require-imports */

let mockReduceMotion = false
const mockAnimate = jest.fn()
const mockProgress = { set: jest.fn() }

jest.mock('@rootnative/inertia', () => ({
  useAnimator: () => mockAnimate,
  useMotionValue: () => mockProgress,
  useShouldReduceMotion: () => mockReduceMotion,
}))
jest.mock('@rootnative/inertia/reanimated', () => ({ cancelAnimation: jest.fn() }))
jest.mock('./motion', () => ({ AUTOPLAY_MS: 1000, transitions: { autoplay: {} } }))
jest.mock('expo-router', () => ({ useIsFocused: () => true }))

function Carousel() {
  const { enabled } = useAutoplay(true, 0, () => {})
  return <div>{enabled ? <button>Pause</button> : null}</div>
}

/** The export has no reader, so the page is always written with motion on. */
async function openExport(reduceMotion: boolean) {
  mockReduceMotion = false
  const root = document.createElement('div')
  root.innerHTML = renderToString(<Carousel />)
  const serverNode = root.firstChild

  mockReduceMotion = reduceMotion
  const mismatches: unknown[] = []
  await act(async () => {
    hydrated.push(
      hydrateRoot(root, <Carousel />, {
        onRecoverableError: (error) => mismatches.push(error),
      }),
    )
  })

  return { root, serverNode, mismatches }
}

const hydrated: { unmount: () => void }[] = []

beforeEach(() => mockAnimate.mockClear())

afterEach(async () => {
  await act(async () => {
    for (const root of hydrated.splice(0)) root.unmount()
  })
})

it('hydrates with reduced motion on, then takes the pause button out', async () => {
  const { root, serverNode, mismatches } = await openExport(true)

  expect(mismatches).toEqual([])
  expect(root.firstChild).toBe(serverNode)
  expect(root.querySelector('button')).toBeNull()
  expect(mockAnimate).not.toHaveBeenCalled()
})

it('keeps the pause button and starts the wait with motion on', async () => {
  const { root, mismatches } = await openExport(false)

  expect(mismatches).toEqual([])
  expect(root.querySelector('button')).not.toBeNull()
  expect(mockAnimate).toHaveBeenCalled()
})

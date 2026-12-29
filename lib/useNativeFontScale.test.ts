import { renderHook } from '@testing-library/react-native'
import { Platform } from 'react-native'
import { useNativeFontScale } from './useNativeFontScale'

const mockWindow = { width: 402, height: 874, scale: 3, fontScale: 1.35 }

jest.mock('@rootnative/core', () => ({
  ...jest.requireActual('@rootnative/core'),
  useWindowDimensions: () => mockWindow,
}))

const os = Platform.OS

afterEach(() => {
  Platform.OS = os
})

it('follows the system text size on iOS', () => {
  Platform.OS = 'ios'
  const { result } = renderHook(() => useNativeFontScale())

  expect(result.current).toBe(1.35)
})

it('follows the system text size on Android', () => {
  Platform.OS = 'android'
  const { result } = renderHook(() => useNativeFontScale())

  expect(result.current).toBe(1.35)
})

it('stays 1 on web, as the static export renders', () => {
  Platform.OS = 'web'
  const { result } = renderHook(() => useNativeFontScale())

  expect(result.current).toBe(1)
})

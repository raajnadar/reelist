import { Image } from 'expo-image'
import { Platform, StyleSheet } from 'react-native'
import { renderWithProviders } from '../lib/test-utils'
import { RemoteImage } from './RemoteImage'

/**
 * The wrapper carries the whole reason the app left the React Native `Image`
 * behind. Every setting here is invisible when it is wrong: a dropped
 * `recyclingKey` shows the previous film's poster on a fast scroll, a dropped
 * `cachePolicy` decodes the same poster on every appearance, and a dropped
 * `transition` makes the picture appear at full opacity on one frame. None of
 * the three fails a type check or throws.
 */

const props = () =>
  renderWithProviders(
    <RemoteImage
      uri="https://image.tmdb.org/t/p/w342/a.jpg"
      alt="Dune"
      recyclingKey="42"
    />,
  ).UNSAFE_getByType(Image).props

it('blanks a recycled view rather than keeping the previous film on screen', () => {
  expect(props().recyclingKey).toBe('42')
})

// A poster appears in a row, again in the search grid, and again on the detail
// screen. The expo-image default is `disk`, which decodes it each time.
it('keeps decoded images in memory', () => {
  expect(props().cachePolicy).toBe('memory-disk')
})

it('cross-dissolves the picture in rather than snapping it', () => {
  expect(props().transition).toBeGreaterThan(0)
})

// expo-image writes the web `alt` attribute from `accessibilityLabel`, not
// from `alt`, so the name has to be on both.
it('names the picture for a screen reader and for the web alt attribute', () => {
  expect(props().alt).toBe('Dune')
  expect(props().accessibilityLabel).toBe('Dune')
})

it('crops to fill the box it is given', () => {
  expect(props().contentFit).toBe('cover')
})

// The box has to be a filled shape while it waits, not a hole in the layout.
// There is no blurhash to place there: TMDB sends none.
it('sits on a surface colour before the bytes arrive', () => {
  expect(StyleSheet.flatten(props().style).backgroundColor).toBeTruthy()
})

// The caller's style comes second, so a call site can still set its own.
it('lets the call site override the background', () => {
  const screen = renderWithProviders(
    <RemoteImage
      uri="https://image.tmdb.org/t/p/w342/a.jpg"
      alt="Dune"
      recyclingKey="42"
      style={{ backgroundColor: '#123456' }}
    />,
  )

  const style = StyleSheet.flatten(screen.UNSAFE_getByType(Image).props.style)

  expect(style.backgroundColor).toBe('#123456')
})

// `high` is reserved for the one picture a screen is built around, so the
// default must not claim it.
it('downloads at normal priority unless the call site asks for more', () => {
  expect(props().priority).toBe('normal')
})

// On the web, expo-image mounts its image in an effect, so a static page holds
// no `<img>` for it. A picture with a size is a plain `<img>` there instead.
describe('on the web', () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'web')
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  const imgs = (size?: { width: number; height: number }) =>
    renderWithProviders(
      <RemoteImage
        uri="https://image.tmdb.org/t/p/w500/a.jpg"
        alt="Dune poster"
        recyclingKey="42"
        priority="high"
        size={size}
      />,
    ).UNSAFE_root.findAll((node) => node.type === 'img')

  it('draws a plain img with the file size and the alt text', () => {
    const [img] = imgs({ width: 500, height: 750 })

    expect(img.props).toMatchObject({
      src: 'https://image.tmdb.org/t/p/w500/a.jpg',
      alt: 'Dune poster',
      width: 500,
      height: 750,
      loading: 'eager',
      fetchPriority: 'high',
    })
    // The style has to reset the file size, or a `flex: 1` picture does not
    // stretch and an aspect ratio does nothing. A raw img also has none of the
    // View defaults: without `minHeight: 0` it shows the top of a shorter frame.
    expect(img.props.style).toMatchObject({ width: 'auto', height: 'auto', minHeight: 0 })
  })

  it('lists the files for the browser to pick from', () => {
    const [img] = renderWithProviders(
      <RemoteImage
        uri="https://image.tmdb.org/t/p/w342/a.jpg"
        alt="Dune poster"
        recyclingKey="42"
        size={{ width: 342, height: 513 }}
        files={[
          { source: 'https://image.tmdb.org/t/p/w185/a.jpg', width: 185 },
          { source: 'https://image.tmdb.org/t/p/w342/a.jpg', width: 342 },
        ]}
        sizes="160px"
      />,
    ).UNSAFE_root.findAll((node) => node.type === 'img')

    expect(img.props).toMatchObject({
      srcSet:
        'https://image.tmdb.org/t/p/w185/a.jpg 185w, https://image.tmdb.org/t/p/w342/a.jpg 342w',
      sizes: '160px',
    })
  })

  it('keeps expo-image for a picture with no size', () => {
    expect(imgs()).toHaveLength(0)
  })
})

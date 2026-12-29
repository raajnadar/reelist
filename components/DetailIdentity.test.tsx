import { Platform } from 'react-native'
import { mockMovieDetail } from '../lib/mock'
import { renderWithProviders } from '../lib/test-utils'
import type { MovieDetail } from '../lib/types'
import { DetailIdentity } from './DetailIdentity'

const posterImg = (movie: MovieDetail) =>
  renderWithProviders(
    <DetailIdentity movie={movie} posterWidth={112} posterSizes="112px" wide={false} />,
  ).UNSAFE_root.findAll(
    (node) => node.type === 'img' && node.props['data-testid'] === 'detail-poster',
  )[0]

describe('the poster on the web', () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'web')
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('lets the browser pick the file', () => {
    const { srcSet, sizes } = posterImg(mockMovieDetail).props

    expect(srcSet).toMatch(/\/w342\/\S+ 342w, \S+\/w500\/\S+ 500w$/)
    expect(sizes).toBe('112px')
  })

  // The masthead then shows the w500 poster, and a second file of it would be
  // a second download.
  it('keeps the file of the masthead for a film with no backdrop', () => {
    const { src, srcSet } = posterImg({ ...mockMovieDetail, backdrop_path: null }).props

    expect(src).toContain('/w500/')
    expect(srcSet).toBeUndefined()
  })
})

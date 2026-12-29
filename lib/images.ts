const IMAGE_BASE = 'https://image.tmdb.org/t/p'

/**
 * The pixel size of a file, from the TMDB ratios: a backdrop is 16:9, and a
 * poster or a profile is 2:3. The `w` and `h` sizes fix one side. The share
 * tags in lib/head.ts and the web `<img>` in RemoteImage read them.
 */
export type ImageSize = { width: number; height: number }

export const BACKDROP_W780: ImageSize = { width: 780, height: 439 }
export const POSTER_W342: ImageSize = { width: 342, height: 513 }
export const POSTER_W500: ImageSize = { width: 500, height: 750 }
export const PROFILE_H632: ImageSize = { width: 421, height: 632 }

/** One file of a picture that TMDB has in more sizes. The web `srcset` lists them. */
export type ImageFile = { source: string; width: number }

/**
 * TMDB returns a path fragment (`/abc.jpg`), not a URL. Pick the smallest size
 * that fits the slot — `original` is multiple megabytes per image and stalls a
 * horizontal row.
 */
export const posterUrl = (path: string | null, size: 'w342' | 'w500' = 'w342') =>
  path ? `${IMAGE_BASE}/${size}${path}` : null

/**
 * The poster files that the browser picks from, by the pixel density of the
 * screen.
 *
 * The largest file of each list is the one that a phone always got. A larger
 * one looks a little sharper at three pixels per point, but it has twice the
 * bytes (w342 is about 44 KB, w500 85 KB, and w780 189 KB), and a phone is
 * the screen with the slowest connection.
 */
const posterFiles = (path: string | null, widths: readonly (185 | 342 | 500)[]) =>
  path
    ? widths.map((width): ImageFile => ({
        source: `${IMAGE_BASE}/w${width}${path}`,
        width,
      }))
    : undefined

/** The files of a poster in a row or a grid. */
export const cardPosterFiles = (path: string | null) => posterFiles(path, [185, 342])

/** The files of a poster in the carousel, and of the blurred copy behind it. */
export const carouselPosterFiles = (path: string | null) => posterFiles(path, [342, 500])

/** The pixel density above which `w342` is too small for the widest carousel card, 320 px. */
export const CAROUSEL_W500_DENSITY = 1.07

/**
 * The `sizes` of a carousel poster. It names the width of the file, not of the
 * card. The browser gives a picture the natural size that `sizes` names, and
 * the Largest Contentful Paint counts no more than that. With the card width,
 * the blurred still of the static page counted as smaller than the live layer
 * that replaces it, so the paint moved to after hydration.
 */
export const CAROUSEL_POSTER_SIZES = `(min-resolution: ${CAROUSEL_W500_DENSITY}dppx) 500px, 342px`

/**
 * A backdrop, or any other landscape still.
 *
 * `w780` fills the masthead and a gallery thumbnail. `w1280` is for the viewer,
 * where the picture is the whole screen and a phone held sideways shows it at
 * over 800 points wide. `original` is left out on purpose: TMDB stores some
 * backdrops at 3840 wide, and that is megabytes per swipe.
 */
export const backdropUrl = (path: string | null, size: 'w780' | 'w1280' = 'w780') =>
  path ? `${IMAGE_BASE}/${size}${path}` : null

/** The files of a masthead backdrop, for `HERO_SIZES`. */
export const heroFiles = (path: string | null): ImageFile[] | undefined =>
  path
    ? [
        { source: `${IMAGE_BASE}/w780${path}`, width: 780 },
        { source: `${IMAGE_BASE}/w1280${path}`, width: 1280 },
      ]
    : undefined

/**
 * The `sizes` of the masthead, which spans the window.
 *
 * Below 600 px it names half the width. A phone has three pixels per point, so
 * the full width gives it `w1280`, 219 KB in place of 91 KB, for the picture
 * that is the Largest Contentful Paint of the page.
 */
export const HERO_SIZES = '(max-width: 599px) 50vw, 100vw'

/**
 * A person's headshot. TMDB serves profile images from the same base, in its
 * own set of sizes: `w185` fills the cast card, and `h632` is the only larger
 * one TMDB offers for a profile.
 */
export const profileUrl = (path: string | null, size: 'w185' | 'h632' = 'w185') =>
  path ? `${IMAGE_BASE}/${size}${path}` : null

/**
 * A streaming service logo. TMDB serves logos from the same base, square, in
 * its own set of sizes. `w92` fills the tile in the watch providers row at
 * twice its point size.
 */
export const logoUrl = (path: string | null, size: 'w92' | 'w154' = 'w92') =>
  path ? `${IMAGE_BASE}/${size}${path}` : null

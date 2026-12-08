import type { CollectionEntry } from 'astro:content'

type DocsEntry = CollectionEntry<'docs'>

/**
 * Check whether a docs page gets its own Open Graph image.
 * Splash pages, such as 404, keep the site-wide one from the config.
 * @param entry - Docs entry.
 * @returns Whether the page has its own image.
 */
export function hasOgImage(entry: DocsEntry) {
  return entry.data.template !== 'splash'
}

/**
 * Get the path of the page's image, served by `src/pages/og/[...slug].jpg.ts`.
 * @param entry - Docs entry.
 * @returns Image path.
 */
export function getOgImagePath(entry: DocsEntry) {
  // The home page has the id `index` in the collection, and an empty one in the route data
  return `/og/${entry.id || 'index'}.jpg`
}

/**
 * Get the title of a page for social cards: the `<title>` from the frontmatter,
 * which says more than the heading, or the heading itself, without the name
 * of the site, which `og:site_name` gives.
 * @param entry - Docs entry.
 * @returns Page title.
 */
export function getOgTitle(entry: DocsEntry) {
  const title = entry.data.head.find(tag => tag.tag === 'title')?.content ?? entry.data.title

  // The name of the site ends a `<title>` after a bar
  return title.replace(/ \| [^|]+$/, '')
}

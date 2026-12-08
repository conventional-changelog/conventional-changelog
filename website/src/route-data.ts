import { defineRouteMiddleware } from '@astrojs/starlight/route-data'
import {
  getOgImagePath,
  getOgTitle,
  hasOgImage
} from './og-image.ts'

/**
 * Gives social cards the full title of a page and its own image in place of
 * the site-wide one from the config, and search engines the name of the site.
 */
export const onRequest = defineRouteMiddleware(({ locals, site }) => {
  const route = locals.starlightRoute
  const title = getOgTitle(route.entry)
  // Starlight takes og:title from the short heading of the page
  const contents = new Map([['og:title', title]])

  if (hasOgImage(route.entry)) {
    const image = new URL(getOgImagePath(route.entry), site).href

    contents.set('og:image', image)
    contents.set('og:image:alt', title)
    contents.set('twitter:image', image)
    contents.set('twitter:image:alt', title)
  }

  // The home page has an empty id
  if (!route.id) {
    contents.set('og:type', 'website')
    // Google takes the site name for search results from WebSite structured data on the home page
    route.head.push({
      tag: 'script',
      attrs: {
        type: 'application/ld+json'
      },
      content: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: route.siteTitle,
        url: new URL('/', site).href
      })
    })
  }

  // The config tags may be shared between pages, so they are replaced, not changed
  route.head = route.head.map((tag) => {
    const name = tag.attrs?.['property'] ?? tag.attrs?.['name']
    const content = typeof name === 'string' && contents.get(name)

    return content
      ? {
        ...tag,
        attrs: {
          ...tag.attrs,
          content
        }
      }
      : tag
  })
})

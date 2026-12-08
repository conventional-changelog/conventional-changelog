import { getCollection } from 'astro:content'
import { OGImageRoute } from 'astro-og-canvas'
import {
  getOgTitle,
  hasOgImage
} from '../../og-image.ts'

const fonts = './node_modules/@fontsource'
const entries = await getCollection('docs', hasOgImage)
// The longest word, in characters, that a line of the title surely fits:
// conventional-changelog-writer does, conventional-recommended-bump does not
const LONGEST_TITLE_WORD = 28

// Word joiners keep words with a hyphen, such as conventional-commits-parser, on one line
function joinHyphens(word: string) {
  return word.replace(/(\w)-(\w)/g, '$1\u2060-\u2060$2')
}

// A package name too long for a line of the title breaks once: after the slash of its scope,
// or after its last hyphen that keeps the first part within a line, as conventional-changelog-
// and conventionalcommits
function breakLongWord(word: string) {
  let at = word.indexOf('/') + 1

  if (!at) {
    for (const { index } of word.matchAll(/-/g)) {
      if (index < LONGEST_TITLE_WORD) {
        at = index + 1
      }
    }
  }

  return at
    ? `${joinHyphens(word.slice(0, at))}\u200B${joinHyphens(word.slice(at))}`
    : word
}

// No-break spaces keep JS API together, a dash from starting a line and a word from ending the text alone
function keepWords(text: string, longestWord = Infinity) {
  return text
    .split(' ')
    .map(word => (word.length > longestWord ? breakLongWord(word) : joinHyphens(word)))
    .join(' ')
    .replaceAll('JS API', 'JS\u00A0API')
    .replaceAll(' - ', '\u00A0- ')
    .replace(/ (\S+)$/, '\u00A0$1')
}

// The image that social networks and chats show for a link to a page, at /og/<page id>.jpg
export const {
  getStaticPaths,
  GET
} = await OGImageRoute({
  pages: Object.fromEntries(entries.map(entry => [
    entry.id,
    {
      title: keepWords(getOgTitle(entry), LONGEST_TITLE_WORD),
      description: keepWords(entry.data.description ?? '')
    }
  ])),
  // The route has the extension, so `trailingSlash` does not apply to it
  getSlug: id => id,
  getImageOptions: (_id, { title, description }) => ({
    title,
    description,
    // CanvasKit draws no SVG, so this is the glyph of src/assets/changelog-light.svg, 72 px tall,
    // with the name in Inter ExtraBold and the domain in JetBrains Mono Medium, at the size
    // the image shows them
    logo: {
      path: './src/assets/og-logo.png'
    },
    // The paper of the light theme
    bgGradient: [[251, 251, 248]],
    // A title of two lines and a description of three still fit in the image with these sizes
    padding: 64,
    font: {
      title: {
        color: [28, 26, 23],
        size: 60,
        lineHeight: 1.1,
        weight: 'ExtraBold',
        families: ['Inter']
      },
      // Space Grotesk Regular: its files of every weight give the family this name
      description: {
        color: [87, 83, 76],
        size: 30,
        lineHeight: 1.35,
        families: ['Space Grotesk Light']
      }
    },
    fonts: [
      `${fonts}/inter/files/inter-latin-800-normal.woff2`,
      `${fonts}/space-grotesk/files/space-grotesk-latin-400-normal.woff2`
    ],
    format: 'JPEG',
    quality: 90
  })
})

import { defineConfig } from 'astro/config'
import { unified } from '@astrojs/markdown-remark'
import starlight from '@astrojs/starlight'
import llmsTxt from 'starlight-llms-txt'
import { viewTransitions } from 'astro-vtbot/starlight-view-transitions'
import { rehypeNormalizeContent } from './rehype.js'

const isProduction = process.env.NODE_ENV === 'production'

export default defineConfig({
  site: 'https://conventional-changelog.js.org',
  markdown: {
    processor: unified({
      rehypePlugins: [rehypeNormalizeContent]
    })
  },
  integrations: [
    starlight({
      title: 'Conventional Changelog',
      description: 'Generate a changelog from git metadata.',
      favicon: '/favicon.svg',
      head: [
        {
          tag: 'meta',
          attrs: {
            name: 'format-detection',
            content: 'telephone=no'
          }
        },
        {
          tag: 'meta',
          attrs: {
            property: 'og:image',
            content: 'https://conventional-changelog.js.org/og-image.jpg'
          }
        },
        {
          tag: 'meta',
          attrs: {
            property: 'og:image:width',
            content: '1200'
          }
        },
        {
          tag: 'meta',
          attrs: {
            property: 'og:image:height',
            content: '630'
          }
        },
        {
          tag: 'meta',
          attrs: {
            property: 'og:image:type',
            content: 'image/jpeg'
          }
        },
        {
          tag: 'meta',
          attrs: {
            property: 'og:image:alt',
            content: 'Conventional Changelog: generate a changelog from your git history'
          }
        },
        {
          tag: 'meta',
          attrs: {
            name: 'twitter:image',
            content: 'https://conventional-changelog.js.org/og-image.jpg'
          }
        },
        {
          tag: 'meta',
          attrs: {
            name: 'twitter:image:alt',
            content: 'Conventional Changelog: generate a changelog from your git history'
          }
        },
        isProduction && {
          tag: 'script',
          attrs: {
            src: 'https://cloud.umami.is/script.js',
            'data-website-id': '22ee47a3-93bb-4233-a9c6-c2be27cacb0a',
            defer: true
          }
        },
        {
          tag: 'meta',
          attrs: {
            name: 'google-site-verification',
            content: 'JbpBLn9A_qAr4OqSunPoFWeahyME9dMplBMUsaOK_I4'
          }
        }
      ].filter(Boolean),
      // Social cards of the pages: full titles and their own images in place of the site-wide one above
      routeMiddleware: './src/route-data.ts',
      social: [
        {
          label: 'GitHub',
          icon: 'github',
          href: 'https://github.com/conventional-changelog/conventional-changelog'
        }
      ],
      editLink: {
        baseUrl: 'https://github.com/conventional-changelog/conventional-changelog/edit/master/website/'
      },
      plugins: [
        llmsTxt({
          description: 'Conventional Changelog generates a CHANGELOG.md from git commits that follow Conventional Commits or the Angular convention, and recommends the next semver bump. It is a family of Node.js packages with command-line tools and a JavaScript API.',
          details: [
            '- For most projects `conventional-changelog` with a preset is enough: `conventional-changelog -p conventionalcommits` prepends a section for the commits since the last semver tag to `CHANGELOG.md`, and `-r 0` regenerates the whole file from the history.',
            '- A preset encodes a commit convention: `conventional-changelog-conventionalcommits` for Conventional Commits and `conventional-changelog-angular` for the Angular convention. `standard-changelog` is `conventional-changelog` with the Angular preset built in.',
            '- `conventional-recommended-bump` reads the commits since the last release and recommends a major, minor or patch bump.',
            '- The tools are built from packages that work on their own: `conventional-commits-parser` parses commit messages into objects, `conventional-commits-filter` drops reverted commits, `conventional-changelog-writer` renders commits into a changelog, `@conventional-changelog/git-client` reads commits and semver tags from git, `conventional-changelog-preset-loader` loads presets by name, and `@conventional-changelog/template` holds the Markdown helpers of the templates.'
          ].join('\n'),
          // A set per way to use it: the tools that write a changelog, or the packages they are built from
          customSets: [
            {
              label: 'Changelog tools',
              description: 'generating a changelog and the next version with conventional-changelog, standard-changelog, conventional-recommended-bump and the presets',
              paths: [
                'getting-started',
                'conventional-changelog/**',
                'standard-changelog/**',
                'version-bump/**',
                'presets/**'
              ]
            },
            {
              label: 'Internal packages',
              description: 'the parser, filter, writer, git client, preset loader and template helpers the tools are built from, for a pipeline of your own',
              paths: [
                'commits-parser/**',
                'commits-filter/**',
                'changelog-writer/**',
                'git-client/**',
                'preset-loader/**',
                'template/**'
              ]
            }
          ],
          // The tools with their CLI first, then the packages in the order of the pipeline
          promote: [
            'index',
            'getting-started',
            'conventional-changelog',
            'conventional-changelog/cli',
            'conventional-changelog/**',
            'presets/conventional-commits/**',
            'presets/angular/**',
            'standard-changelog',
            'standard-changelog/cli',
            'standard-changelog/**',
            'version-bump',
            'version-bump/cli',
            'version-bump/**',
            'commits-parser/**',
            'commits-filter/**',
            'changelog-writer/**',
            'git-client/**',
            'preset-loader/**',
            'template/**'
          ],
          demote: ['getting-started/complete-guide', 'getting-started/agent-skills'],
          // The abridged set keeps the reference: the complete guide teaches Conventional Commits in general
          exclude: ['getting-started/complete-guide']
        }),
        viewTransitions()
      ],
      sidebar: [
        {
          label: 'Getting Started',
          items: [{
            autogenerate: {
              directory: 'getting-started'
            }
          }]
        },
        {
          label: 'Conventional Changelog',
          items: [{
            autogenerate: {
              directory: 'conventional-changelog'
            }
          }]
        },
        {
          label: 'Standard Changelog',
          items: [{
            autogenerate: {
              directory: 'standard-changelog'
            }
          }]
        },
        {
          label: 'Version Bump',
          items: [{
            autogenerate: {
              directory: 'version-bump'
            }
          }]
        },
        {
          label: 'Presets',
          items: [
            {
              label: 'Conventional Commits',
              items: [{
                autogenerate: {
                  directory: 'presets/conventional-commits'
                }
              }]
            },
            {
              label: 'Angular',
              items: [{
                autogenerate: {
                  directory: 'presets/angular'
                }
              }]
            }
          ]
        },
        {
          label: 'Internal Packages',
          collapsed: true,
          items: [
            {
              label: 'Commits Parser',
              items: [{
                autogenerate: {
                  directory: 'commits-parser'
                }
              }]
            },
            {
              label: 'Commits Filter',
              items: [{
                autogenerate: {
                  directory: 'commits-filter'
                }
              }]
            },
            {
              label: 'Changelog Writer',
              items: [{
                autogenerate: {
                  directory: 'changelog-writer'
                }
              }]
            },
            {
              label: 'Preset loader',
              items: [{
                autogenerate: {
                  directory: 'preset-loader'
                }
              }]
            },
            {
              label: 'Git client',
              items: [{
                autogenerate: {
                  directory: 'git-client'
                }
              }]
            },
            {
              label: 'Template',
              items: [{
                autogenerate: {
                  directory: 'template'
                }
              }]
            }
          ]
        }
      ],
      customCss: ['./src/styles/global.css'],
      expressiveCode: {
        themes: ['github-dark-high-contrast', 'github-light-default'],
        frames: {
          extractFileNameFromCode: false
        }
      }
    })
  ]
})

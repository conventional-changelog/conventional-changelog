import {
  describe,
  it,
  expect
} from 'vitest'
import {
  delay,
  throughObj,
  toArray
} from '../../../tools/index.js'
import { defaultCommitTransform } from './options.js'
import { formatDate } from './utils.js'
import {
  writeChangelogStream,
  writeChangelogString
} from './writers.js'

const todayUtc = formatDate(new Date())
const commits = [
  {
    hash: '9b1aff905b638aa274a5fc8f88662df446d374bd',
    header: 'feat(scope): broadcast $destroy event on scope destruction',
    body: null,
    footer: 'Closes #1',
    notes: [
      {
        title: 'BREAKING NEWS',
        text: 'breaking news'
      }
    ],
    references: [
      {
        action: 'Closes',
        owner: null,
        repository: null,
        prefix: '#',
        issue: '1',
        raw: '#1'
      },
      {
        action: 'Closes',
        owner: null,
        repository: null,
        prefix: '#',
        issue: '2',
        raw: '#2'
      },
      {
        action: 'Closes',
        owner: null,
        repository: null,
        prefix: '#',
        issue: '3',
        raw: '#3'
      }
    ]
  },
  {
    hash: '13f31602f396bc269076ab4d389cfd8ca94b20ba',
    header: 'fix(ng-list): Allow custom separator',
    body: 'bla bla bla',
    footer: 'BREAKING CHANGE: some breaking change',
    notes: [
      {
        title: 'BREAKING CHANGE',
        text: 'some breaking change'
      }
    ],
    references: []
  },
  {
    hash: '2064a9346c550c9b5dbd17eee7f0b7dd2cde9cf7',
    header: 'perf(template): tweak',
    body: 'My body.',
    footer: '',
    notes: [],
    references: []
  },
  {
    hash: '5f241416b79994096527d319395f654a8972591a',
    header: 'refactor(name): rename this module to conventional-changelog-writer',
    body: '',
    footer: '',
    notes: [],
    references: []
  }
]

describe('conventional-changelog-writer', () => {
  function getStream() {
    const upstream = throughObj()

    for (const commit of commits) {
      upstream.write(commit)
    }

    upstream.end()
    return upstream
  }

  describe('writers', () => {
    describe('no commits', () => {
      it('should still work if there is no commits', async () => {
        let i = 0
        const upstream = throughObj()

        upstream.end()

        for await (let chunk of upstream.pipe(writeChangelogStream())) {
          chunk = chunk.toString()
          expect(chunk).toBe(`## (${todayUtc})\n`)
          i++
        }

        expect(i).toBe(1)
      })
    })

    describe('link', () => {
      it('should auto link if `context.repository`, `context.commit` and `context.issue` are truthy', async () => {
        let i = 0
        const context = {
          version: '0.5.0',
          title: 'this is a title',
          host: 'https://github.com',
          repository: 'a/b'
        }
        const changelog = await writeChangelogString(commits, context)

        expect(changelog).toContain('https://github.com/a/b/commits/13f3160')

        for await (let chunk of getStream().pipe(writeChangelogStream(context))) {
          chunk = chunk.toString()
          expect(chunk).toContain('https://github.com/a/b/commits/13f3160')
          i++
        }

        expect(i).toBe(1)
      })

      it('should auto link if `context.repoUrl`, `context.commit` and `context.issue` are truthy', async () => {
        let i = 0
        const context = {
          version: '0.5.0',
          title: 'this is a title',
          repoUrl: 'https://github.com/a/b'
        }
        const changelog = await writeChangelogString(commits, context)

        expect(changelog).toContain('https://github.com/a/b/commits/13f3160')

        for await (let chunk of getStream().pipe(writeChangelogStream(context))) {
          chunk = chunk.toString()
          expect(chunk.toString()).toContain('https://github.com/a/b/commits/13f3160')
          i++
        }

        expect(i).toBe(1)
      })

      it('should not auto link', async () => {
        let i = 0
        const changelog = await writeChangelogString(commits, {})

        expect(changelog).not.toContain('https://github.com/a/b/commits/13f3160')

        for await (let chunk of getStream().pipe(writeChangelogStream())) {
          chunk = chunk.toString()
          expect(chunk.toString()).not.toContain('https://github.com/a/b/commits/13f3160')
          i++
        }

        expect(i).toBe(1)
      })

      it('should not link references', async () => {
        let i = 0
        const context = {
          version: '0.5.0',
          title: 'this is a title',
          host: 'https://github.com',
          repository: 'a/b',
          linkReferences: false
        }
        const changelog = await writeChangelogString(commits, context)

        expect(changelog).not.toContain('https://github.com/a/b/commits/13f3160')

        for await (let chunk of getStream().pipe(writeChangelogStream(context))) {
          chunk = chunk.toString()
          expect(chunk).not.toContain('https://github.com/a/b/commits/13f3160')
          i++
        }

        expect(i).toBe(1)
      })
    })

    describe('transform', () => {
      it('should transform the commit with context', async () => {
        let i = 0
        let called = false

        await writeChangelogString(commits, {}, {
          transform(commit, context) {
            expect(context).toMatchObject({
              commit: 'commits',
              issue: 'issues',
              date: todayUtc
            })
            called = true
            return commit
          }
        })
        expect(called).toBe(true)

        for await (const commit of getStream().pipe(writeChangelogStream({}, {
          transform(commit, context) {
            expect(context).toMatchObject({
              commit: 'commits',
              issue: 'issues',
              date: todayUtc
            })

            return commit
          }
        }))) {
          commit.toString()
          i++
        }

        expect(i).toBe(1)
      })

      it('should leave the original commits objects unchanged', async () => {
        expect(commits[1].notes[0].title).toBe('BREAKING CHANGE')
        await writeChangelogString(commits, {}, {
          transform(commit) {
            return {
              notes: commit.notes.map(note => ({
                ...note,
                title: note.title === 'BREAKING CHANGE'
                  ? 'BREAKING CHANGES'
                  : note.title
              }))
            }
          }
        })
        // the original commit should not be changed
        expect(commits[1].notes[0].title).toBe('BREAKING CHANGE')
      })

      it('should merge with the provided transform object', async () => {
        let i = 0
        const changelog = await writeChangelogString(commits, {}, {
          transform(commit, context, options) {
            return {
              ...defaultCommitTransform(commit, context, options),
              notes: commit.notes.map(note => ({
                ...note,
                title: note.title === 'BREAKING CHANGE'
                  ? 'BREAKING CHANGES'
                  : note.title
              }))
            }
          }
        })

        expect(changelog).toContain('13f3160')
        expect(changelog).toContain('BREAKING CHANGES')
        expect(changelog).not.toContain('13f31602f396bc269076ab4d389cfd8ca94b20ba')

        for await (let chunk of getStream().pipe(writeChangelogStream({}, {
          transform(commit, context, options) {
            return {
              ...defaultCommitTransform(commit, context, options),
              notes: commit.notes.map(note => ({
                ...note,
                title: note.title === 'BREAKING CHANGE'
                  ? 'BREAKING CHANGES'
                  : note.title
              }))
            }
          }
        }))) {
          chunk = chunk.toString()

          expect(chunk).toContain('13f3160')
          expect(chunk).toContain('BREAKING CHANGES')
          expect(chunk).not.toContain('13f31602f396bc269076ab4d389cfd8ca94b20ba')

          i++
        }

        expect(i).toBe(1)
      })

      it('should ignore the commit if tranform returns `null`', async () => {
        let i = 0
        const changelog = await writeChangelogString(commits, {}, {
          transform() {
            return null
          }
        })

        expect(changelog).toBe(`## (${todayUtc})\n`)

        for await (let chunk of getStream().pipe(writeChangelogStream({}, {
          transform() {
            return null
          }
        }))) {
          chunk = chunk.toString()
          expect(chunk).toBe(`## (${todayUtc})\n`)

          i++
        }

        expect(i).toBe(1)
      })

      it('should support tranform commits async', async () => {
        const changelog = await writeChangelogString(commits, {}, {
          async transform() {
            await delay(100)
            return {
              hash: '9b1aff905b638aa274a5fc8f88662df446d374bd',
              header: 'feat(scope): broadcast $destroy event on scope destruction',
              body: null,
              notes: [
                {
                  title: 'BREAKING CHANGE',
                  text: 'some breaking change'
                }
              ]
            }
          }
        })

        expect(changelog).toContain('broadcast $destroy event on scope destruction')
      })
    })

    describe('generate', () => {
      const commits = [
        {
          header: 'feat(scope): broadcast $destroy event on scope destruction',
          body: null,
          footer: null,
          notes: [],
          references: [],
          committerDate: '2015-04-07 14:17:05 +1000'
        },
        {
          header: 'fix(ng-list): Allow custom separator',
          body: 'bla bla bla',
          footer: null,
          notes: [],
          references: [],
          version: '1.0.1',
          committerDate: '2015-04-07 15:00:44 +1000'
        },
        {
          header: 'perf(template): tweak',
          body: 'My body.',
          footer: null,
          notes: [],
          references: [],
          committerDate: '2015-04-07 15:01:30 +1000'
        },
        {
          header: 'refactor(name): rename this module to conventional-changelog-writer',
          body: null,
          footer: null,
          notes: [],
          references: [],
          committerDate: '2015-04-08 09:43:59 +1000'
        }
      ]

      function getStream() {
        const upstream = throughObj()

        for (const commit of commits) {
          upstream.write(commit)
        }

        upstream.end()

        return upstream
      }

      it('should generate on the transformed commit', async () => {
        let i = 0
        const changelog = await writeChangelogString(commits, {
          version: '1.0.0'
        }, {
          transform(commit) {
            return {
              ...commit,
              version: '1.0.0'
            } as typeof commit
          }
        })

        expect(changelog).toContain('# 1.0.0 ')

        for await (let chunk of getStream().pipe(writeChangelogStream({
          version: '1.0.0'
        }, {
          transform(commit) {
            return {
              ...commit,
              version: '1.0.0'
            }
          }
        }))) {
          chunk = chunk.toString()
          expect(chunk).toContain('# 1.0.0 ')
          i++
        }

        expect(i).toBe(5)
      })

      describe('when a commit should be skipped', () => {
        const skippedCommit = {
          header: 'fix(scope): remove duplicate emission of $destroy',
          body: '[skip changelog]',
          footer: null,
          notes: [],
          references: [],
          committerDate: '2015-04-09 09:43:59 +1000'
        }

        it('should not appear in the generated changelog', async () => {
          const changelogWithoutSkipCommit = await writeChangelogString(commits)
          const skip = (commit: any) => (commit.header + commit.body).includes('[skip changelog]')
          const changelogWithSkip = await writeChangelogString([...commits, skippedCommit], undefined, {
            skip
          })

          expect(changelogWithSkip).toEqual(changelogWithoutSkipCommit)
        })
      })

      describe('when commits are not reversed', () => {
        it('should generate on `\'version\'` if it\'s a valid semver', async () => {
          const changelog = await writeChangelogString(commits)

          expect(changelog).toContain(`## (${todayUtc}`)
          expect(changelog).toContain('feat(scope): ')
          expect(changelog).toContain('## <small>1.0.1 (2015-04-07)</small>')
          expect(changelog).toContain('fix(ng-list): ')
          expect(changelog).toContain('perf(template): ')
          expect(changelog).toContain('refactor(name): ')

          const chunks = (await toArray(getStream().pipe(writeChangelogStream()))).map(chunk => chunk.toString())

          expect(chunks.length).toBe(2)

          expect(chunks[0]).toContain(`## (${todayUtc}`)
          expect(chunks[0]).toContain('feat(scope): ')

          expect(chunks[0]).not.toContain('fix(ng-list): ')
          expect(chunks[0]).not.toContain('perf(template): ')
          expect(chunks[0]).not.toContain('refactor(name): ')

          expect(chunks[1]).toContain('## <small>1.0.1 (2015-04-07)</small>')
          expect(chunks[1]).toContain('fix(ng-list): ')
          expect(chunks[1]).toContain('perf(template): ')
          expect(chunks[1]).toContain('refactor(name): ')

          expect(chunks[1]).not.toContain('feat(scope): ')
        })

        it('should take a string as `generateOn`', async () => {
          const commits = [
            {
              header: 'feat(scope): broadcast $destroy event on scope destruction',
              body: null,
              footer: null,
              notes: [],
              references: [],
              version: '1.0.1',
              committerDate: '2015-04-07 14:17:05 +1000'
            },
            {
              header: 'fix(ng-list): Allow custom separator',
              body: 'bla bla bla',
              footer: null,
              notes: [],
              references: [],
              version: '2.0.1',
              committerDate: '2015-04-07 15:00:44 +1000'
            },
            {
              header: 'perf(template): tweak',
              body: 'My body.',
              footer: null,
              notes: [],
              references: [],
              committerDate: '2015-04-07 15:01:30 +1000'
            },
            {
              header: 'refactor(name): rename this module to conventional-changelog-writer',
              body: null,
              footer: null,
              notes: [],
              references: [],
              version: '4.0.1',
              committerDate: '2015-04-08 09:43:59 +1000'
            }
          ]
          const upstream = throughObj()

          for (const commit of commits) {
            upstream.write(commit)
          }

          upstream.end()

          const changelog = await writeChangelogString(commits, {}, {
            generateOn: 'version'
          })

          expect(changelog).toContain(`## (${todayUtc}`)
          expect(changelog).toContain('feat(scope): broadcast $destroy event on scope destruction')
          expect(changelog).not.toContain('<a name=""></a>')
          expect(changelog).toContain('fix(ng-list): Allow custom separator')
          expect(changelog).toContain('perf(template): tweak')
          expect(changelog).toContain('refactor(name): rename this module to conventional-changelog-writer')
          expect(changelog).toContain('perf(template): tweak')

          const chunks = (await toArray(upstream.pipe(writeChangelogStream({}, {
            generateOn: 'version'
          })))).map(chunk => chunk.toString())

          expect(chunks.length).toBe(4)

          expect(chunks[0]).toContain(`## (${todayUtc}`)

          expect(chunks[0]).not.toContain('## 1.0.1 (2015-04-07)')

          expect(chunks[1]).toContain('feat(scope): broadcast $destroy event on scope destruction')
          expect(chunks[1]).not.toContain('<a name=""></a>')

          expect(chunks[2]).toContain('fix(ng-list): Allow custom separator')
          expect(chunks[2]).toContain('perf(template): tweak')

          expect(chunks[3]).toContain('refactor(name): rename this module to conventional-changelog-writer')
          expect(chunks[3]).not.toContain('perf(template): tweak')
        })

        it('should take a function as `generateOn`', async () => {
          const chunks = (await toArray(getStream().pipe(writeChangelogStream({}, {
            generateOn(commit, commits, context, options) {
              expect(commits.length).toBeTypeOf('number')
              expect(context.commit).toBe('commits')
              expect(options.groupBy).toBe('type')

              return Boolean(commit.version)
            }
          })))).map(chunk => chunk.toString())

          expect(chunks.length).toBe(2)

          expect(chunks[0]).toContain(`## (${todayUtc}`)
          expect(chunks[0]).not.toContain('## 1.0.1 (2015-04-07)')
        })

        it('should take null as `generateOn`', async () => {
          let i = 0

          for await (let chunk of getStream().pipe(writeChangelogStream({}, {
            generateOn: null
          }))) {
            chunk = chunk.toString()

            expect(chunk).toContain(`## (${todayUtc}`)

            i++
          }

          expect(i).toBe(1)
        })

        it('should fall back on `context.version` and `context.date` for version', async () => {
          const changelog = await writeChangelogString(commits, {
            version: '0.0.1',
            date: '2015-01-01'
          })

          expect(changelog).toContain('## <small>0.0.1 (2015-01-01)</small>')
          expect(changelog).toContain('## <small>1.0.1 (2015-04-07)</small>')

          const chunks = (await toArray(getStream().pipe(writeChangelogStream({
            version: '0.0.1',
            date: '2015-01-01'
          })))).map(chunk => chunk.toString())

          expect(chunks.length).toBe(2)

          expect(chunks[0]).toContain('## <small>0.0.1 (2015-01-01)</small>')

          expect(chunks[1]).toContain('## <small>1.0.1 (2015-04-07)</small>')
        })

        it('should still generate a block even if the commit is ignored', async () => {
          const chunks = (await toArray(getStream().pipe(writeChangelogStream({}, {
            transform() {
              return null
            }
          })))).map(chunk => chunk.toString())

          expect(chunks.length).toBe(2)

          expect(chunks[0]).toBe(`## (${todayUtc})\n`)

          expect(chunks[1]).toBe('\n## <small>1.0.1 (2015-04-07 15:00:44 +1000)</small>\n')
        })

        it('should include details', async () => {
          const chunks = await toArray(getStream().pipe(writeChangelogStream({}, {}, true)))

          expect(chunks.length).toBe(2)

          expect(chunks[0].log).toContain(`## (${todayUtc})\n\n`)
          expect(chunks[0].log).toContain('feat(scope): broadcast $destroy event on scope destruction')
          expect(chunks[0].keyCommit).toBe(null)

          expect(chunks[1].log).toContain('## <small>1.0.1 (2015-04-07)</small>\n\n')
          expect(chunks[1].log).toContain('fix(ng-list): Allow custom separator')
          expect(chunks[1].log).toContain('perf(template): tweak')
          expect(chunks[1].log).toContain('refactor(name): rename this module to conventional-changelog-writer')
          expect(chunks[1].keyCommit.body).toBe('bla bla bla')
          expect(chunks[1].keyCommit.committerDate).toBe('2015-04-07')
          expect(chunks[1].keyCommit.version).toBe('1.0.1')
        })

        it('should not flush when previous release is generated', async () => {
          const upstream = throughObj()

          upstream.write({
            header: 'feat(scope): broadcast $destroy event on scope destruction',
            body: null,
            footer: null,
            notes: [
              {
                title: 'BREAKING CHANGE',
                text: 'No backward compatibility.'
              }
            ],
            references: [],
            committerDate: '2015-04-07 14:17:05 +1000',
            version: 'v1.0.0'
          })
          upstream.write({
            header: 'feat(scope): broadcast $destroy event on scope destruction',
            body: null,
            footer: null,
            notes: [
              {
                title: 'BREAKING CHANGE',
                text: 'No backward compatibility.'
              }
            ],
            references: [],
            committerDate: '2015-04-07 14:17:05 +1000',
            version: 'v0.1.4'
          })
          upstream.end()

          const chunks = (await toArray(upstream.pipe(writeChangelogStream({
            version: 'v2.0.0'
          }, {
            doFlush: false
          })))).map(chunk => chunk.toString())

          expect(chunks.length).toBe(2)

          expect(chunks[0]).toContain('1.0.0')
          expect(chunks[0]).not.toContain('2.0.0')

          expect(chunks[1]).toContain('0.1.4')
        })

        it('should not flush when it is the only potential release', async () => {
          const upstream = throughObj()

          upstream.write({
            header: 'feat(scope): broadcast $destroy event on scope destruction',
            body: null,
            footer: null,
            notes: [
              {
                title: 'BREAKING CHANGE',
                text: 'No backward compatibility.'
              }
            ],
            references: [],
            committerDate: '2015-04-07 14:17:05 +1000'
          })
          upstream.end()

          for await (const chunk of upstream.pipe(writeChangelogStream({
            version: 'v2.0.0'
          }, {
            doFlush: false
          }))) {
            chunk.toString()
            throw new Error('should not flush when it is the only potential release')
          }
        })
      })

      describe('when commits are reversed', () => {
        it('should generate on `\'version\'` if it\'s a valid semver', async () => {
          const commits = [
            {
              header: 'feat(scope): broadcast $destroy event on scope destruction',
              body: null,
              footer: null,
              notes: [],
              references: [],
              version: '1.0.1',
              committerDate: '2015-04-07 14:17:05 +1000'
            },
            {
              header: 'fix(ng-list): Allow custom separator',
              body: 'bla bla bla',
              footer: null,
              notes: [],
              references: [],
              version: '2.0.1',
              committerDate: '2015-04-07 15:00:44 +1000'
            },
            {
              header: 'perf(template): tweak',
              body: 'My body.',
              footer: null,
              notes: [],
              references: [],
              committerDate: '2015-04-07 15:01:30 +1000'
            },
            {
              header: 'refactor(name): rename this module to conventional-changelog-writer',
              body: null,
              footer: null,
              notes: [],
              references: [],
              version: '4.0.1',
              committerDate: '2015-04-08 09:43:59 +1000'
            }
          ]
          const upstream = throughObj()

          for (const commit of commits) {
            upstream.push(commit)
          }

          upstream.end()

          const changelog = await writeChangelogString(commits, {}, {
            reverse: true
          })

          expect(changelog.trim()).toBe(`## <small>1.0.1 (2015-04-07)</small>

* feat(scope): broadcast $destroy event on scope destruction

## <small>2.0.1 (2015-04-07)</small>

* fix(ng-list): Allow custom separator

## <small>4.0.1 (2015-04-07)</small>

* perf(template): tweak
* refactor(name): rename this module to conventional-changelog-writer

## (${todayUtc})`)

          const chunks = (await toArray(upstream.pipe(writeChangelogStream({}, {
            reverse: true
          })))).map(chunk => chunk.toString())

          expect(chunks.length).toBe(4)

          expect(chunks[0]).toContain('## <small>1.0.1 (2015-04-07)</small>')
          expect(chunks[0]).toContain('feat(scope): ')

          expect(chunks[0]).not.toContain('perf(template): ')
          expect(chunks[0]).not.toContain('refactor(name): ')

          expect(chunks[1]).toContain('## <small>2.0.1 (2015-04-07)</small>')
          expect(chunks[1]).toContain('fix(ng-list): ')

          expect(chunks[1]).not.toContain('feat(scope): ')

          expect(chunks[2]).toContain('#')
          expect(chunks[2]).toContain('perf(template): ')
          expect(chunks[2]).toContain('refactor(name): ')

          expect(chunks[3]).toContain(`## (${todayUtc}`)
        })

        it('should ignore reverted commits', async () => {
          const commits = [
            {
              header: 'feat: first feature',
              hash: '56185b7356766d2b30cfa2406b257080272e0b7a',
              notes: [],
              references: [],
              revert: null
            },
            {
              header: 'feat: second feature',
              hash: '815a3f0717bf1dfce007bd076420c609504edcf3',
              notes: [],
              references: [],
              revert: null
            },
            {
              header: 'fix: third fix',
              hash: '74a3e4d6d25dee2c0d6483a0a3887417728cbe0a',
              notes: [],
              references: [],
              revert: null
            },
            {
              header: 'Revert "feat: first feature"',
              hash: '789d898b5f8422d7f65cc25135af2c1a95a125ac',
              notes: [],
              references: [],
              revert: {
                header: 'feat: first feature',
                hash: '56185b7356766d2b30cfa2406b257080272e0b7a'
              }
            }
          ]
          const changelog = await writeChangelogString(commits, {
            version: '1.0.0',
            date: '2015-04-07'
          }, {
            reverse: true,
            commitsSort: () => 0
          })

          expect(changelog.trim()).toBe(`## 1.0.0 (2015-04-07)

* feat: second feature 815a3f0
* fix: third fix 74a3e4d`)
        })

        it('should still generate a block even if the commit is ignored', async () => {
          const chunks = (await toArray(getStream().pipe(writeChangelogStream({}, {
            transform() {
              return null
            },
            reverse: true
          })))).map(chunk => chunk.toString())

          expect(chunks.length).toBe(2)

          expect(chunks[0]).toBe('## <small>1.0.1 (2015-04-07 15:00:44 +1000)</small>\n')

          expect(chunks[1]).toBe(`\n## (${todayUtc})\n`)
        })

        it('should generated date using formatDate option', async () => {
          const chunks = await toArray(getStream().pipe(writeChangelogStream({}, {
            formatDate() {
              return 'formatted date'
            },
            transform() {
              return null
            }
          })))

          expect(chunks.length).toBe(2)

          expect(chunks[0]).toBe(`## (formatted date)\n`)
        })

        it('should include details', async () => {
          const chunks = await toArray(getStream().pipe(writeChangelogStream({}, {
            reverse: true
          }, true)))

          expect(chunks.length).toBe(2)

          expect(chunks[0].log).toContain('## <small>1.0.1 (2015-04-07)</small>\n\n')
          expect(chunks[0].log).toContain('broadcast $destroy event on scope destruction')
          expect(chunks[0].log).toContain('fix(ng-list):')
          expect(chunks[0].keyCommit.version).toBe('1.0.1')
          expect(chunks[0].keyCommit.committerDate).toBe('2015-04-07')

          expect(chunks[1].log).toContain(`## (${todayUtc})\n\n`)
          expect(chunks[1].log).toContain('perf(template): tweak')
          expect(chunks[1].log).toContain('refactor(name): rename this module to conventional-changelog-writer')
          expect(chunks[1].keyCommit).toBe(null)
        })

        it('should not flush when previous release is generated', async () => {
          const upstream = throughObj()

          upstream.write({
            header: 'feat(scope): broadcast $destroy event on scope destruction',
            body: null,
            footer: null,
            notes: [
              {
                title: 'BREAKING CHANGE',
                text: 'No backward compatibility.'
              }
            ],
            references: [],
            committerDate: '2015-04-07 14:17:05 +1000',
            version: 'v1.0.0'
          })
          upstream.write({
            header: 'feat(scope): broadcast $destroy event on scope destruction',
            body: null,
            footer: null,
            notes: [
              {
                title: 'BREAKING CHANGE',
                text: 'No backward compatibility.'
              }
            ],
            references: [],
            committerDate: '2015-04-07 14:17:05 +1000',
            version: 'v2.0.290'
          })
          upstream.end()

          const chunks = (await toArray(upstream.pipe(writeChangelogStream({
            version: 'v2.0.0'
          }, {
            reverse: true,
            doFlush: false
          })))).map(chunk => chunk.toString())

          expect(chunks.length).toBe(2)

          expect(chunks[0]).toContain('1.0.0')
          expect(chunks[0]).not.toContain('2.0.0')

          expect(chunks[1]).toContain('2.0.290')
        })
      })

      it('should not flush when it is the only potential release', async () => {
        const upstream = throughObj()

        upstream.write({
          header: 'feat(scope): broadcast $destroy event on scope destruction',
          body: null,
          footer: null,
          notes: [
            {
              title: 'BREAKING CHANGE',
              text: 'No backward compatibility.'
            }
          ],
          references: [],
          committerDate: '2015-04-07 14:17:05 +1000'
        })
        upstream.end()

        for await (const chunk of upstream.pipe(writeChangelogStream({
          version: 'v2.0.0'
        }, {
          reverse: true,
          doFlush: false
        }))) {
          chunk.toString()
          throw new Error('should not flush when it is the only potential release')
        }
      })
    })

    it('should ignore the field if it doesn\'t exist', async () => {
      let i = 0
      const upstream = throughObj()

      upstream.write({
        header: 'bla',
        body: null,
        footer: null,
        notes: []
      })
      upstream.end()

      for await (const chunk of upstream.pipe(writeChangelogStream())) {
        expect(chunk.toString()).toBe(`## (${todayUtc})\n\n* bla\n`)
        i++
      }

      expect(i).toBe(1)
    })

    it('should sort notes on `text` by default', async () => {
      const upstream = throughObj()

      upstream.write({
        header: 'feat(scope): broadcast $destroy event on scope destruction',
        body: null,
        footer: null,
        notes: [
          {
            title: 'BREAKING CHANGE',
            text: 'No backward compatibility.'
          }
        ],
        references: [],
        committerDate: '2015-04-07 14:17:05 +1000'
      })
      upstream.write({
        header: 'fix(ng-list): Allow custom separator',
        body: 'bla bla bla',
        footer: null,
        notes: [
          {
            title: 'BREAKING CHANGE',
            text: 'Another change.'
          },
          {
            title: 'BREAKING CHANGE',
            text: 'Some breaking change.'
          }
        ],
        references: [],
        committerDate: '2015-04-07 15:00:44 +1000'
      })
      upstream.end()

      for await (const chunk of upstream.pipe(writeChangelogStream())) {
        expect(chunk.toString()).toMatch(/Another change.[\w\W]*No backward compatibility.[\w\W]*Some breaking change./)
      }
    })

    it('should not error if version is not semver', async () => {
      for await (const chunk of getStream().pipe(writeChangelogStream({
        version: 'a.b.c'
      }))) {
        expect(chunk.toString()).toContain('a.b.c')
      }
    })

    it('should callback with error on transform', async () => {
      await expect(async () => {
        for await (const chunk of getStream().pipe(writeChangelogStream({}, {
          transform() {
            throw new Error('error')
          }
        }))) {
          chunk.toString()
        }
      }).rejects.toThrow('error')
    })

    it('should callback with error on flush', async () => {
      await expect(async () => {
        for await (const chunk of getStream().pipe(writeChangelogStream({}, {
          finalizeContext() {
            throw new Error('error')
          }
        }))) {
          chunk.toString()
        }
      }).rejects.toThrow('error')
    })

    it('should show your final context', async () => {
      let context: string | null = null

      for await (const chunk of getStream().pipe(writeChangelogStream({}, {
        debug(message) {
          context = message
        }
      }))) {
        chunk.toString()
      }

      expect(context).toContain('Your final context is:\n')
    })
  })
})

import {
  describe,
  it,
  expect
} from 'vitest'
import { CommitParser } from './CommitParser.js'

const customOptions = {
  commentChar: '#',
  revertPattern: /^Revert\s"([\s\S]*)"\s*This reverts commit (.*)\.$/,
  revertCorrespondence: ['header', 'hash'],
  fieldPattern: /^-(.*?)-$/,
  headerPattern: /^(\w*)(?:\(([\w$.\-* ]*)\))?: (.*)$/,
  headerCorrespondence: [
    'type',
    'scope',
    'subject'
  ],
  noteKeywords: ['BREAKING AMEND'],
  issuePrefixes: ['#', 'gh-'],
  referenceActions: [
    'kill',
    'kills',
    'killed',
    'handle',
    'handles',
    'handled'
  ]
}

describe('conventional-commits-parser', () => {
  describe('CommitParser', () => {
    const customParser = new CommitParser(customOptions)

    describe('default options', () => {
      const parser = new CommitParser()

      it('should work', () => {
        const commit = 'feat(ng-list): Allow custom separator\n'
          + 'bla bla bla\n\n'
          + 'Closes #123\nCloses #25\nFixes #33\n'
        const result = parser.parse(commit)

        expect(result.header).toBe('feat(ng-list): Allow custom separator')
        expect(result.footer).toBe('Closes #123\nCloses #25\nFixes #33')
        expect(result.references).toEqual([
          {
            action: 'Closes',
            issue: '123',
            owner: null,
            prefix: '#',
            raw: '#123',
            repository: null
          },
          {
            action: 'Closes',
            issue: '25',
            owner: null,
            prefix: '#',
            raw: '#25',
            repository: null
          },
          {
            action: 'Fixes',
            issue: '33',
            owner: null,
            prefix: '#',
            raw: '#33',
            repository: null
          }
        ])
      })

      it('should parse references from header', () => {
        const commit = 'Subject #1'
        const result = parser.parse(commit)

        expect(result.references).toEqual([
          {
            action: null,
            issue: '1',
            owner: null,
            prefix: '#',
            raw: 'Subject #1',
            repository: null
          }
        ])
      })

      it('should match reference actions as whole words', () => {
        const commit = 'feat: add prefix #12 support\n\nCloses #1 and fixups #2'
        const result = parser.parse(commit)

        expect(result.references).toEqual([
          {
            action: null,
            issue: '12',
            owner: null,
            prefix: '#',
            raw: 'feat: add prefix #12',
            repository: null
          },
          {
            action: 'Closes',
            issue: '1',
            owner: null,
            prefix: '#',
            raw: '#1',
            repository: null
          },
          {
            action: 'Closes',
            issue: '2',
            owner: null,
            prefix: '#',
            raw: ' and fixups #2',
            repository: null
          }
        ])
      })

      it('should parse references outside of reference action sentences (#925)', () => {
        const commit = '#1 Fixes #2'
        const result = parser.parse(commit)

        expect(result.references).toEqual([
          {
            action: null,
            issue: '1',
            owner: null,
            prefix: '#',
            raw: '#1',
            repository: null
          },
          {
            action: 'Fixes',
            issue: '2',
            owner: null,
            prefix: '#',
            raw: '#2',
            repository: null
          }
        ])
      })

      it('should parse reference actions of footers followed by a colon (#1550)', () => {
        const commit = 'feat: add Polish language\n\nCloses #123\nCloses: #456\nFixes: owner/repo#7\nRefs: #4'
        const result = parser.parse(commit)

        expect(result.references).toEqual([
          {
            action: 'Closes',
            issue: '123',
            owner: null,
            prefix: '#',
            raw: '#123',
            repository: null
          },
          {
            action: 'Closes',
            issue: '456',
            owner: null,
            prefix: '#',
            raw: '#456',
            repository: null
          },
          {
            action: 'Fixes',
            issue: '7',
            owner: 'owner',
            prefix: '#',
            raw: 'owner/repo#7',
            repository: 'repo'
          },
          {
            action: null,
            issue: '4',
            owner: null,
            prefix: '#',
            raw: 'Refs: #4',
            repository: null
          }
        ])
      })

      it('should not take the type of a header for a reference action', () => {
        const result = parser.parse('fix: crash in #123')

        expect(result.references).toEqual([
          {
            action: null,
            issue: '123',
            owner: null,
            prefix: '#',
            raw: 'fix: crash in #123',
            repository: null
          }
        ])
      })

      it('should stop note text before reference footer ending with a period', () => {
        const commit = 'feat!: support type effects\n'
          + '\n'
          + 'BREAKING CHANGE: effect replaces hidden.\n'
          + '\n'
          + 'Fixes #1476.'
        const result = parser.parse(commit)

        expect(result.notes).toEqual([
          {
            title: 'BREAKING CHANGE',
            text: 'effect replaces hidden.'
          }
        ])
        expect(result.references).toEqual([
          {
            action: 'Fixes',
            issue: '1476',
            owner: null,
            prefix: '#',
            raw: '#1476',
            repository: null
          }
        ])
      })

      it('should keep reference-like sentences in note text', () => {
        const commit = 'feat!: support type effects\n'
          + '\n'
          + 'BREAKING CHANGE: effect replaces hidden.\n'
          + 'This fixes #1476.\n'
          + 'Consumers need to update their config.'
        const result = parser.parse(commit)

        expect(result.notes).toEqual([
          {
            title: 'BREAKING CHANGE',
            text: 'effect replaces hidden.\nThis fixes #1476.\nConsumers need to update their config.'
          }
        ])
        expect(result.references).toEqual([
          {
            action: 'fixes',
            issue: '1476',
            owner: null,
            prefix: '#',
            raw: '#1476',
            repository: null
          }
        ])
      })

      it('should stop note text before the next footer token', () => {
        const commit = 'feat!: support type effects\n'
          + '\n'
          + 'BREAKING CHANGE: effect replaces hidden.\n'
          + '\n'
          + 'Reviewed-by: Z'
        const result = parser.parse(commit)

        expect(result.notes).toEqual([
          {
            title: 'BREAKING CHANGE',
            text: 'effect replaces hidden.'
          }
        ])
        expect(result.footer).toBe('BREAKING CHANGE: effect replaces hidden.\n\nReviewed-by: Z')
      })

      it('should parse next custom note before checking footer tokens', () => {
        const parser = new CommitParser({
          noteKeywords: ['SECURITY', 'DEPRECATION']
        })
        const result = parser.parse(
          'feat: support custom notes\n'
          + '\n'
          + 'SECURITY: token validation was hardened.\n'
          + '\n'
          + 'DEPRECATION: legacy token fallback will be removed.'
        )

        expect(result.notes).toEqual([
          {
            title: 'SECURITY',
            text: 'token validation was hardened.'
          },
          {
            title: 'DEPRECATION',
            text: 'legacy token fallback will be removed.'
          }
        ])
      })

      it('should parse note following a footer that ended a previous note (#1577)', () => {
        const commit = 'feat: x\n'
          + '\n'
          + 'BREAKING CHANGE: a\n'
          + 'Refs: #1\n'
          + 'BREAKING CHANGE: b'
        const result = parser.parse(commit)

        expect(result.notes).toEqual([
          {
            title: 'BREAKING CHANGE',
            text: 'a'
          },
          {
            title: 'BREAKING CHANGE',
            text: 'b'
          }
        ])
        expect(result.references).toEqual([
          {
            action: null,
            issue: '1',
            owner: null,
            prefix: '#',
            raw: 'Refs: #1',
            repository: null
          }
        ])
      })

      it('should parse trailer footers without references (#773)', () => {
        const result = parser.parse(
          'test: this is a test\n'
          + '\n'
          + 'this is the body of the commit\n'
          + '\n'
          + 'Foo: Foo: this is a trailer\n'
          + 'Bar: This is the footer of the commit'
        )

        expect(result.body).toBe('this is the body of the commit')
        expect(result.footer).toBe('Foo: Foo: this is a trailer\nBar: This is the footer of the commit')
      })

      it('should not cut breaking change notes at inline references (#819)', () => {
        const result = parser.parse(
          'feat: add some cool new stuff\n'
          + '\n'
          + 'BREAKING CHANGE: We removed some boring old stuff in\n'
          + 'order to make room for the new stuff. We went back and\n'
          + 'forth on whether or not to do this in #4, so if you want\n'
          + 'more information you should check out that discussion.'
        )

        expect(result.notes).toEqual([
          {
            title: 'BREAKING CHANGE',
            text: 'We removed some boring old stuff in\n'
              + 'order to make room for the new stuff. We went back and\n'
              + 'forth on whether or not to do this in #4, so if you want\n'
              + 'more information you should check out that discussion.'
          }
        ])
        expect(result.references).toEqual([
          {
            action: null,
            issue: '4',
            owner: null,
            prefix: '#',
            raw: 'forth on whether or not to do this in #4',
            repository: null
          }
        ])
      })

      it('should not include trailers after breaking change notes (#428)', () => {
        const result = parser.parse(
          'feat!: add some cool new stuff\n'
          + '\n'
          + 'BREAKING CHANGE: this changes the API.\n'
          + '\n'
          + 'Co-authored-by: Someone <someone@example.com>'
        )

        expect(result.notes).toEqual([
          {
            title: 'BREAKING CHANGE',
            text: 'this changes the API.'
          }
        ])
        expect(result.footer).toBe(
          'BREAKING CHANGE: this changes the API.\n'
          + '\n'
          + 'Co-authored-by: Someone <someone@example.com>'
        )
      })

      it('should not treat indented `key: value` lines as footers (#1512)', () => {
        const result = parser.parse(
          'chore(deps): bump foo from 1.0.0 to 2.0.0\n'
          + '\n'
          + 'Bumps foo from 1.0.0 to 2.0.0.\n'
          + '\n'
          + '---\n'
          + 'updated-dependencies:\n'
          + '- dependency-name: "foo"\n'
          + '  dependency-version: 2.0.0\n'
          + '  dependency-type: direct:development\n'
          + '...\n'
          + '\n'
          + 'Signed-off-by: dependabot[bot] <support@github.com>'
        )

        expect(result.body).toBe(
          'Bumps foo from 1.0.0 to 2.0.0.\n'
          + '\n'
          + '---\n'
          + 'updated-dependencies:\n'
          + '- dependency-name: "foo"\n'
          + '  dependency-version: 2.0.0\n'
          + '  dependency-type: direct:development\n'
          + '...'
        )
        expect(result.footer).toBe('Signed-off-by: dependabot[bot] <support@github.com>')
      })

      it('should not treat note keywords stranded by word-wrap as notes (#1515)', () => {
        const result = parser.parse(
          'docs(repo): use commit subjects for 5.0.0 \n'
          + 'breaking changes #DS-2683\n'
          + '\n'
          + '- rewrite the 5.0.0 breaking changes entries in the web, web-react, and\n'
          + '  design-tokens changelogs to use the concise commit subject instead of\n'
          + '  the verbose breaking-change footer taken from the commit body\n'
          + '- remove leaked co-author trailers from the breaking-change notes\n'
          + '- collapse duplicate entries produced by commits carrying multiple\n'
          + '  breaking-change footers'
        )

        expect(result.notes).toEqual([])
      })

      it('should not treat note keywords without a colon as notes (#1515)', () => {
        const result = parser.parse(
          'feat: something\n'
          + '\n'
          + 'BREAKING CHANGE was discussed but this commit contains none.'
        )

        expect(result.notes).toEqual([])
        expect(result.body).toBe('BREAKING CHANGE was discussed but this commit contains none.')
      })

      it('should parse `-field-` meta markers with the default field pattern', () => {
        const result = parser.parse(
          'My commit message\n'
          + '-hash-\n'
          + '9b1aff905b638aa274a5fc8f88662df446d374bd\n'
          + '-git-tags-\n'
          + 'v1.0.0'
        )

        expect(result.hash).toBe('9b1aff905b638aa274a5fc8f88662df446d374bd')
        expect(result['git-tags']).toBe('v1.0.0')
      })

      it('should parse a note followed by a field marker without a value', () => {
        const result = parser.parse(
          'feat: x\n'
          + '\n'
          + 'BREAKING CHANGE: a\n'
          + '-hash-'
        )

        expect(result.notes).toEqual([
          {
            title: 'BREAKING CHANGE',
            text: 'a'
          }
        ])
        expect(result.footer).toBe('BREAKING CHANGE: a')
        expect(result.hash).toBeUndefined()
      })

      it('should deduplicate references when the same issue appears multiple times', () => {
        const commit = 'feat(ng-list): Allow custom separator\n'
          + 'Closes #123\nCloses #123\nFixes #123\n'
        const result = parser.parse(commit)

        expect(result.references).toEqual([
          {
            action: 'Closes',
            issue: '123',
            owner: null,
            prefix: '#',
            raw: '#123',
            repository: null
          },
          {
            action: 'Fixes',
            issue: '123',
            owner: null,
            prefix: '#',
            raw: '#123',
            repository: null
          }
        ])
      })

      it('should deduplicate references regardless of the text before them', () => {
        const result = parser.parse(
          'fix: handle #12\n\n'
          + 'See #12 for details\n'
          + 'Closes #12, #12, org/repo#12 and other/repo#12\n'
          + 'closes org/repo#12'
        )

        expect(result.references.map(ref => ref.raw)).toEqual([
          'fix: handle #12',
          '#12',
          ', org/repo#12',
          ' and other/repo#12'
        ])
      })

      it('should parse slash in the header with default headerPattern option', () => {
        const commit = 'feat(hello/world): message'
        const result = parser.parse(commit)

        expect(result.type).toBe('feat')
        expect(result.scope).toBe('hello/world')
        expect(result.subject).toBe('message')
      })

      it('should parse @ in the header with default headerPattern option', () => {
        const commit = 'feat(@org/hello-world): message'
        const result = parser.parse(commit)

        expect(result.type).toBe('feat')
        expect(result.scope).toBe('@org/hello-world')
        expect(result.subject).toBe('message')
      })
    })

    describe('custom options', () => {
      it('should not be subject to ReDos', () => {
        // This test will timeout if the bug is present.
        customParser.parse(`b${'\r\n'.repeat(1000000)}b`)
      })

      it('should parse long lines without references in a reasonable time', () => {
        const startedAt = performance.now()

        customParser.parse(`fix: ${'a'.repeat(2000)}\n\n${' '.repeat(2000)}a`)

        expect(performance.now() - startedAt).toBeLessThan(1000)
      })

      it('should trim extra newlines', () => {
        const commit = customParser.parse(
          '\n\n\n\n\n\n\nfeat(scope): broadcast $destroy event on scope destruction\n\n\n'
          + '\n\n\nperf testing shows that in chrome this change adds 5-15% overhead\n'
          + '\n\n\nwhen destroying 10k nested scopes where each scope has a $destroy listener\n\n'
          + '\n\n\n\nBREAKING AMEND: some breaking change\n'
          + '\n\n\n\nBREAKING AMEND: An awesome breaking change\n\n\n```\ncode here\n```'
          + '\n\nKills #1\n'
          + '\n\n\nkilled #25\n\n\n\n\n'
        )

        expect(commit).toEqual({
          merge: null,
          header: 'feat(scope): broadcast $destroy event on scope destruction',
          scope: 'scope',
          subject: 'broadcast $destroy event on scope destruction',
          type: 'feat',
          body: 'perf testing shows that in chrome this change adds 5-15% overhead\n\n\n\nwhen destroying 10k nested scopes where each scope has a $destroy listener',
          footer: 'BREAKING AMEND: some breaking change\n\n\n\n\nBREAKING AMEND: An awesome breaking change\n\n\n```\ncode here\n```\n\nKills #1\n\n\n\nkilled #25',
          notes: [
            {
              title: 'BREAKING AMEND',
              text: 'some breaking change'
            },
            {
              title: 'BREAKING AMEND',
              text: 'An awesome breaking change\n\n\n```\ncode here\n```'
            }
          ],
          references: [
            {
              action: 'Kills',
              owner: null,
              repository: null,
              issue: '1',
              raw: '#1',
              prefix: '#'
            },
            {
              action: 'killed',
              owner: null,
              repository: null,
              issue: '25',
              raw: '#25',
              prefix: '#'
            }
          ],
          mentions: [],
          revert: null
        })
      })

      it('should keep spaces', () => {
        expect(customParser.parse(
          ' feat(scope): broadcast $destroy event on scope destruction \n'
          + ' perf testing shows that in chrome this change adds 5-15% overhead \n\n'
          + ' when destroying 10k nested scopes where each scope has a $destroy listener \n'
          + '         BREAKING AMEND: some breaking change         \n\n'
          + '   BREAKING AMEND: An awesome breaking change\n\n\n```\ncode here\n```'
          + '\n\n    Kills   #1\n'
        )).toEqual({
          merge: null,
          header: ' feat(scope): broadcast $destroy event on scope destruction ',
          // indented note keywords and footer tokens are not notes/footers,
          // they stay in the body
          body: ' perf testing shows that in chrome this change adds 5-15% overhead \n'
            + '\n'
            + ' when destroying 10k nested scopes where each scope has a $destroy listener \n'
            + '         BREAKING AMEND: some breaking change         \n'
            + '\n'
            + '   BREAKING AMEND: An awesome breaking change\n'
            + '\n'
            + '\n'
            + '```\n'
            + 'code here\n'
            + '```\n'
            + '\n'
            + '    Kills   #1',
          footer: null,
          notes: [],
          references: [
            {
              action: 'Kills',
              owner: null,
              repository: null,
              issue: '1',
              raw: '#1',
              prefix: '#'
            }
          ],
          mentions: [],
          revert: null
        })
      })

      it('should ignore gpg signature lines', () => {
        expect(customParser.parse(
          'gpg: Signature made Thu Oct 22 12:19:30 2020 EDT\n'
          + 'gpg:                using RSA key ABCDEF1234567890\n'
          + 'gpg: Good signature from "Author <author@example.com>" [ultimate]\n'
          + 'feat(scope): broadcast $destroy event on scope destruction\n'
          + 'perf testing shows that in chrome this change adds 5-15% overhead\n'
          + 'when destroying 10k nested scopes where each scope has a $destroy listener\n'
          + 'BREAKING AMEND: some breaking change\n'
          + 'Kills #1\n'
        )).toEqual({
          merge: null,
          header: 'feat(scope): broadcast $destroy event on scope destruction',
          scope: 'scope',
          subject: 'broadcast $destroy event on scope destruction',
          type: 'feat',
          body: 'perf testing shows that in chrome this change adds 5-15% overhead\nwhen destroying 10k nested scopes where each scope has a $destroy listener',
          footer: 'BREAKING AMEND: some breaking change\nKills #1',
          notes: [
            {
              title: 'BREAKING AMEND',
              text: 'some breaking change'
            }
          ],
          references: [
            {
              action: 'Kills',
              owner: null,
              repository: null,
              issue: '1',
              raw: '#1',
              prefix: '#'
            }
          ],
          mentions: ['example'],
          revert: null
        })
      })

      it('should truncate from scissors line', () => {
        const commit = customParser.parse(
          'this is some header before a scissors-line\n'
          + '# ------------------------ >8 ------------------------\n'
          + 'this is a line that should be truncated\n'
        )

        expect(commit.body).toBe(null)
      })

      it('should truncate from scissors line even with a custom comment char', () => {
        const parser = new CommitParser({
          ...customOptions,
          commentChar: ';'
        })
        const commit = parser.parse(
          'this is some header before a scissors-line\n'
          + '; ------------------------ >8 ------------------------\n'
          + 'this is a line that should be truncated\n'
        )

        expect(commit.body).toBe(null)
      })

      it('should ignore scissor line when no comment char is given', () => {
        const parser = new CommitParser({
          ...customOptions,
          commentChar: ''
        })
        const commit = parser.parse(
          'this is some header before a scissors-line\n'
          + '# ------------------------ >8 ------------------------\n'
          + 'this is a line that should not be truncated\n'
        )

        expect(commit.header).toBe('this is some header before a scissors-line')
        expect(commit.body).toBe('# ------------------------ >8 ------------------------\nthis is a line that should not be truncated')
      })

      it('should keep header before scissor line', () => {
        const commit = customParser.parse(
          'this is some header before a scissors-line\n'
          + '# ------------------------ >8 ------------------------\n'
          + 'this is a line that should be truncated\n'
        )

        expect(commit.header).toBe('this is some header before a scissors-line')
      })

      it('should keep body before scissor line', () => {
        const commit = customParser.parse(
          'this is some subject before a scissors-line\n'
          + 'this is some body before a scissors-line\n'
          + '# ------------------------ >8 ------------------------\n'
          + 'this is a line that should be truncated\n'
        )

        expect(commit.body).toBe('this is some body before a scissors-line')
      })

      it('should parse correspondence using regex named groups', () => {
        const parser = new CommitParser({
          headerPattern: /^(?<type>[^(]+)(\((?<scope>.+)\))?: /,
          headerCorrespondence: ['scope', 'type']
        })
        const commit = parser.parse('feat(core): subj')

        expect(commit).toMatchObject({
          type: 'feat',
          scope: 'core'
        })
      })
    })

    describe('comments', () => {
      it('should ignore comments according to commentChar', () => {
        const parser = new CommitParser({
          ...customOptions,
          commentChar: '#'
        })

        expect(parser.parse('# comment')).toEqual({
          merge: null,
          header: null,
          body: null,
          footer: null,
          notes: [],
          references: [],
          mentions: [],
          revert: null
        })

        expect(parser.parse(' # non-comment')).toEqual({
          merge: null,
          header: ' # non-comment',
          body: null,
          footer: null,
          notes: [],
          references: [],
          mentions: [],
          revert: null
        })

        expect(parser.parse('header\n# comment\n\nbody')).toEqual({
          merge: null,
          header: 'header',
          body: 'body',
          footer: null,
          notes: [],
          references: [],
          mentions: [],
          revert: null
        })
      })

      it('should respect commentChar config', () => {
        const parser = new CommitParser({
          ...customOptions,
          commentChar: '*'
        })

        expect(parser.parse('* comment')).toEqual({
          merge: null,
          header: null,
          body: null,
          footer: null,
          notes: [],
          references: [],
          mentions: [],
          revert: null
        })

        expect(parser.parse('# non-comment')).toEqual({
          merge: null,
          header: '# non-comment',
          body: null,
          footer: null,
          notes: [],
          references: [],
          mentions: [],
          revert: null
        })

        expect(parser.parse(' * non-comment')).toEqual({
          merge: null,
          header: ' * non-comment',
          body: null,
          footer: null,
          notes: [],
          references: [],
          mentions: [],
          revert: null
        })

        expect(parser.parse('header\n* comment\n\nbody')).toEqual({
          merge: null,
          header: 'header',
          body: 'body',
          footer: null,
          notes: [],
          references: [],
          mentions: [],
          revert: null
        })
      })
    })

    describe('mentions', () => {
      it('should mention someone in the commit', () => {
        const parser = new CommitParser({
          headerPattern: /^(\w*)(?:\(([\w$.\-* ]*)\))?: (.*)$/,
          headerCorrespondence: [
            'type',
            'scope',
            'subject'
          ],
          mergePattern: /^Merge pull request #(\d+) from (.*)$/,
          mergeCorrespondence: ['issueId', 'source']
        })
        const commit = parser.parse(
          '@Steve\n'
          + '@conventional-changelog @someone'
          + '\n'
          + 'perf testing shows that in chrome this change adds 5-15% overhead\n'
          + '@this is'
        )

        expect(commit.mentions).toEqual([
          'Steve',
          'conventional-changelog',
          'someone',
          'this'
        ])
      })
    })

    describe('merge commits', () => {
      describe('generic style', () => {
        const parser = new CommitParser({
          headerPattern: /^(\w*)(?:\(([\w$.\-* ]*)\))?: (.*)$/,
          headerCorrespondence: [
            'type',
            'scope',
            'subject'
          ],
          mergePattern: /^Merge branch '(\w+)'$/,
          mergeCorrespondence: ['source', 'issueId']
        })
        const commit = parser.parse('Merge branch \'feature\'\nHEADER')

        it('should parse merge header in merge commit', () => {
          expect(commit.source).toBe('feature')
          expect(commit.issueId).toBe(null)
        })

        it('should not throw if merge commit has no header', () => {
          parser.parse('Merge branch \'feature\'')
        })

        it('should parse merge as null if options.mergePattern is not defined', () => {
          const commit = new CommitParser(customOptions).parse('Merge branch \'feature\'\nHEADER')

          expect(commit.merge).toBe(null)
        })

        it('should not parse conventional header if pull request header present and mergePattern is not set', () => {
          const commit = parser.parse(
            'Merge pull request #1 from user/feature/feature-name\n'
            + 'feat(scope): broadcast $destroy event on scope destruction'
          )

          expect(commit.type).not.toBeDefined()
          expect(commit.scope).not.toBeDefined()
          expect(commit.subject).not.toBeDefined()
        })
      })

      describe('github style', () => {
        const parser = new CommitParser({
          headerPattern: /^(\w*)(?:\(([\w$.\-* ]*)\))?: (.*)$/,
          headerCorrespondence: [
            'type',
            'scope',
            'subject'
          ],
          mergePattern: /^Merge pull request #(\d+) from (.*)$/,
          mergeCorrespondence: ['issueId', 'source']
        })
        const commit = parser.parse(
          'Merge pull request #1 from user/feature/feature-name\n'
          + '\n'
          + 'feat(scope): broadcast $destroy event on scope destruction\n'
          + '\n'
          + 'perf testing shows that in chrome this change adds 5-15% overhead\n'
          + 'when destroying 10k nested scopes where each scope has a $destroy listener'
        )

        it('should parse header in GitHub like pull request', () => {
          expect(commit.header).toBe('feat(scope): broadcast $destroy event on scope destruction')
        })

        it('should understand header parts in GitHub like pull request', () => {
          expect(commit.type).toBe('feat')
          expect(commit.scope).toBe('scope')
          expect(commit.subject).toBe('broadcast $destroy event on scope destruction')
        })

        it('should understand merge parts in GitHub like pull request', () => {
          expect(commit.merge).toBe('Merge pull request #1 from user/feature/feature-name')
          expect(commit.issueId).toBe('1')
          expect(commit.source).toBe('user/feature/feature-name')
        })

        it('should parse header if merge header is missing', () => {
          const commit = parser.parse('feat(scope): broadcast $destroy event on scope destruction')

          expect(commit.merge).toBe(null)
        })
      })

      describe('gitlab style', () => {
        const parser = new CommitParser({
          headerPattern: /^(\w*)(?:\(([\w$.\-* ]*)\))?: (.*)$/,
          headerCorrespondence: [
            'type',
            'scope',
            'subject'
          ],
          mergePattern: /^Merge branch '([^']+)' into '[^']+'$/,
          mergeCorrespondence: ['source']
        })
        const commit = parser.parse(
          'Merge branch \'feature/feature-name\' into \'master\'\r\n'
          + '\r\n'
          + 'feat(scope): broadcast $destroy event on scope destruction\r\n'
          + '\r\n'
          + 'perf testing shows that in chrome this change adds 5-15% overhead\r\n'
          + 'when destroying 10k nested scopes where each scope has a $destroy listener\r\n'
          + '\r\n'
          + 'See merge request !1'
        )

        it('should parse header in GitLab like merge request', () => {
          expect(commit.header).toBe('feat(scope): broadcast $destroy event on scope destruction')
        })

        it('should understand header parts in GitLab like merge request', () => {
          expect(commit.type).toBe('feat')
          expect(commit.scope).toBe('scope')
          expect(commit.subject).toBe('broadcast $destroy event on scope destruction')
        })

        it('should understand merge parts in GitLab like merge request', () => {
          expect(commit.merge).toBe('Merge branch \'feature/feature-name\' into \'master\'')
          expect(commit.source).toBe('feature/feature-name')
        })
      })

      describe('azure devops style', () => {
        const parser = new CommitParser({
          headerPattern: /^(\w*)(?:\(([\w$.\-* ]*)\))?: (.*)$/,
          headerCorrespondence: [
            'type',
            'scope',
            'subject'
          ],
          mergePattern: /^Merged PR (\d+): (.*)$/,
          mergeCorrespondence: ['issueId', 'header']
        })
        const commit = parser.parse(
          'Merged PR 1: feat(scope): broadcast $destroy event on scope destruction\r\n'
          + '\r\n'
          + 'perf testing shows that in chrome this change adds 5-15% overhead\r\n'
          + 'when destroying 10k nested scopes where each scope has a $destroy listener\r\n'
          + '\r\n'
          + 'See merge request !1'
        )

        it('should parse header in Azure DevOps like merge request', () => {
          expect(commit.header).toBe('feat(scope): broadcast $destroy event on scope destruction')
        })

        it('should understand header parts in Azure DevOps like merge request', () => {
          expect(commit.type).toBe('feat')
          expect(commit.scope).toBe('scope')
          expect(commit.subject).toBe('broadcast $destroy event on scope destruction')
        })

        it('should understand merge parts in Azure DevOps like merge request', () => {
          expect(commit.merge).toBe('Merged PR 1: feat(scope): broadcast $destroy event on scope destruction')
          expect(commit.issueId).toBe('1')
          expect(commit.header).toBe('feat(scope): broadcast $destroy event on scope destruction')
        })
      })
    })

    describe('header', () => {
      it('should allow ":" in scope', () => {
        const commit = new CommitParser({
          headerPattern: /^(\w*)(?:\(([:\w$.\-* ]*)\))?: (.*)$/,
          headerCorrespondence: [
            'type',
            'scope',
            'subject'
          ]
        }).parse('feat(ng:list): Allow custom separator')

        expect(commit.scope).toBe('ng:list')
      })

      it('should parse header part as null if not captured', () => {
        const commit = customParser.parse('header')

        expect(commit.type).not.toBeDefined()
        expect(commit.scope).not.toBeDefined()
        expect(commit.subject).not.toBeDefined()
      })

      it('should parse header if the subject match breakingHeaderPattern', () => {
        const parser = new CommitParser({
          breakingHeaderPattern: /^(\w*)(?:\((.*)\))?!: (.*)$/
        })
        const commit = 'feat(hello/world)!: message'
        const result = parser.parse(commit)

        expect(result.type).toBe('feat')
        expect(result.scope).toBe('hello/world')
        expect(result.subject).toBe('message')
      })

      it('should parse header', () => {
        const commit = customParser.parse(
          'feat(scope): broadcast $destroy event on scope destruction\n'
          + 'perf testing shows that in chrome this change adds 5-15% overhead\n'
          + 'when destroying 10k nested scopes where each scope has a $destroy listener\n'
          + 'BREAKING AMEND: some breaking change\n'
          + 'Kills #1, #123\n'
          + 'killed #25\n'
          + 'handle #33, Closes #100, Handled #3 kills repo#77\n'
          + 'kills stevemao/conventional-commits-parser#1'
        )

        expect(commit.header).toBe('feat(scope): broadcast $destroy event on scope destruction')
      })

      it('should understand header parts', () => {
        const commit = customParser.parse(
          'feat(scope): broadcast $destroy event on scope destruction\n'
          + 'perf testing shows that in chrome this change adds 5-15% overhead\n'
          + 'when destroying 10k nested scopes where each scope has a $destroy listener\n'
          + 'BREAKING AMEND: some breaking change\n'
          + 'Kills #1, #123\n'
          + 'killed #25\n'
          + 'handle #33, Closes #100, Handled #3 kills repo#77\n'
          + 'kills stevemao/conventional-commits-parser#1'
        )

        expect(commit.type).toBe('feat')
        expect(commit.scope).toBe('scope')
        expect(commit.subject).toBe('broadcast $destroy event on scope destruction')
      })

      it('should allow correspondence to be changed', () => {
        const commit = new CommitParser({
          headerPattern: /^(\w*)(?:\(([\w$.\-* ]*)\))?: (.*)$/,
          headerCorrespondence: [
            'scope',
            'subject',
            'type'
          ]
        }).parse('scope(my subject): fix this')

        expect(commit.type).toBe('fix this')
        expect(commit.scope).toBe('scope')
        expect(commit.subject).toBe('my subject')
      })

      it('should be `undefined` if it is missing in `options.headerCorrespondence`', () => {
        const commit = new CommitParser({
          headerPattern: /^(\w*)(?:\(([\w$.\-* ]*)\))?: (.*)$/,
          headerCorrespondence: ['scop', 'subject']
        }).parse('scope(my subject): fix this')

        expect(commit.scope).toBe(undefined)
      })

      it('should reference an issue with an owner', () => {
        const commit = customParser.parse('handled angular/angular.js#1')

        expect(commit.references).toEqual([
          {
            action: 'handled',
            owner: 'angular',
            repository: 'angular.js',
            issue: '1',
            raw: 'angular/angular.js#1',
            prefix: '#'
          }
        ])
      })

      it('should reference an issue with a repository', () => {
        const commit = customParser.parse('handled angular.js#1')

        expect(commit.references).toEqual([
          {
            action: 'handled',
            owner: null,
            repository: 'angular.js',
            issue: '1',
            raw: 'angular.js#1',
            prefix: '#'
          }
        ])
      })

      it('should reference an issue without both', () => {
        const commit = customParser.parse('handled gh-1')

        expect(commit.references).toEqual([
          {
            action: 'handled',
            owner: null,
            repository: null,
            issue: '1',
            raw: 'gh-1',
            prefix: 'gh-'
          }
        ])
      })

      it('should reference an issue without an action', () => {
        const parser = new CommitParser({
          revertPattern: /^Revert\s"([\s\S]*)"\s*This reverts commit (.*)\.$/,
          revertCorrespondence: ['header', 'hash'],
          fieldPattern: /^-(.*?)-$/,
          headerPattern: /^(\w*)(?:\(([\w$.\-* ]*)\))?: (.*)$/,
          headerCorrespondence: [
            'type',
            'scope',
            'subject'
          ],
          noteKeywords: ['BREAKING AMEND'],
          issuePrefixes: ['#', 'gh-']
        })
        const commit = parser.parse('This is gh-1')

        expect(commit.references).toEqual([
          {
            action: null,
            owner: null,
            repository: null,
            issue: '1',
            raw: 'This is gh-1',
            prefix: 'gh-'
          }
        ])
      })

      it('should reference an issue before an action without references (#925)', () => {
        const parser = new CommitParser({
          issuePrefixes: ['foo#']
        })
        const commit = parser.parse('foo#1 Fix something')

        expect(commit.references).toEqual([
          {
            action: null,
            owner: null,
            repository: null,
            issue: '1',
            raw: 'foo#1',
            prefix: 'foo#'
          }
        ])
      })

      it('should not reference issues inside of words or without digits (#1570)', () => {
        const parser = new CommitParser({
          issuePrefixes: ['#', 'gh-']
        })

        for (const body of [
          'Removes old copies of tough-cookie, qs, and diff',
          'Fixes the high-contrast theme',
          'Discussed in the #general channel'
        ]) {
          expect(parser.parse(`fix: subject\n\n${body}`).references).toEqual([])
        }

        expect(parser.parse('fix: subject\n\nCloses #123 and GH-45').references).toEqual([
          {
            action: 'Closes',
            owner: null,
            repository: null,
            issue: '123',
            raw: '#123',
            prefix: '#'
          },
          {
            action: 'Closes',
            owner: null,
            repository: null,
            issue: '45',
            raw: ' and GH-45',
            prefix: 'GH-'
          }
        ])
      })

      it('should reference only numeric issues with a lookahead in the prefix', () => {
        const parser = new CommitParser({
          issuePrefixes: [/#(?=\d+\b)/]
        })

        expect(parser.parse('style: use #3b82f6 for links\n\nCloses #12').references).toEqual([
          {
            action: 'Closes',
            owner: null,
            repository: null,
            issue: '12',
            raw: '#12',
            prefix: '#'
          }
        ])
      })
    })

    describe('body', () => {
      it('should parse body', () => {
        const commit = customParser.parse(
          'feat(scope): broadcast $destroy event on scope destruction\n'
          + 'perf testing shows that in chrome this change adds 5-15% overhead\n'
          + 'when destroying 10k nested scopes where each scope has a $destroy listener\n'
          + 'BREAKING AMEND: some breaking change\n'
          + 'Kills #1, #123\n'
          + 'killed #25\n'
          + 'handle #33, Closes #100, Handled #3 kills repo#77\n'
          + 'kills stevemao/conventional-commits-parser#1'
        )

        expect(commit.body).toBe(
          'perf testing shows that in chrome this change adds 5-15% overhead\n'
          + 'when destroying 10k nested scopes where each scope has a $destroy listener'
        )
      })

      it('should be null if not found', () => {
        const commit = customParser.parse('header')

        expect(commit.body).toBe(null)
      })
    })

    describe('footer', () => {
      it('should be null if not found', () => {
        const commit = customParser.parse('header')

        expect(commit.footer).toBe(null)
      })

      it('should parse footer', () => {
        const commit = customParser.parse(
          'feat(scope): broadcast $destroy event on scope destruction\n'
          + 'perf testing shows that in chrome this change adds 5-15% overhead\n'
          + 'when destroying 10k nested scopes where each scope has a $destroy listener\n'
          + 'BREAKING AMEND: some breaking change\n'
          + 'Kills #1, #123\n'
          + 'killed #25\n'
          + 'handle #33, Closes #100, Handled #3 kills repo#77\n'
          + 'kills stevemao/conventional-commits-parser#1'
        )

        expect(commit.footer).toBe(
          'BREAKING AMEND: some breaking change\n'
          + 'Kills #1, #123\n'
          + 'killed #25\n'
          + 'handle #33, Closes #100, Handled #3 kills repo#77\n'
          + 'kills stevemao/conventional-commits-parser#1'
        )
      })

      it('should return empty notes', () => {
        const commit = customParser.parse(
          'chore: some chore\n'
        )

        expect(commit.notes).toEqual([])
      })

      it('should parse important notes', () => {
        const commit = customParser.parse(
          'feat(scope): broadcast $destroy event on scope destruction\n'
          + 'perf testing shows that in chrome this change adds 5-15% overhead\n'
          + 'when destroying 10k nested scopes where each scope has a $destroy listener\n'
          + 'BREAKING AMEND: some breaking change\n'
          + 'Kills #1, #123\n'
          + 'killed #25\n'
          + 'handle #33, Closes #100, Handled #3 kills repo#77\n'
          + 'kills stevemao/conventional-commits-parser#1'
        )

        expect(commit.notes[0]).toEqual({
          title: 'BREAKING AMEND',
          text: 'some breaking change'
        })
      })

      it('should parse important notes with more than one paragraphs', () => {
        const commit = customParser.parse(
          'feat(scope): broadcast $destroy event on scope destruction\n'
          + 'perf testing shows that in chrome this change adds 5-15% overhead\n'
          + 'when destroying 10k nested scopes where each scope has a $destroy listener\n'
          + 'BREAKING AMEND:\n'
          + 'some breaking change\n'
          + 'some other breaking change\n'
          + 'Kills #1, #123\n'
          + 'killed #25\n'
          + 'handle #33, Closes #100, Handled #3'
        )

        expect(commit.notes[0]).toEqual({
          title: 'BREAKING AMEND',
          text: 'some breaking change\nsome other breaking change'
        })
      })

      it('should parse important notes that start with asterisks (for squash commits)', () => {
        const expectedText = 'Previously multiple template bindings on one element\n'
          + '(ex. `<div *ngIf=\'..\' *ngFor=\'...\'>`) were allowed but most of the time\n'
          + 'were leading to undesired result. It is possible that a small number\n'
          + 'of applications will see template parse errors that shuld be fixed by\n'
          + 'nesting elements or using `<template>` tags explicitly.'
        const text = `${expectedText
        }\n`
        + `Closes #9462`
        const parser = new CommitParser({
          ...customOptions,
          noteKeywords: ['BREAKING CHANGE', 'BREAKING-CHANGE']
        })
        const commit = parser.parse(
          `fix(core): report duplicate template bindings in templates\n`
          + `\n`
          + `Fixes #7315\n`
          + `\n`
          + `* BREAKING CHANGE:\n`
          + `\n${
            text}`
        )
        const expected = {
          title: 'BREAKING CHANGE',
          text: expectedText
        }

        expect(commit.references.map(ref => ref.issue)).toContain('9462')
        expect(commit.notes[0]).toEqual(expected)
      })

      it('should not treat it as important notes if there are texts after `noteKeywords`', () => {
        const parser = new CommitParser({
          ...customOptions,
          noteKeywords: ['BREAKING CHANGE', 'BREAKING-CHANGE']
        })
        const commit = parser.parse(
          'fix(core): report duplicate template bindings in templates\n'
          + '\n'
          + 'Fixes #7315\n'
          + '\n'
          + 'BREAKING CHANGES:\n'
          + '\n'
          + 'Previously multiple template bindings on one element\n'
          + '(ex. `<div *ngIf=\'..\' *ngFor=\'...\'>`) were allowed but most of the time\n'
          + 'were leading to undesired result. It is possible that a small number\n'
          + 'of applications will see template parse errors that shuld be fixed by\n'
          + 'nesting elements or using `<template>` tags explicitly.\n'
          + '\n'
          + 'Closes #9462'
        )

        expect(commit.notes).toEqual([])
      })

      it('should parse references as empty if not found', () => {
        const commit = customParser.parse(
          'chore: some chore\n'
        )

        expect(commit.references).toEqual([])
      })

      it('should parse references next to URLs', () => {
        const parser = new CommitParser({
          ...customOptions,
          referenceActions: ['closes', 'fix']
        })
        const commit = parser.parse(
          'feat(scope): broadcast $destroy event (#1), see https://example.com/docs#2\n'
          + '\n'
          + 'Broken since https://github.com/org/repo/commit/abc123, org/repo#3 has a test\n'
          + 'Closes #4, see https://en.wikipedia.org/wiki/Event_(computing)#section-5 and #6'
        )

        expect(commit.references.map(({ action, owner, repository, issue, raw }) => ({
          action,
          owner,
          repository,
          issue,
          raw
        }))).toEqual([
          {
            action: null,
            owner: null,
            repository: null,
            issue: '1',
            raw: 'feat(scope): broadcast $destroy event (#1'
          },
          {
            action: null,
            owner: 'org',
            repository: 'repo',
            issue: '3',
            raw: 'Broken since https://github.com/org/repo/commit/abc123, org/repo#3'
          },
          {
            action: 'Closes',
            owner: null,
            repository: null,
            issue: '4',
            raw: '#4'
          },
          {
            action: 'Closes',
            owner: null,
            repository: null,
            issue: '6',
            raw: ', see https://en.wikipedia.org/wiki/Event_(computing)#section-5 and #6'
          }
        ])
      })

      it('should ignore labels of markdown links', () => {
        const commit = customParser.parse(
          'feat(scope): broadcast $destroy event\n'
          + '\n'
          + 'Follows [the event #1](https://example.com/1), (see #2)'
        )

        expect(commit.references.map(({ issue }) => issue)).toEqual(['2'])
      })

      it('should not read actions in URLs', () => {
        const parser = new CommitParser({
          ...customOptions,
          referenceActions: ['closes', 'fix']
        })
        const commit = parser.parse(
          'feat(scope): broadcast $destroy event\n'
          + '\n'
          + 'See https://example.com/fix/1 and #2'
        )

        expect(commit.references.map(({ action, issue }) => [action, issue])).toEqual([[null, '2']])
      })

      it('should ignore URL references', () => {
        const commit = customParser.parse(
          'feat(scope): broadcast $destroy event on scope destruction\n'
          + 'relates to #1 \n'
          + 'according to https://github.com/org/repo#my-readme-section, \n'
          + 'perf testing shows that in chrome this change adds 5-15% overhead\n'
          + 'see https://github.com/org/repo/issues/123#issuecomment-44453102 for more details.'
        )

        expect(commit.references).toEqual([
          {
            action: null,
            owner: null,
            repository: null,
            issue: '1',
            raw: 'relates to #1',
            prefix: '#'
          }
        ])
      })

      it('should parse references', () => {
        const commit = customParser.parse(
          'feat(scope): broadcast $destroy event on scope destruction\n'
          + 'perf testing shows that in chrome this change adds 5-15% overhead\n'
          + 'when destroying 10k nested scopes where each scope has a $destroy listener\n'
          + 'BREAKING AMEND: some breaking change\n'
          + 'Kills #1, #123\n'
          + 'killed #25\n'
          + 'handle #33, Closes #100, Handled #3 kills repo#77\n'
          + 'kills stevemao/conventional-commits-parser#1'
        )

        expect(commit.references).toEqual([
          {
            action: 'Kills',
            owner: null,
            repository: null,
            issue: '1',
            raw: '#1',
            prefix: '#'
          },
          {
            action: 'Kills',
            owner: null,
            repository: null,
            issue: '123',
            raw: ', #123',
            prefix: '#'
          },
          {
            action: 'killed',
            owner: null,
            repository: null,
            issue: '25',
            raw: '#25',
            prefix: '#'
          },
          {
            action: 'handle',
            owner: null,
            repository: null,
            issue: '33',
            raw: '#33',
            prefix: '#'
          },
          {
            action: 'handle',
            owner: null,
            repository: null,
            issue: '100',
            raw: ', Closes #100',
            prefix: '#'
          },
          {
            action: 'Handled',
            owner: null,
            repository: null,
            issue: '3',
            raw: '#3',
            prefix: '#'
          },
          {
            action: 'kills',
            owner: null,
            repository: 'repo',
            issue: '77',
            raw: 'repo#77',
            prefix: '#'
          },
          {
            action: 'kills',
            owner: 'stevemao',
            repository: 'conventional-commits-parser',
            issue: '1',
            raw: 'stevemao/conventional-commits-parser#1',
            prefix: '#'
          }
        ])
      })

      it('should reference an issue without an action', () => {
        const parser = new CommitParser({
          revertPattern: /^Revert\s"([\s\S]*)"\s*This reverts commit (.*)\.$/,
          revertCorrespondence: ['header', 'hash'],
          fieldPattern: /^-(.*?)-$/,
          headerPattern: /^(\w*)(?:\(([\w$.\-* ]*)\))?: (.*)$/,
          headerCorrespondence: [
            'type',
            'scope',
            'subject'
          ],
          noteKeywords: ['BREAKING AMEND'],
          issuePrefixes: ['#', 'gh-']
        })
        const commit = parser.parse(
          'feat(scope): broadcast $destroy event on scope destruction\n'
          + 'perf testing shows that in chrome this change adds 5-15% overhead\n'
          + 'when destroying 10k nested scopes where each scope has a $destroy listener\n'
          + 'Kills #1, gh-123\n'
          + 'what\n'
          + '* #25\n'
          + '* #33, maybe gh-100, not sure about #3\n'
        )

        expect(commit.references).toEqual([
          {
            action: null,
            owner: null,
            repository: null,
            issue: '1',
            raw: 'Kills #1',
            prefix: '#'
          },
          {
            action: null,
            owner: null,
            repository: null,
            issue: '123',
            raw: ', gh-123',
            prefix: 'gh-'
          },
          {
            action: null,
            owner: null,
            repository: null,
            issue: '25',
            raw: '* #25',
            prefix: '#'
          },
          {
            action: null,
            owner: null,
            repository: null,
            issue: '33',
            raw: '* #33',
            prefix: '#'
          },
          {
            action: null,
            owner: null,
            repository: null,
            issue: '100',
            raw: ', maybe gh-100',
            prefix: 'gh-'
          },
          {
            action: null,
            owner: null,
            repository: null,
            issue: '3',
            raw: ', not sure about #3',
            prefix: '#'
          }
        ])
      })

      it('should put everything after references in footer', () => {
        const commit = customParser.parse(
          'feat(scope): broadcast $destroy event on scope destruction\n'
          + 'perf testing shows that in chrome this change adds 5-15% overhead\n'
          + 'when destroying 10k nested scopes where each scope has a $destroy listener\n'
          + 'Kills #1, #123\n'
          + 'what\n'
          + 'killed #25\n'
          + 'handle #33, Closes #100, Handled #3\n'
          + 'other'
        )

        expect(commit.footer).toBe('Kills #1, #123\nwhat\nkilled #25\nhandle #33, Closes #100, Handled #3\nother')
      })

      it('should parse properly if important notes comes after references', () => {
        const commit = customParser.parse(
          'feat(scope): broadcast $destroy event on scope destruction\n'
          + 'perf testing shows that in chrome this change adds 5-15% overhead\n'
          + 'when destroying 10k nested scopes where each scope has a $destroy listener\n'
          + 'Kills #1, #123\n'
          + 'BREAKING AMEND: some breaking change\n'
        )

        expect(commit.notes[0]).toEqual({
          title: 'BREAKING AMEND',
          text: 'some breaking change'
        })
        expect(commit.references).toEqual([
          {
            action: 'Kills',
            owner: null,
            repository: null,
            issue: '1',
            raw: '#1',
            prefix: '#'
          },
          {
            action: 'Kills',
            owner: null,
            repository: null,
            issue: '123',
            raw: ', #123',
            prefix: '#'
          }
        ])
        expect(commit.footer).toBe('Kills #1, #123\nBREAKING AMEND: some breaking change')
      })

      it('should parse properly if important notes comes with more than one paragraphs after references', () => {
        const commit = customParser.parse(
          'feat(scope): broadcast $destroy event on scope destruction\n'
          + 'perf testing shows that in chrome this change adds 5-15% overhead\n'
          + 'when destroying 10k nested scopes where each scope has a $destroy listener\n'
          + 'Kills #1, #123\n'
          + 'BREAKING AMEND: some breaking change\nsome other breaking change'
        )

        expect(commit.notes[0]).toEqual({
          title: 'BREAKING AMEND',
          text: 'some breaking change\nsome other breaking change'
        })
        expect(commit.references).toEqual([
          {
            action: 'Kills',
            owner: null,
            repository: null,
            issue: '1',
            raw: '#1',
            prefix: '#'
          },
          {
            action: 'Kills',
            owner: null,
            repository: null,
            issue: '123',
            raw: ', #123',
            prefix: '#'
          }
        ])
        expect(commit.footer).toBe('Kills #1, #123\nBREAKING AMEND: some breaking change\nsome other breaking change')
      })

      it('should parse properly if important notes comes after references with custom prefix and other text', () => {
        const commit = customParser.parse(
          'feat(scope): broadcast $destroy event on scope destruction\n'
          + 'perf testing shows that in chrome this change adds 5-15% overhead\n'
          + 'when destroying 10k nested scopes where each scope has a $destroy listener\n'
          + 'Kills gh-1, #123\n'
          + 'other\n'
          + 'BREAKING AMEND: some breaking change\n'
        )

        expect(commit.notes[0]).toEqual({
          title: 'BREAKING AMEND',
          text: 'some breaking change'
        })
        expect(commit.references).toEqual([
          {
            action: 'Kills',
            owner: null,
            repository: null,
            issue: '1',
            raw: 'gh-1',
            prefix: 'gh-'
          },
          {
            action: 'Kills',
            owner: null,
            repository: null,
            issue: '123',
            raw: ', #123',
            prefix: '#'
          }
        ])
        expect(commit.footer).toBe('Kills gh-1, #123\nother\nBREAKING AMEND: some breaking change')
      })

      it('should add the subject as note if it match breakingHeaderPattern', () => {
        const parser = new CommitParser({
          headerPattern: /^(\w*)(?:\(([\w$.\-* ]*)\))?: (.*)$/,
          breakingHeaderPattern: /^(\w*)(?:\((.*)\))?!: (.*)$/,
          headerCorrespondence: [
            'type',
            'scope',
            'subject'
          ]
        })
        const commit = parser.parse(
          'feat!: breaking change feature'
        )

        expect(commit.notes[0]).toEqual({
          title: 'BREAKING CHANGE',
          text: 'breaking change feature'
        })
      })

      it('should not duplicate notes if the subject match breakingHeaderPattern', () => {
        const parser = new CommitParser({
          headerPattern: /^(\w*)(?:\(([\w$.\-* ]*)\))?: (.*)$/,
          breakingHeaderPattern: /^(\w*)(?:\((.*)\))?!: (.*)$/,
          headerCorrespondence: [
            'type',
            'scope',
            'subject'
          ],
          noteKeywords: ['BREAKING AMEND']
        })
        const commit = parser.parse(
          'feat!: breaking change feature\nBREAKING AMEND: some breaking change'
        )

        expect(commit.notes[0]).toEqual({
          title: 'BREAKING AMEND',
          text: 'some breaking change'
        })
        expect(commit.notes.length).toBe(1)
      })
    })

    describe('others', () => {
      it('should parse hash', () => {
        const commit = customParser.parse(
          'My commit message\n'
          + '-hash-\n'
          + '9b1aff905b638aa274a5fc8f88662df446d374bd'
        )

        expect(commit.hash).toBe('9b1aff905b638aa274a5fc8f88662df446d374bd')
      })

      it('should parse meta after notes', () => {
        const commit = customParser.parse(
          'build!: first build setup\n'
          + '\n'
          + 'BREAKING AMEND: New build system.\n'
          + '\n'
          + '-hash-\n'
          + '4937825901dacca88609da354f0e8a8c84ae04ea\n'
          + '-gitTags-\n'
          + '\n'
          + '-committerDate-\n'
          + '2023-09-16 21:13:23 +0400\n'
        )

        expect(commit).toMatchObject({
          body: '',
          notes: [
            {
              title: 'BREAKING AMEND',
              text: 'New build system.'
            }
          ],
          footer: 'BREAKING AMEND: New build system.',
          hash: '4937825901dacca88609da354f0e8a8c84ae04ea',
          gitTags: '',
          committerDate: '2023-09-16 21:13:23 +0400'
        })
      })

      it('should parse sideNotes', () => {
        const commit = customParser.parse(
          'My commit message\n'
          + '-sideNotes-\n'
          + 'It should warn the correct unfound file names.\n'
          + 'Also it should continue if one file cannot be found.\n'
          + 'Tests are added for these'
        )

        expect(commit.sideNotes).toBe('It should warn the correct unfound file names.\n'
          + 'Also it should continue if one file cannot be found.\n'
          + 'Tests are added for these')
      })

      it('should parse committer name and email', () => {
        const commit = customParser.parse(
          'My commit message\n'
          + '-committerName-\n'
          + 'Steve Mao\n'
          + '- committerEmail-\n'
          + 'test@github.com'
        )

        expect(commit.committerName).toBe('Steve Mao')
        expect(commit[' committerEmail']).toBe('test@github.com')
      })
    })

    describe('revert', () => {
      it('should parse revert', () => {
        const commit = customParser.parse(
          'Revert "throw an error if a callback is passed to animate methods"\n\n'
          + 'This reverts commit 9bb4d6ccbe80b7704c6b7f53317ca8146bc103ca.'
        )

        expect(commit.revert).toEqual({
          header: 'throw an error if a callback is passed to animate methods',
          hash: '9bb4d6ccbe80b7704c6b7f53317ca8146bc103ca'
        })
      })

      it('should parse revert even if a field is missing', () => {
        const commit = customParser.parse(
          'Revert ""\n\n'
          + 'This reverts commit .'
        )

        expect(commit.revert).toEqual({
          header: null,
          hash: null
        })
      })
    })
  })
})

import path from 'path'
import {
  afterAll,
  describe,
  it,
  expect
} from 'vitest'
import BetterThanBefore from 'better-than-before'
import { ConventionalChangelog } from 'conventional-changelog'
import {
  TestTools,
  toArray
} from '../../../tools/index.ts'
import preset, { DEFAULT_COMMIT_TYPES } from '../src/index.js'

const { setups, preparing, tearsWithJoy } = BetterThanBefore()
let testTools

setups([
  () => {
    testTools = new TestTools()

    testTools.gitInit()
    testTools.writeFileSync('package.json', JSON.stringify({
      name: 'conventional-changelog',
      repository: {
        type: 'git',
        url: 'https://github.com/conventional-changelog/conventional-changelog.git'
      }
    }))
    testTools.gitCommit(['build!: first build setup', 'BREAKING CHANGE: New build system.'])
    testTools.gitCommit(['ci(travis): add TravisCI pipeline', 'BREAKING CHANGE: Continuously integrated.'])
    testTools.gitCommit(['Feat: amazing new module', 'BREAKING CHANGE: Not backward compatible.'])
    testTools.gitCommit(['Fix(compile): avoid a bug', 'BREAKING CHANGE: The Change is huge.'])
    testTools.gitCommit(['perf(ngOptions): make it faster', ' closes #1, #2'])
    testTools.gitCommit(['fix(changelog): proper issue links', ' see #1, conventional-changelog/standard-version#358'])
    testTools.gitCommit('revert(ngOptions): bad commit')
    testTools.gitCommit('fix(*): oops')
    testTools.gitCommit(['fix(changelog): proper issue links', ' see GH-1'])
    testTools.gitCommit(['feat(awesome): adress EXAMPLE-1'])
    testTools.gitCommit(['chore(deps): upgrade example from 1 to 2'])
    testTools.gitCommit(['chore(release): release 0.0.0'])
  },
  () => {
    testTools.gitCommit(['feat(awesome): addresses the issue brought up in #133'])
    testTools.gitCommit(['feat(awesome): addresses the issue brought up in #1a2b'])
  },
  () => {
    testTools.gitCommit(['feat(awesome): fix #88'])
  },
  () => {
    testTools.gitCommit(['feat(awesome): issue brought up by @bcoe! on Friday'])
  },
  () => {
    testTools.gitCommit(['build(npm): edit build script', 'BREAKING CHANGE: The Change is huge.'])
    testTools.gitCommit(['ci(travis): setup travis', 'BREAKING CHANGE: The Change is huge.'])
    testTools.gitCommit(['docs(readme): make it clear', 'BREAKING CHANGE: The Change is huge.'])
    testTools.gitCommit(['style(whitespace): make it easier to read', 'BREAKING CHANGE: The Change is huge.'])
    testTools.gitCommit(['refactor(code): change a lot of code', 'BREAKING CHANGE: The Change is huge.'])
    testTools.gitCommit(['test(*)!: more tests', 'BREAKING CHANGE: The Change is huge.'])
  },
  () => {
    testTools.exec('git tag v0.1.0')
    testTools.gitCommit('feat: some more feats')
  },
  () => {
    testTools.exec('git tag v0.2.0')
    testTools.gitCommit('feature: some more features')
  },
  () => {
    testTools.gitCommit(['feat(*): implementing #5 by @dlmr', ' closes #10'])
  },
  () => {
    testTools.gitCommit(['fix: use npm@5 (@username)'])
    testTools.gitCommit(['build(deps): bump @dummy/package from 7.1.2 to 8.0.0', 'BREAKING CHANGE: The Change is huge.'])
    testTools.gitCommit([
      'feat: complex new feature',
      'this is a complex new feature with many reviewers',
      'Reviewer: @hutson',
      'Fixes: #99',
      'Refs: #100',
      'BREAKING CHANGE: this completely changes the API'
    ])
    testTools.gitCommit(['FEAT(foo)!: incredible new flag FIXES: #33'])
  },
  () => {
    testTools.gitCommit(['Revert \\"feat: default revert format\\"', 'This reverts commit 1234.'])
    testTools.gitCommit(['revert: feat: custom revert format', 'This reverts commit 5678.'])
  },
  () => {
    testTools.gitCommit(['chore: release at different version', 'Release-As: v3.0.2'])
  },
  () => {
    testTools.gitCommit(['fix: replace `@nano_kit/router` with `@nano_kit/router2`'])
  },
  () => {
    testTools.gitCommit([
      'feat!: support commit type effects',
      'BREAKING CHANGE: effect replaces hidden.',
      'Fixes #1476.'
    ])
  },
  () => {
    testTools.gitCommit([
      'feat(api): drop legacy endpoints',
      'BREAKING CHANGE: EXAMPLE-100 describes the migration, ask @dlmr for details.',
      'Already formatted: [EXAMPLE-101](https://tracker.example/EXAMPLE-101).',
      'Plain url: https://tracker.example/EXAMPLE-102.',
      'Code span: `EXAMPLE-103`.',
      'Code block:',
      '```js',
      'migrate(\'EXAMPLE-104\')',
      '```'
    ])
    testTools.gitCommit(['feat(api): keep `EXAMPLE-200` as is'])
  },
  () => {
    testTools.gitCommit(['fix(api): patch a hole', 'SECURITY: fixed an XSS in the renderer'])
    testTools.gitCommit(['fix(api): patch another hole', 'Security: fixed a prototype pollution'])
    testTools.gitCommit(['feat(api)!: remove the legacy client', 'SECURITY: dropped the vulnerable dependency'])
  },
  () => {
    testTools.gitCommit(['fix: address #42', 'Closes #42, Conventional-Changelog/conventional-changelog#42, other/project#42'])
    testTools.gitCommit(['fix: adopt other/project#43', 'Closes #43, other/project#43'])
  },
  () => {
    testTools.gitCommit(['dashed-type(api): support a hyphen in a type'])
    testTools.gitCommit(['集成: support any alphabet in a type'])
    testTools.gitCommit(['dashed-type!: drop the old format'])
  },
  () => {
    testTools.gitCommit(['feat: short-lived feature (#50)'])

    const hash = testTools.exec('git rev-parse HEAD').trim()

    testTools.gitCommit(['Revert \\"feat: short-lived feature (#50)\\" (#51)', `This reverts commit ${hash}.`])
  }
])

tearsWithJoy(() => {
  testTools?.cleanup()
})

describe('conventional-changelog-conventionalcommits', () => {
  afterAll(() => {
    testTools?.cleanup()
  })

  it('should render preamble after release header', async () => {
    preparing(1)

    const preamble = 'Compatibility notes before the grouped changes.'
    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .context({
        version: '1.0.0',
        date: '2024-01-02',
        preamble
      })
      .config(preset())
      .write()
    const chunks = await toArray(log)
    const preambleIndex = chunks[0].indexOf(preamble)
    const breakingChangesIndex = chunks[0].indexOf('BREAKING CHANGES')

    expect(chunks[0]).toContain([
      '## 1.0.0 (2024-01-02)',
      '',
      preamble
    ].join('\n'))
    expect(breakingChangesIndex).toBeGreaterThan(preambleIndex)
  })

  it('should work if there is no semver tag', async () => {
    preparing(1)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('first build setup')
    expect(chunks[0]).toContain('**travis:** add TravisCI pipeline')
    expect(chunks[0]).toContain('**travis:** Continuously integrated.')
    expect(chunks[0]).toContain('amazing new module')
    expect(chunks[0]).toContain('**compile:** avoid a bug')
    expect(chunks[0]).toContain('make it faster')
    expect(chunks[0]).toContain(', closes [#1](https://github.com/conventional-changelog/conventional-changelog/issues/1) [#2](https://github.com/conventional-changelog/conventional-changelog/issues/2)')
    expect(chunks[0]).toContain('New build system.')
    expect(chunks[0]).toContain('Not backward compatible.')
    expect(chunks[0]).toContain('**compile:** The Change is huge.')
    expect(chunks[0]).toContain('Build System')
    expect(chunks[0]).toContain('Continuous Integration')
    expect(chunks[0]).toContain('Features')
    expect(chunks[0]).toContain('Bug Fixes')
    expect(chunks[0]).toContain('Performance Improvements')
    expect(chunks[0]).toContain('Reverts')
    expect(chunks[0]).toContain('bad commit')
    expect(chunks[0]).toContain('BREAKING CHANGE')

    expect(chunks[0]).not.toContain('ci')
    expect(chunks[0]).not.toContain('feat')
    expect(chunks[0]).not.toContain('fix')
    expect(chunks[0]).not.toContain('perf')
    expect(chunks[0]).not.toContain('revert')
    expect(chunks[0]).not.toContain('***:**')
    expect(chunks[0]).not.toContain(': Not backward compatible.')

    // CHANGELOG should group sections in order of importance:
    expect(
      chunks[0].indexOf('BREAKING CHANGE') < chunks[0].indexOf('Features')
      && chunks[0].indexOf('Features') < chunks[0].indexOf('Bug Fixes')
      && chunks[0].indexOf('Bug Fixes') < chunks[0].indexOf('Performance Improvements')
      && chunks[0].indexOf('Performance Improvements') < chunks[0].indexOf('Reverts')
    ).toBe(true)
  })

  it('should not list breaking change twice if ! is used', async () => {
    preparing(1)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).not.toMatch(/\* first build setup\r?\n/)
  })

  it('should allow alternative "types" configuration to be provided', async () => {
    preparing(1)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset({
        types: []
      }))
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('first build setup')
    expect(chunks[0]).toContain('**travis:** add TravisCI pipeline')
    expect(chunks[0]).toContain('**travis:** Continuously integrated.')
    expect(chunks[0]).toContain('amazing new module')
    expect(chunks[0]).toContain('**compile:** avoid a bug')
    expect(chunks[0]).toContain('Feat')

    expect(chunks[0]).not.toContain('make it faster')
    expect(chunks[0]).not.toContain('Reverts')
  })

  it('should allow matching "scope" to configuration', async () => {
    preparing(1)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset({
        types: [
          {
            type: 'chore',
            scope: 'deps',
            section: 'Dependencies'
          }
        ]
      }))
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('### Dependencies')
    expect(chunks[0]).toContain('**deps:** upgrade example from 1 to 2')

    expect(chunks[0]).not.toContain('release 0.0.0')
  })

  it('should handle alternative "types" configuration', async () => {
    preparing(1)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset({
        types: DEFAULT_COMMIT_TYPES.map(commitType => (
          commitType.type === 'chore'
            ? {
              ...commitType,
              effect: 'changelog'
            }
            : commitType
        ))
      }))
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('### Miscellaneous Chores')
    expect(chunks[0]).toContain('**deps:** upgrade example from 1 to 2')

    expect(chunks[0]).toContain('### Performance Improvements')
    expect(chunks[0]).toContain('**ngOptions:** make it faster')
  })

  it('should properly format external repository issues', async () => {
    preparing(1)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('[#1](https://github.com/conventional-changelog/conventional-changelog/issues/1)')
    expect(chunks[0]).toContain('[conventional-changelog/standard-version#358](https://github.com/conventional-changelog/standard-version/issues/358)')
  })

  it('should render only closing action references under closes', async () => {
    preparing(1)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain(', closes [#1](https://github.com/conventional-changelog/conventional-changelog/issues/1) [#2](https://github.com/conventional-changelog/conventional-changelog/issues/2)')
    expect(chunks[0]).toContain(', references [#1](https://github.com/conventional-changelog/conventional-changelog/issues/1) [conventional-changelog/standard-version#358](https://github.com/conventional-changelog/standard-version/issues/358)')
    expect(chunks[0]).not.toContain(', closes [#1](https://github.com/conventional-changelog/conventional-changelog/issues/1) [conventional-changelog/standard-version#358]')
  })

  it('should properly format external repository issues given a `formatIssueUrl`', async () => {
    preparing(1)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset({
        issuePrefixes: ['#', 'GH-'],
        formatIssueUrl: (context, reference) => `issues://${reference.repository || context.repository}/issues/${reference.issue}`
      }))
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('[#1](issues://conventional-changelog/issues/1)')
    expect(chunks[0]).toContain('[conventional-changelog/standard-version#358](issues://standard-version/issues/358)')
    expect(chunks[0]).toContain('[GH-1](issues://conventional-changelog/issues/1)')
  })

  it('should properly format issues in external issue tracker given a `formatIssueUrl` with `prefix`', async () => {
    preparing(1)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset({
        formatIssueUrl: (_context, reference) => `https://example.com/browse/${reference.prefix}${reference.issue}`,
        issuePrefixes: ['EXAMPLE-']
      }))
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('[EXAMPLE-1](https://example.com/browse/EXAMPLE-1)')
  })

  it('should format references in breaking change notes', async () => {
    preparing(14)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset({
        formatIssueUrl: (_context, reference) => `https://example.com/browse/${reference.prefix}${reference.issue}`,
        issuePrefixes: ['EXAMPLE-']
      }))
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('[EXAMPLE-100](https://example.com/browse/EXAMPLE-100) describes the migration')
    expect(chunks[0]).toContain('ask [@dlmr](https://github.com/dlmr) for details.')
  })

  it('should keep already formatted references in breaking change notes as is', async () => {
    preparing(14)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset({
        formatIssueUrl: (_context, reference) => `https://example.com/browse/${reference.prefix}${reference.issue}`,
        issuePrefixes: ['EXAMPLE-']
      }))
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('Already formatted: [EXAMPLE-101](https://tracker.example/EXAMPLE-101).')
    expect(chunks[0]).toContain('Plain url: https://tracker.example/EXAMPLE-102.')
    expect(chunks[0]).toContain('Code span: `EXAMPLE-103`.')
    expect(chunks[0]).toContain('migrate(\'EXAMPLE-104\')')
    expect(chunks[0]).not.toContain('https://example.com/browse/EXAMPLE-101')
    expect(chunks[0]).not.toContain('https://example.com/browse/EXAMPLE-102')
    expect(chunks[0]).not.toContain('https://example.com/browse/EXAMPLE-103')
    expect(chunks[0]).not.toContain('https://example.com/browse/EXAMPLE-104')
  })

  it('should keep references inside code spans in subject as is', async () => {
    preparing(14)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset({
        formatIssueUrl: (_context, reference) => `https://example.com/browse/${reference.prefix}${reference.issue}`,
        issuePrefixes: ['EXAMPLE-']
      }))
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('keep `EXAMPLE-200` as is')
    expect(chunks[0]).not.toContain('https://example.com/browse/EXAMPLE-200')
  })

  it('should group notes by their keyword', async () => {
    preparing(15)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .commits({}, {
        noteKeywords: ['BREAKING CHANGE', 'BREAKING-CHANGE', 'SECURITY']
      })
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('### SECURITY')
    expect(chunks[0]).toContain('### ⚠ BREAKING CHANGES')
    // both `SECURITY` and `Security` keywords are grouped together
    expect(chunks[0]).toContain('**api:** fixed an XSS in the renderer')
    expect(chunks[0]).toContain('**api:** fixed a prototype pollution')
    expect(chunks[0]).not.toContain('### Security')
  })

  it('should keep the breaking change declared by `!` next to notes of other keywords', async () => {
    preparing(15)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .commits({}, {
        noteKeywords: ['BREAKING CHANGE', 'BREAKING-CHANGE', 'SECURITY']
      })
      .write()
    const chunks = await toArray(log)

    // the breaking change is a note of its own, without a commit link
    expect(chunks[0]).toMatch(/\* \*\*api:\*\* remove the legacy client\r?\n/)
    expect(chunks[0]).toContain('**api:** dropped the vulnerable dependency')
  })

  it('should support custom note titles and icons', async () => {
    preparing(15)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset({
        formatNoteTitle: (_context, title) => (title.toUpperCase() === 'SECURITY'
          ? 'Security fixes'
          : 'BREAKING CHANGES'),
        formatNoteIcon: (_context, title) => (title === 'Security fixes' ? '🔒' : '⚠')
      }))
      .commits({}, {
        noteKeywords: ['BREAKING CHANGE', 'BREAKING-CHANGE', 'SECURITY']
      })
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('### 🔒 Security fixes')
    expect(chunks[0]).toContain('### ⚠ BREAKING CHANGES')
  })

  it('should replace #[a-z0-9]+ with issue URL by default', async () => {
    preparing(2)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('[#133](https://github.com/conventional-changelog/conventional-changelog/issues/133)')
    expect(chunks[0]).toContain('[#1a2b](https://github.com/conventional-changelog/conventional-changelog/issues/1a2b)')
  })

  it('should remove the issues that already appear in the subject', async () => {
    preparing(3)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('[#88](https://github.com/conventional-changelog/conventional-changelog/issues/88)')
    expect(chunks[0]).not.toContain('closes [#88](https://github.com/conventional-changelog/conventional-changelog/issues/88)')
  })

  it('should keep an issue of another repository with the same number as in the subject', async () => {
    preparing(16)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('address [#42](https://github.com/conventional-changelog/conventional-changelog/issues/42)')
    expect(chunks[0]).toContain(')), closes [other/project#42](https://github.com/other/project/issues/42)\n')
  })

  it('should link an issue of another repository in the subject and not repeat it', async () => {
    preparing(16)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('adopt [other/project#43](https://github.com/other/project/issues/43)')
    expect(chunks[0]).toContain(')), closes [#43](https://github.com/conventional-changelog/conventional-changelog/issues/43)\n')
  })

  it('should replace @user with configured formatUserUrl', async () => {
    preparing(4)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset({
        formatUserUrl: (_context, user) => `https://foo/${user}`
      }))
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('[@bcoe](https://foo/bcoe)')
  })

  it('should not discard commit if there is BREAKING CHANGE', async () => {
    preparing(5)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('Continuous Integration')
    expect(chunks[0]).toContain('Build System')
    expect(chunks[0]).toContain('Documentation')
    expect(chunks[0]).toContain('Styles')
    expect(chunks[0]).toContain('Code Refactoring')
    expect(chunks[0]).toContain('Tests')
  })

  it('should omit optional ! in breaking commit', async () => {
    preparing(5)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('### Tests')
    expect(chunks[0]).toContain('* more tests')
  })

  it('should work if there is a semver tag', async () => {
    preparing(6)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .options({
        outputUnreleased: true
      })
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('some more feats')
    expect(chunks[0]).not.toContain('BREAKING')

    expect(chunks.length).toBe(1)
  })

  it('should support "feature" as alias for "feat"', async () => {
    preparing(7)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .options({
        outputUnreleased: true
      })
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('some more features')
    expect(chunks[0]).not.toContain('BREAKING')

    expect(chunks.length).toBe(1)
  })

  it('should work with unknown host', async () => {
    preparing(7)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage(path.join(__dirname, 'fixtures/_unknown-host.json'))
      .config(preset({
        formatCommitUrl: (_context, commit) => `http://unknown/commit/${commit.hash}`,
        formatCompareUrl: context => `http://unknown/compare/${context.previousTag}...${context.currentTag}`
      }))
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('(http://unknown/compare')
    expect(chunks[0]).toContain('](http://unknown/commit/')

    expect(chunks.length).toBe(1)
  })

  it('should work specifying where to find a package.json using conventional-changelog', async () => {
    preparing(8)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage(path.join(__dirname, 'fixtures/_known-host.json'))
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('(https://github.com/conventional-changelog/example/compare')
    expect(chunks[0]).toContain('](https://github.com/conventional-changelog/example/commit/')
    expect(chunks[0]).toContain('](https://github.com/conventional-changelog/example/issues/')

    expect(chunks.length).toBe(1)
  })

  it('should fallback to the closest package.json when not providing a location for a package.json', async () => {
    preparing(8)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('(https://github.com/conventional-changelog/conventional-changelog/compare')
    expect(chunks[0]).toContain('](https://github.com/conventional-changelog/conventional-changelog/commit/')
    expect(chunks[0]).toContain('](https://github.com/conventional-changelog/conventional-changelog/issues/')

    expect(chunks.length).toBe(1)
  })

  it('should support non public GitHub repository locations', async () => {
    preparing(8)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage(path.join(__dirname, 'fixtures/_ghe-host.json'))
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('(https://github.internal.example.com/dlmr')
    expect(chunks[0]).toContain('(https://github.internal.example.com/conventional-changelog/internal/compare')
    expect(chunks[0]).toContain('](https://github.internal.example.com/conventional-changelog/internal/commit/')
    expect(chunks[0]).toContain('5](https://github.internal.example.com/conventional-changelog/internal/issues/5')
    expect(chunks[0]).toContain(' closes [#10](https://github.internal.example.com/conventional-changelog/internal/issues/10)')
  })

  it('should only replace with link to user if it is an username', async () => {
    preparing(9)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).not.toContain('(https://github.com/5')
    expect(chunks[0]).toContain('(https://github.com/username')

    expect(chunks[0]).not.toContain('[@dummy](https://github.com/dummy)/package')
    expect(chunks[0]).toContain('bump @dummy/package from')
  })

  it('should support multiple lines of footer information', async () => {
    preparing(9)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('closes [#99]')
    expect(chunks[0]).toContain('references [#100]')
    expect(chunks[0]).not.toContain('references [#99]')
    expect(chunks[0]).toContain('this completely changes the API')
  })

  it('should not require that types are case sensitive', async () => {
    preparing(9)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('incredible new flag')
  })

  it('should support custom types with hyphens and non-ASCII characters', async () => {
    preparing(17)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset({
        types: [
          {
            type: 'dashed-type',
            section: 'Dashed'
          },
          {
            type: '集成',
            section: 'Integration'
          }
        ]
      }))
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('### Dashed')
    expect(chunks[0]).toContain('* **api:** support a hyphen in a type')
    expect(chunks[0]).toContain('### Integration\n\n* support any alphabet in a type')
  })

  it('should populate breaking change if ! is present after a type with a hyphen', async () => {
    preparing(17)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toMatch(/### ⚠ BREAKING CHANGES\n\n(?:\* .*\n)*\* drop the old format\n/)
  })

  it('should populate breaking change if ! is present', async () => {
    preparing(9)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toMatch(/incredible new flag FIXES: \[#33]\(https:\/\/github\.com\/conventional-changelog\/conventional-changelog\/issues\/33\)\r?\n/)
  })

  it('should parse both default (Revert "<subject>") and custom (revert: <subject>) revert commits', async () => {
    preparing(10)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toMatch(/custom revert format/)
    expect(chunks[0]).toMatch(/default revert format/)
  })

  it('should not include a commit reverted by a squashed GitHub pull request', async () => {
    preparing(18)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toMatch('default revert format')
    expect(chunks[0]).not.toMatch('short-lived feature')
  })

  it('should include commits with "Release-As:" footer in CHANGELOG', async () => {
    preparing(11)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toMatch(/release at different version/)
  })

  it('should not replace @mention inside backtick-wrapped code', async () => {
    preparing(12)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('`@nano_kit/router`')
    expect(chunks[0]).not.toContain('[@nano')
  })

  it('should not include closing references in breaking change notes', async () => {
    preparing(13)

    const log = new ConventionalChangelog(testTools.cwd)
      .readPackage()
      .config(preset())
      .write()
    const chunks = await toArray(log)

    expect(chunks[0]).toContain('effect replaces hidden.')
    expect(chunks[0]).toContain(', closes [#1476](https://github.com/conventional-changelog/conventional-changelog/issues/1476)')
    expect(chunks[0]).not.toContain('Fixes #1476')
  })

  describe('whatBump', () => {
    it('should bump major version for breaking change notes', () => {
      const { whatBump } = preset()
      const result = whatBump([
        {
          type: 'fix',
          notes: [{
            title: 'BREAKING CHANGE',
            text: 'the config format has changed'
          }]
        }
      ])

      expect(result.level).toBe(0)
      expect(result.reason).toBe('There is 1 BREAKING CHANGE and 0 features')
    })

    it('should not bump major version for other note keywords', () => {
      const { whatBump } = preset()
      const result = whatBump([
        {
          type: 'fix',
          notes: [{
            title: 'SECURITY',
            text: 'fixed an XSS in the renderer'
          }]
        },
        {
          type: 'feat',
          notes: [{
            title: 'Security',
            text: 'fixed a prototype pollution'
          }]
        }
      ])

      expect(result.level).toBe(1)
      expect(result.reason).toBe('There are 0 BREAKING CHANGES and 1 features')
    })

    it('should bump major version for `!` next to notes of other keywords', () => {
      const { whatBump } = preset()
      const result = whatBump([
        {
          type: 'feat',
          header: 'feat(api)!: remove the legacy client',
          subject: 'remove the legacy client',
          notes: [{
            title: 'SECURITY',
            text: 'dropped the vulnerable dependency'
          }]
        }
      ])

      expect(result.level).toBe(0)
      expect(result.reason).toBe('There is 1 BREAKING CHANGE and 0 features')
    })

    it('should bump major version for `!` after a type with a hyphen', () => {
      const { whatBump } = preset()
      const result = whatBump([
        {
          type: 'dashed-type',
          header: 'dashed-type!: drop the old format',
          subject: 'drop the old format',
          notes: []
        }
      ])

      expect(result.level).toBe(0)
    })
  })

  describe('type effects', () => {
    it('should not bump version when only changelog or hidden types are present', () => {
      const config = preset({
        types: [
          {
            type: 'feat',
            section: 'Features',
            effect: 'bump'
          },
          {
            type: 'fix',
            section: 'Bug Fixes',
            effect: 'bump'
          },
          {
            type: 'chore',
            section: 'Chores',
            effect: 'changelog'
          },
          {
            type: 'docs',
            section: 'Documentation',
            effect: 'hidden'
          }
        ]
      })
      const whatBump = config.whatBump
      const commits = [
        {
          type: 'chore',
          scope: 'deps',
          notes: []
        },
        {
          type: 'chore',
          scope: 'release',
          notes: []
        },
        {
          type: 'docs',
          scope: 'readme',
          notes: []
        }
      ]
      const result = whatBump(commits)

      expect(result).toBe(null)
    })

    it('should bump version when bump effect types are present', () => {
      const config = preset({
        types: [
          {
            type: 'feat',
            section: 'Features',
            effect: 'bump'
          },
          {
            type: 'fix',
            section: 'Bug Fixes',
            effect: 'bump'
          },
          {
            type: 'chore',
            section: 'Chores',
            effect: 'changelog'
          }
        ]
      })
      const whatBump = config.whatBump
      const commits = [
        {
          type: 'fix',
          scope: 'core',
          notes: []
        },
        {
          type: 'chore',
          scope: 'deps',
          notes: []
        }
      ]
      const result = whatBump(commits)

      expect(result).not.toBe(null)
      expect(result.level).toBe(2)
    })
  })

  describe('scope and scopeOnly parameters', () => {
    it('should filter changelog generation by scope (includes commits without scope)', async () => {
      preparing(1)

      const log = new ConventionalChangelog(testTools.cwd)
        .readPackage()
        .config(preset({
          scope: 'compile'
        }))
        .write()
      const changelog = (await toArray(log)).join('')

      expect(changelog).toContain('avoid a bug')
      expect(changelog).not.toContain('add TravisCI pipeline')
      expect(changelog).toContain('amazing new module')
      expect(changelog).toContain('first build setup')
    })

    it('should filter changelog generation by scopeOnly (excludes commits without scope)', async () => {
      preparing(1)

      const log = new ConventionalChangelog(testTools.cwd)
        .readPackage()
        .config(preset({
          scope: 'compile',
          scopeOnly: true
        }))
        .write()
      const changelog = (await toArray(log)).join('')

      expect(changelog).toContain('avoid a bug')
      expect(changelog).not.toContain('add TravisCI pipeline')
      expect(changelog).not.toContain('amazing new module')
      expect(changelog).not.toContain('first build setup')
    })

    it('should filter changelog generation by scope array (includes commits without scope)', async () => {
      preparing(1)

      const log = new ConventionalChangelog(testTools.cwd)
        .readPackage()
        .config(preset({
          scope: ['compile', 'travis']
        }))
        .write()
      const changelog = (await toArray(log)).join('')

      expect(changelog).toContain('avoid a bug')
      expect(changelog).toContain('add TravisCI pipeline')
      expect(changelog).toContain('amazing new module')
      expect(changelog).toContain('first build setup')
      expect(changelog).not.toContain('make it faster')
      expect(changelog).not.toContain('upgrade example from 1 to 2')
    })

    it('should filter changelog generation by scope array with scopeOnly (excludes commits without scope)', async () => {
      preparing(1)

      const log = new ConventionalChangelog(testTools.cwd)
        .readPackage()
        .config(preset({
          scope: ['compile', 'travis'],
          scopeOnly: true
        }))
        .write()
      const changelog = (await toArray(log)).join('')

      expect(changelog).toContain('avoid a bug')
      expect(changelog).toContain('add TravisCI pipeline')
      expect(changelog).not.toContain('amazing new module')
      expect(changelog).not.toContain('first build setup')
      expect(changelog).not.toContain('make it faster')
      expect(changelog).not.toContain('upgrade example from 1 to 2')
    })
  })
})

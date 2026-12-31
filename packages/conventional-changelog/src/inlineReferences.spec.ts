import {
  describe,
  expect,
  it
} from 'vitest'
import {
  TestTools,
  toArray
} from '../../../tools/index.js'
import { ConventionalChangelog } from './index.js'

describe('inline references in the changelog pipeline', () => {
  it.each(['angular', 'conventionalcommits'])('should honor linkReferences for %s', async (preset) => {
    const repo = new TestTools()

    try {
      repo.gitInit()
      repo.writeFileSync('package.json', JSON.stringify({
        name: 'example',
        version: '1.1.0',
        repository: 'https://github.com/example/project.git'
      }))
      repo.gitCommit('chore: initial')
      repo.exec('git tag v1.0.0')
      repo.gitCommit([
        'feat: support #123 by @alice',
        'BREAKING CHANGE: see #456 by @bob and [details](https://example.com/#789)',
        'Closes #123, #999'
      ])

      for (const linkReferences of [false, true, undefined]) {
        const chunks = await toArray(new ConventionalChangelog(repo.cwd)
          .loadPreset(preset)
          .readPackage()
          .context({
            linkReferences,
            linkCompare: false
          })
          .write())
        const output = chunks.join('')
        const linked = linkReferences !== false
        const subject = linked
          ? 'support [#123](https://github.com/example/project/issues/123) by [@alice](https://github.com/alice)'
          : 'support #123 by @alice'
        const note = linked
          ? 'see [#456](https://github.com/example/project/issues/456) by [@bob](https://github.com/bob)'
          : 'see #456 by @bob'
        const closing = linked
          ? 'closes [#999](https://github.com/example/project/issues/999)'
          : 'closes #999'

        expect(output).toContain(subject)
        expect(output).toContain(`${note} and [details](https://example.com/#789)`)
        expect(output).toContain(closing)
        expect(output).not.toContain(linked ? 'closes [#123]' : 'closes #123')
        expect(output).not.toContain('/compare/')
      }
    } finally {
      repo.cleanup()
    }
  })
})

import {
  describe,
  beforeAll,
  afterAll,
  it,
  expect
} from 'vitest'
import {
  TestTools,
  toArray,
  delay
} from '../../../tools/index.js'
import { GitClient } from './GitClient.js'

describe('git-client', () => {
  describe('GitClient', () => {
    let testTools: TestTools
    let client: GitClient

    beforeAll(() => {
      testTools = new TestTools()
      testTools.gitInitSimpleRepository()

      client = new GitClient(testTools.cwd)
    })

    afterAll(() => {
      testTools?.cleanup()
    })

    it('should locate release file edits between tags with a literal path', async () => {
      const tools = new TestTools()
      const git = new GitClient(tools.cwd)

      try {
        tools.gitInit()
        tools.writeFileSync('changes[1].md', '--old\nkeep\nend')
        tools.exec('git add --all && git commit -m "initial" && git tag v1')
        tools.writeFileSync('changes[1].md', '++new\nkeep\nend\nextra')
        tools.writeFileSync('changes1.md', 'another file')
        tools.exec('git add --all && git commit -m "update"')

        await expect(git.getChangedLines('changes[1].md', 'v1')).resolves.toEqual({
          added: [1, 3, 4],
          removed: [1, 3]
        })
        await expect(git.getChangedLines('changes[1].md', 'v1', 'v1')).resolves.toEqual({
          added: [],
          removed: []
        })
        await expect(git.getChangedLines('.', 'v1')).rejects.toThrow('single changed file')
      } finally {
        tools.cleanup()
      }
    })

    describe('getRawCommits', () => {
      it('should get raw git commits', async () => {
        const commitsStream = client.getRawCommits()
        const commits = await toArray(commitsStream)

        expect(commits).toMatchObject(expect.arrayContaining([expect.stringContaining(': ')]))
      })

      it('should honour `options.from`', async () => {
        const commitsStream = client.getRawCommits({
          from: 'HEAD~1'
        })
        const commits = await toArray(commitsStream)

        expect(commits).toMatchObject(expect.arrayContaining([expect.stringContaining(': ')]))
        expect(commits).toHaveLength(1)
      })

      it('should honour `options.to`', async () => {
        const commitsStream = client.getRawCommits({
          to: 'HEAD^'
        })
        const commits = await toArray(commitsStream)

        expect(commits).toMatchObject(expect.arrayContaining([expect.stringContaining(': ')]))
        expect(commits).toHaveLength(19)
      })

      it('should honour `options.format`', async () => {
        const commitsStream = client.getRawCommits({
          format: 'what%n%B'
        })
        const commits = await toArray(commitsStream)

        expect(commits).toMatchObject(expect.arrayContaining(
          [expect.stringContaining('what\n'), expect.stringContaining(': ')]
        ))
      })

      it('should allow commits to be scoped to a specific directory', async () => {
        testTools.mkdirSync('./packages/foo', {
          recursive: true
        })
        testTools.writeFileSync('./packages/foo/test1', '')
        testTools.exec('git add --all && git commit -m"feat(foo): add test1"')

        const commitsStream = client.getRawCommits({
          path: 'packages/foo'
        })
        const commits = await toArray(commitsStream)

        expect(commits).toEqual(['feat(foo): add test1\n\n'])
      })

      it('should allow commits to be scoped to a list of directories', async () => {
        testTools.mkdirSync('./packages/bar', {
          recursive: true
        })
        testTools.writeFileSync('./packages/bar/test1', '')
        testTools.exec('git add --all && git commit -m"feat(bar): add test1"')

        const commitsStream = client.getRawCommits({
          path: ['packages/foo', 'packages/bar']
        })
        const commits = await toArray(commitsStream)

        expect(commits).toEqual(['feat(bar): add test1\n\n', 'feat(foo): add test1\n\n'])
      })

      it('should prevent variable expansion on Windows', async () => {
        const commitsStream = client.getRawCommits({
          format: '%%cd%n%B'
        })
        const commits = await toArray(commitsStream)

        expect(commits).toMatchObject(expect.arrayContaining(
          [expect.stringContaining('%cd\n'), expect.stringContaining(': ')]
        ))
      })

      it('should honour `options.firstParent`', async () => {
        // Create a side branch with a commit, then merge it in
        testTools.exec('git checkout -b side-branch')
        testTools.writeFileSync('side-file', '')
        testTools.exec('git add --all && git commit -m"feat: side branch commit"')
        testTools.exec('git checkout master')
        testTools.exec('git merge side-branch --no-ff -m"Merge branch side-branch"')

        const allCommits = await toArray(client.getRawCommits({
          from: 'HEAD~2'
        }))
        const firstParentCommits = await toArray(client.getRawCommits({
          from: 'HEAD~2',
          firstParent: true
        }))

        // Without firstParent, the side branch commit is included
        expect(allCommits).toMatchObject(expect.arrayContaining(
          [expect.stringContaining('side branch commit')]
        ))
        // With firstParent, only the merge commit is returned
        expect(firstParentCommits).not.toMatchObject(expect.arrayContaining(
          [expect.stringContaining('side branch commit')]
        ))
        expect(firstParentCommits).toMatchObject(expect.arrayContaining(
          [expect.stringContaining('Merge branch side-branch')]
        ))
      })

      it('should pass raw args', async () => {
        await delay(1000)

        const now = new Date()

        testTools.writeFileSync('test2', 'hello')
        testTools.exec('git add --all && git commit -m"chore: hello"')

        const commitsStream = client.getRawCommits({
          since: now
        })
        const commits = await toArray(commitsStream)

        expect(commits).toEqual(['chore: hello\n\n'])
      })
    })

    describe('getTags', () => {
      it('should get tags list', async () => {
        const tagsStream = client.getTags()
        const tags = await toArray(tagsStream)

        expect(tags).toMatchObject(expect.arrayContaining([expect.stringMatching(/^v\d+\.\d+\.\d+$/)]))
      })

      it('should honour `options.all`', async () => {
        testTools.exec('git checkout -b all-tags-branch')
        testTools.gitCommit('feat: commit for tag out of master history')
        testTools.exec('git tag v19.0.0')
        testTools.exec('git checkout master')
        testTools.exec('git branch -D all-tags-branch')

        const tags = await toArray(client.getTags())
        const allTags = await toArray(client.getTags({
          all: true
        }))

        expect(tags).not.toContain('v19.0.0')
        expect(allTags).toContain('v19.0.0')
      })
    })

    describe('getCurrentBranch', () => {
      it('should get current branch name', async () => {
        expect(await client.getCurrentBranch()).toBe('master')
      })
    })

    describe('getLastTag', () => {
      it('should get last tag', async () => {
        expect(await client.getLastTag()).toBe('v18.0.0')
      })
    })

    describe('option-like arguments', () => {
      const secretFile = 'secret.txt'
      const secret = 'SUPER_SECRET_VALUE'
      const pathspecFromFile = `--pathspec-from-file=${secretFile}`

      beforeAll(() => {
        testTools.writeFileSync(secretFile, secret)
      })

      it('should not let `checkout` read a file', async () => {
        await expect(client.checkout(pathspecFromFile)).rejects.toThrow(
          expect.objectContaining({
            message: expect.not.stringContaining(secret)
          })
        )
      })

      it('should not let commits range become an option', async () => {
        const commitsStream = client.getRawCommits({
          from: '--max-count=1',
          to: ''
        })

        await expect(toArray(commitsStream)).rejects.toThrow(/--max-count=1/)
      })

      it('should not let tags range become an option', async () => {
        const tagsStream = client.getTags({
          from: '--max-count=1',
          to: ''
        })

        await expect(toArray(tagsStream)).rejects.toThrow(/--max-count=1/)
      })
    })
  })
})

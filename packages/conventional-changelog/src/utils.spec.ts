import {
  describe,
  it,
  expect
} from 'vitest'
import {
  type GetSemverTagsParams,
  packagePrefix
} from '@conventional-changelog/git-client'
import type { Commit } from './types.js'
import {
  matchTagPrefix,
  defaultCommitTransform
} from './utils.js'

describe('conventional-changelog', () => {
  describe('utils', () => {
    describe('matchTagPrefix', () => {
      it('should match string prefix', () => {
        expect(matchTagPrefix('foo@1.0.0', 'foo@')).toBe('foo@')
        expect(matchTagPrefix('bar@1.0.0', 'foo@')).toBe(null)
      })

      it('should match regular expression prefix', () => {
        expect(matchTagPrefix('foo@1.0.0', packagePrefix())).toBe('foo@')
        expect(matchTagPrefix('v1.0.0', packagePrefix())).toBe(null)
      })
    })

    describe('defaultCommitTransform', () => {
      const gitTags = ' (tag: v3.0.0, tag: rel+2.0.0-rc.1, tag: rel+1.1.0, tag: foo@1.0.0, master)'
      const getVersion = (tags: GetSemverTagsParams) => defaultCommitTransform(
        {
          gitTags
        } as unknown as Commit,
        {
          options: {},
          commits: {},
          tags
        }
      ).version

      it('should get version without prefix', () => {
        expect(getVersion({})).toBe('3.0.0')
      })

      it('should get version from tag with string prefix', () => {
        expect(getVersion({
          prefix: 'v'
        })).toBe('3.0.0')
        expect(getVersion({
          prefix: 'foo@'
        })).toBe('1.0.0')
        expect(getVersion({
          prefix: 'bar@'
        })).toBe(undefined)
      })

      it('should not read string prefix as a regular expression', () => {
        expect(getVersion({
          prefix: 'rel+'
        })).toBe('2.0.0-rc.1')
        expect(getVersion({
          prefix: 'rel+',
          skipUnstable: true
        })).toBe('1.1.0')
      })

      it('should get version from tag with regular expression prefix', () => {
        expect(getVersion({
          prefix: /^foo@/
        })).toBe('1.0.0')
        expect(getVersion({
          prefix: packagePrefix()
        })).toBe('1.0.0')
        expect(getVersion({
          prefix: /^rel\+/,
          skipUnstable: true
        })).toBe('1.1.0')
      })
    })
  })
})

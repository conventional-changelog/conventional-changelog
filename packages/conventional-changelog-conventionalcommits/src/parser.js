import { BREAKING_CHANGE_KEYWORDS } from '@conventional-changelog/template'
import { BREAKING_HEADER_PATTERN } from './constants.js'

export function createParserOpts(config) {
  return {
    headerPattern: /^([^\s:()!]*)(?:\((.*)\))?!?: (.*)$/,
    breakingHeaderPattern: BREAKING_HEADER_PATTERN,
    headerCorrespondence: [
      'type',
      'scope',
      'subject'
    ],
    noteKeywords: BREAKING_CHANGE_KEYWORDS,
    // GitHub adds a pull request number to the header of a squashed commit: `Revert "fix: bug (#1)" (#2)`.
    // Without quotes, as in `revert: fix: bug (#1)`, the number belongs to the reverted header.
    revertPattern: /^(?:Revert|revert:)\s"?([\s\S]+?)"?(?:(?<=^\S+\s".+")\s\(#\d+\))?\s*This reverts commit (\w*)\./i,
    revertCorrespondence: ['header', 'hash'],
    issuePrefixes: config?.issuePrefixes || ['#']
  }
}

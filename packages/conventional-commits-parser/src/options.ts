import type { ParserOptions } from './types.js'

export const defaultOptions: ParserOptions = {
  noteKeywords: ['BREAKING CHANGE', 'BREAKING-CHANGE'],
  issuePrefixes: ['#'],
  referenceActions: [
    'close',
    'closes',
    'closed',
    'fix',
    'fixes',
    'fixed',
    'resolve',
    'resolves',
    'resolved'
  ],
  headerPattern: /^(\w*)(?:\(([\w$@.\-*/ ]*)\))?: (.*)$/,
  headerCorrespondence: [
    'type',
    'scope',
    'subject'
  ],
  // GitHub adds a pull request number to the header of a squashed commit: `Revert "fix: bug (#1)" (#2)`
  revertPattern: /^Revert\s"([\s\S]*)"(?:\s\(#\d+\))?\s*This reverts commit (\w*)\.?/,
  revertCorrespondence: ['header', 'hash'],
  // The field name must contain at least one word character so that
  // YAML document markers like `---` are not treated as field markers.
  fieldPattern: /^-(?=.*\w)(.*?)-$/
}

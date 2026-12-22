export function createParserOpts() {
  return {
    headerPattern: /^([^\s:()!]*)(?:\((.*)\))?: (.*)$/,
    headerCorrespondence: [
      'type',
      'scope',
      'subject'
    ],
    noteKeywords: ['BREAKING CHANGE'],
    // GitHub adds a pull request number to the header of a squashed commit: `Revert "fix: bug (#1)" (#2)`.
    // Without quotes, as in `revert: fix: bug (#1)`, the number belongs to the reverted header.
    revertPattern: /^(?:Revert|revert:)\s"?([\s\S]+?)"?(?:(?<=^\S+\s".+")\s\(#\d+\))?\s*This reverts commit (\w{7,40})\b/i,
    revertCorrespondence: ['header', 'hash']
  }
}

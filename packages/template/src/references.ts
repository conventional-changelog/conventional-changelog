import type {
  CommitKnownProps,
  CommitReference,
  FinalTemplateContext
} from './types/index.js'
import { link } from './elements.js'

/**
 * Markdown segments to keep as is: replacing references inside them
 * would break already formatted links, code samples and urls.
 */
const protectedSegments = [
  /\[(?:[^[\]]|\[[^[\]]*])*]\((?:[^()\n]|\([^()\n]*\))*\)/, // [text](url)
  // a text and a label end before the next not nested `[`,
  // so a long run of brackets is not scanned to its end from every one of them
  /\[(?:[^[\]]|\[[^[\]]*])*]\[[^[\]]*]/, // [text][ref]
  // the lookahead makes the delimiter length atomic, without it a long run
  // of backticks makes the regex engine retry every possible delimiter length;
  // as in CommonMark, the info string of backticks has no backticks, and a block
  // without a closing fence lasts to the end, so the next fences don't scan it again
  /^[ \t]*(?=(?<fence>`{3,}|~{3,}))\k<fence>(?:(?<=`)[^`\n]*|(?<=~)[^\n]*)$[\s\S]*?(?:^[ \t]*\k<fence>[ \t]*\r?$|(?![\s\S]))/, // ```code block```
  // as in CommonMark, whole runs of backticks of the same length open and close a span;
  // only runs of up to 16 backticks open one, so at most 16 runs without a closing one
  // scan the rest of a line
  /(?<!`)(?=(?<code>`{1,16}(?!`)))\k<code>[^\n]*?(?<!`)\k<code>(?!`)/, // `code span`
  /https?:\/\/(?:[^\s()]|\([^\s()]*\))+/ // https://url
]
const userMention = /\B@(?<user>[a-z0-9](?:-?[a-z0-9/]){0,38})/
const defaultIssuePattern = /[a-z0-9]+/
// as in the parser, the owner is the part before the first slash;
// starts only at the beginning of a word, so a long word is scanned once
const issueRepository = /(?<![\w./-])(?<owner>[\w.-]+)\/(?<repository>[\w./-]+)/

export interface IssueReference {
  /**
   * Repository owner. EG: In `owner/repo#123` `owner` is the owner.
   */
  owner?: string
  /**
   * Repository name. EG: In `owner/repo#123` `repo` is the repository.
   */
  repository?: string
  /**
   * Issue prefix. EG: In `gh-123` `gh-` is the prefix.
   */
  prefix: string
  /**
   * Issue id. EG: In `gh-123` `123` is the id.
   */
  issue: string
}

export interface ReferencesFormatterOptions<Commit extends CommitKnownProps = CommitKnownProps> {
  /**
   * The prefixes of an issue. EG: In `gh-123` `gh-` is the prefix.
   * Prefixes are matched in the given order, so a prefix which starts
   * with another one should be placed first.
   */
  issuePrefixes?: (string | RegExp)[]
  /**
   * Pattern of an issue id. EG: In `gh-123` `123` is the id.
   */
  issuePattern?: RegExp
  /**
   * Builds an issue URL. Empty result leaves the reference as is.
   */
  formatIssueUrl(context: FinalTemplateContext<Commit>, reference: IssueReference): string
  /**
   * Builds a user URL. Empty result leaves the mention as is.
   */
  formatUserUrl(context: FinalTemplateContext<Commit>, user: string): string
}

export type ReferencesFormatter<Commit extends CommitKnownProps = CommitKnownProps> = (
  text: string,
  context: FinalTemplateContext<Commit>,
  references?: string[]
) => string

/**
 * Escapes a string to use it as a part of a regex.
 * @param string
 * @returns Escaped string.
 */
function escapeRegExp(string: string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Builds a regex which matches issue and user references
 * outside of the protected Markdown segments.
 * @param issuePrefixes
 * @param issuePattern
 * @returns Regex with `owner`, `repository`, `prefix`, `issue` and `user` groups.
 */
function referencesRegex(
  issuePrefixes: (string | RegExp)[] = [],
  issuePattern: RegExp = defaultIssuePattern
) {
  const prefixes = issuePrefixes
    .map(prefix => (typeof prefix === 'string' ? escapeRegExp(prefix) : prefix.source))
    .join('|')
  const patterns = [
    ...protectedSegments.map(segment => segment.source),
    // without prefixes every word would be matched as an issue reference
    prefixes && `(?:${issueRepository.source})?(?<prefix>${prefixes})(?<issue>${issuePattern.source})`,
    userMention.source
  ]

  return new RegExp(patterns.filter(Boolean).join('|'), 'gm')
}

/**
 * Creates a text formatter for the given options.
 *
 * Regexes from the options are inlined into a single multiline regex,
 * so their flags are ignored, `^` and `$` match line boundaries,
 * and they should not contain capturing groups, backreferences or named groups.
 * @param options - Formatter options.
 * @returns Formatter which replaces issue and user references in a text with links.
 */
export function createReferencesFormatter<Commit extends CommitKnownProps = CommitKnownProps>(
  options: ReferencesFormatterOptions<Commit>
): ReferencesFormatter<Commit> {
  const regex = referencesRegex(options.issuePrefixes, options.issuePattern)

  return (text, context, references) => text.replace(regex, (match, ...args) => {
    const {
      owner,
      repository,
      prefix,
      issue,
      user
    } = args.at(-1) as Partial<IssueReference & { user: string }>

    if (context.linkReferences === false) {
      if (issue) {
        references?.push(match)
      }

      return match
    }

    if (issue) {
      const issueUrl = options.formatIssueUrl(context, {
        owner,
        repository,
        prefix: prefix as string,
        issue
      })

      if (!issueUrl) {
        return match
      }

      references?.push(match)

      return link(match, issueUrl)
    }

    if (user) {
      // TODO: investigate why this code exists.
      if (user.includes('/')) {
        return match
      }

      const userUrl = options.formatUserUrl(context, user)

      if (!userUrl) {
        return match
      }

      return link(match, userUrl)
    }

    return match
  })
}

/**
 * Checks if a commit reference is among the references collected by a formatter.
 * References to the same issue number in different repositories are different.
 * @param context - Template context.
 * @param references - References collected by a formatter.
 * @param commitReference - Commit reference to look for.
 * @returns Is the commit reference among the collected ones.
 */
export function includesReference<Commit extends CommitKnownProps = CommitKnownProps>(
  context: FinalTemplateContext<Commit>,
  references: string[],
  {
    owner,
    repository,
    prefix,
    issue
  }: CommitReference
) {
  const contextRepository = `${context.owner}/${context.repository}`.toLowerCase()
  // without an owner there is no way to tell another repository
  const referenceRepository = owner
    ? `${owner}/${repository}`.toLowerCase()
    : contextRepository
  const label = `${prefix}${issue}`.toLowerCase()

  return references.some((reference) => {
    const text = reference.toLowerCase()

    return text === `${referenceRepository}${label}`
      || (referenceRepository === contextRepository && text === label)
  })
}

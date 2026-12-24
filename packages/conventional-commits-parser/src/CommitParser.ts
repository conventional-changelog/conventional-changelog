import type {
  ParserOptions,
  ParserRegexes,
  CommitReference,
  CommitNote,
  Commit
} from './types.js'
import { getParserRegexes } from './regex.js'
import {
  trimNewLines,
  appendLine,
  getCommentFilter,
  gpgFilter,
  truncateToScissor,
  assignMatchedCorrespondence
} from './utils.js'
import { defaultOptions } from './options.js'

/**
 * Helper to create commit object.
 * @param initialData - Initial commit data.
 * @returns Commit object with empty data.
 */
export function createCommitObject(initialData: Partial<Commit> = {}): Commit {
  // @ts-expect-error: You can read properties from `Commit` without problems, but you can't assign object to this type. So here is helper for that.
  return {
    merge: null,
    revert: null,
    header: null,
    body: null,
    footer: null,
    notes: [],
    mentions: [],
    references: [],
    ...initialData
  }
}

/**
 * Commit message parser.
 */
export class CommitParser {
  private readonly options: ParserOptions
  private readonly regexes: ParserRegexes
  private readonly urls: RegExp
  private lines: string[] = []
  private lineIndex = 0
  private commit = createCommitObject()

  constructor(options: ParserOptions = {}) {
    this.options = {
      ...defaultOptions,
      ...options
    }
    this.regexes = getParserRegexes(this.options)
    // `url` stops at characters like `(`, so take the rest of the word too.
    // `[#1](https://...)` is already a link, so its label is a part of the URL.
    this.urls = new RegExp(`(?:\\[[^[\\]]*\\]\\()?${this.regexes.url.source}\\S*`, 'g')
  }

  private currentLine() {
    return this.lines[this.lineIndex]
  }

  private nextLine() {
    return this.lines[this.lineIndex++]
  }

  private isLineAvailable() {
    return this.lineIndex < this.lines.length
  }

  private parseReference(
    input: string,
    text: string,
    action: string | null
  ) {
    const matches = this.regexes.referenceParts.exec(text)

    if (!matches) {
      return null
    }

    const raw = input.slice(matches.index, matches.index + matches[0].length)
    let [
      ,
      repository = null,
      prefix,
      issue
    ] = matches
    let owner: string | null = null

    if (repository) {
      const slashIndex = repository.indexOf('/')

      if (slashIndex !== -1) {
        owner = repository.slice(0, slashIndex)
        repository = repository.slice(slashIndex + 1)
      }
    }

    return {
      raw,
      action,
      owner,
      repository,
      prefix,
      issue
    }
  }

  private parseReferences(
    input: string,
    isFooterToken = false
  ) {
    const { regexes } = this
    const regex = isFooterToken
      ? regexes.footerReferences
      : regexes.references
    // Links may have a part like `#issuecomment-1`, which is not a reference.
    // Blanked and not removed, so positions stay the same as in the input.
    const text = input.replace(this.urls, url => ' '.repeat(url.length))
    // Text outside of action sentences, like `#1` in `#1 Fixes #2`,
    // may also have references, but without an action
    const sentences: [string | null, number, number][] = []
    let lastIndex = 0
    let matches: RegExpExecArray | null

    while (true) {
      matches = regex.exec(text)

      if (!matches) {
        break
      }

      sentences.push(
        [null, lastIndex, matches.index],
        [matches[1] || null, regex.lastIndex - matches[2].length, regex.lastIndex]
      )
      lastIndex = regex.lastIndex
    }

    sentences.push([null, lastIndex, input.length])

    const references: CommitReference[] = []
    let reference: CommitReference | null

    for (const [action, start, end] of sentences) {
      while (true) {
        reference = this.parseReference(input.slice(start, end), text.slice(start, end), action)

        if (!reference) {
          break
        }

        references.push(reference)
      }
    }

    return references
  }

  private skipEmptyLines() {
    let line = this.currentLine()

    while (line !== undefined && !line.trim()) {
      this.nextLine()
      line = this.currentLine()
    }
  }

  private parseMerge() {
    const { commit, options } = this
    const correspondence = options.mergeCorrespondence || []
    const merge = this.currentLine()
    const matches = merge && options.mergePattern
      ? merge.match(options.mergePattern)
      : null

    if (matches) {
      this.nextLine()

      commit.merge = matches[0] || null

      assignMatchedCorrespondence(commit, matches, correspondence)

      return true
    }

    return false
  }

  private parseHeader(isMergeCommit: boolean) {
    if (isMergeCommit) {
      this.skipEmptyLines()
    }

    const { commit, options } = this
    const correspondence = options.headerCorrespondence || []
    const header = commit.header ?? this.nextLine()
    let matches: RegExpMatchArray | null = null

    if (header) {
      if (options.breakingHeaderPattern) {
        matches = header.match(options.breakingHeaderPattern)
      }

      if (!matches && options.headerPattern) {
        matches = header.match(options.headerPattern)
      }
    }

    if (header) {
      commit.header = header
    }

    if (matches) {
      assignMatchedCorrespondence(commit, matches, correspondence)
    }
  }

  private parseMeta() {
    const {
      options,
      commit
    } = this

    if (!options.fieldPattern || !this.isLineAvailable()) {
      return false
    }

    let matches: RegExpMatchArray | null
    let field: string | null = null
    let parsed = false

    while (this.isLineAvailable()) {
      matches = this.currentLine().match(options.fieldPattern)

      if (matches) {
        field = matches[1] || null
        this.nextLine()
        continue
      }

      if (field) {
        parsed = true
        commit[field] = appendLine(commit[field], this.currentLine())
        this.nextLine()
      } else {
        break
      }
    }

    return parsed
  }

  private parseNotes() {
    const {
      regexes,
      commit
    } = this

    if (!this.isLineAvailable()) {
      return false
    }

    const matches = this.currentLine().match(regexes.notes)
    let isFooterToken: boolean

    if (matches) {
      const note: CommitNote = {
        title: matches[1],
        text: matches[2]
      }

      commit.notes.push(note)
      commit.footer = appendLine(commit.footer, this.currentLine())
      this.nextLine()

      while (this.isLineAvailable()) {
        // parseMeta also reads a field marker without a value, which may be the last line
        if (this.parseMeta() || !this.isLineAvailable()) {
          return true
        }

        if (this.parseNotes()) {
          return true
        }

        isFooterToken = regexes.footerToken.test(this.currentLine())

        commit.references.push(
          ...this.parseReferences(this.currentLine(), isFooterToken)
        )

        if (!isFooterToken) {
          note.text = appendLine(note.text, this.currentLine())
        }

        commit.footer = appendLine(commit.footer, this.currentLine())
        this.nextLine()

        if (isFooterToken) {
          break
        }
      }

      return true
    }

    return false
  }

  private parseBodyAndFooter(isBody: boolean) {
    const {
      commit,
      regexes
    } = this

    if (!this.isLineAvailable()) {
      return isBody
    }

    const isFooterToken = regexes.footerToken.test(this.currentLine())
    const isStillBody = !isFooterToken && isBody

    commit.references.push(
      ...this.parseReferences(this.currentLine(), isFooterToken)
    )

    if (isStillBody) {
      commit.body = appendLine(commit.body, this.currentLine())
    } else {
      commit.footer = appendLine(commit.footer, this.currentLine())
    }

    this.nextLine()

    return isStillBody
  }

  private parseBreakingHeader() {
    const {
      commit,
      options
    } = this

    if (!options.breakingHeaderPattern || commit.notes.length || !commit.header) {
      return
    }

    const matches = commit.header.match(options.breakingHeaderPattern)

    if (matches) {
      commit.notes.push({
        title: 'BREAKING CHANGE',
        text: matches[3]
      })
    }
  }

  private parseMentions(input: string) {
    const {
      commit,
      regexes
    } = this
    let matches: RegExpExecArray | null

    for (;;) {
      matches = regexes.mentions.exec(input)

      if (!matches) {
        break
      }

      commit.mentions.push(matches[1])
    }
  }

  private parseRevert(input: string) {
    const {
      commit,
      options
    } = this
    const correspondence = options.revertCorrespondence || []
    const matches = options.revertPattern
      ? input.match(options.revertPattern)
      : null

    if (matches) {
      commit.revert = assignMatchedCorrespondence({}, matches, correspondence)
    }
  }

  private cleanupCommit() {
    const { commit } = this

    commit.body &&= trimNewLines(commit.body)
    commit.footer &&= trimNewLines(commit.footer)

    commit.notes.forEach((note) => {
      note.text = trimNewLines(note.text)
    })

    const referencesSet = new Set<string>()

    commit.references = commit.references.filter(({ action, owner, repository, prefix, issue }) => {
      // `raw` is not used here: it also has the text before the reference
      const uid = `${action || ''} ${owner || ''}/${repository || ''}${prefix}${issue}`.toLowerCase()
      const ok = !referencesSet.has(uid)

      if (ok) {
        referencesSet.add(uid)
      }

      return ok
    })
  }

  /**
   * Parse commit message string into an object.
   * @param input - Commit message string.
   * @returns Commit object.
   */
  parse(input: string) {
    if (!input.trim()) {
      throw new TypeError('Expected a raw commit')
    }

    const { commentChar } = this.options
    const commentFilter = getCommentFilter(commentChar)
    const rawLines = trimNewLines(input).split(/\r?\n/)
    const lines = commentChar
      ? truncateToScissor(rawLines, commentChar).filter(line => commentFilter(line) && gpgFilter(line))
      : rawLines.filter(line => gpgFilter(line))
    const commit = createCommitObject()

    this.lines = lines
    this.lineIndex = 0
    this.commit = commit

    const isMergeCommit = this.parseMerge()

    this.parseHeader(isMergeCommit)

    if (commit.header) {
      commit.references = this.parseReferences(commit.header)
    }

    let isBody = true

    while (this.isLineAvailable()) {
      this.parseMeta()

      if (this.parseNotes()) {
        isBody = false
        // The next line may be a note too
        continue
      }

      if (!this.parseBodyAndFooter(isBody)) {
        isBody = false
      }
    }

    this.parseBreakingHeader()
    this.parseMentions(input)
    this.parseRevert(input)
    this.cleanupCommit()

    return commit
  }
}

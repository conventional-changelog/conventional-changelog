import type {
  CommitKnownProps,
  CommitGroup,
  CommitNote,
  NoteGroup,
  FinalTemplateContext,
  TemplateContext,
  TransformedCommit
} from '@conventional-changelog/template'
import {
  getPatch,
  isValid
} from 'verkit'
import { filterRevertedCommitsSync } from 'conventional-commits-filter'
import type { FinalOptions } from './types/index.js'
import { stringify } from './utils.js'

export function getCommitGroups<Commit extends CommitKnownProps = CommitKnownProps>(
  commits: Commit[],
  options: Pick<FinalOptions<Commit>, 'groupBy' | 'commitGroupsSort' | 'commitsSort'>
) {
  const {
    groupBy,
    commitGroupsSort,
    commitsSort
  } = options
  const commitGroups: CommitGroup<Commit>[] = []
  const commitGroupsObj = commits.reduce<Record<string, Commit[]>>((groups, commit) => {
    const key = commit[groupBy] as string || ''

    if (groups[key]) {
      groups[key].push(commit)
    } else {
      groups[key] = [commit]
    }

    return groups
  // oxlint-disable-next-line typescript/no-unsafe-argument
  }, Object.create(null))

  Object.entries(commitGroupsObj).forEach(([title, commits]) => {
    if (commitsSort) {
      commits.sort(commitsSort)
    }

    commitGroups.push({
      title,
      commits
    })
  })

  if (commitGroupsSort) {
    commitGroups.sort(commitGroupsSort)
  }

  return commitGroups
}

export function getNoteGroups<Commit extends CommitKnownProps = CommitKnownProps>(
  notes: CommitNote[],
  options: Pick<FinalOptions<Commit>, 'noteGroupsSort' | 'notesSort'>
) {
  const {
    noteGroupsSort,
    notesSort
  } = options
  const retGroups: NoteGroup[] = []

  notes.forEach((note) => {
    const { title } = note
    let titleExists = false

    retGroups.forEach((group) => {
      if (group.title === title) {
        titleExists = true
        group.notes.push(note)
      }
    })

    if (!titleExists) {
      retGroups.push({
        title,
        notes: [note]
      })
    }
  })

  if (noteGroupsSort) {
    retGroups.sort(noteGroupsSort)
  }

  if (notesSort) {
    retGroups.forEach((group) => {
      group.notes.sort(notesSort)
    })
  }

  return retGroups
}

export function getExtraContext<Commit extends CommitKnownProps = CommitKnownProps>(
  commits: Commit[],
  notes: CommitNote[],
  options: Pick<FinalOptions<Commit>, 'groupBy' | 'commitGroupsSort' | 'commitsSort' | 'noteGroupsSort' | 'notesSort'>
) {
  return {
    // group `commits` by `options.groupBy`
    commitGroups: getCommitGroups(commits, options),
    // group `notes` for footer
    noteGroups: getNoteGroups(notes, options)
  }
}

/**
 * Get final context with default values.
 * @param context
 * @param options
 * @returns Final context with default values.
 */
export function getFinalContext<Commit extends CommitKnownProps = CommitKnownProps>(
  context: TemplateContext<Commit>,
  options: Pick<FinalOptions<Commit>, 'formatDate' | 'headerPartial' | 'preamblePartial' | 'commitPartial' | 'footerPartial'>
) {
  const finalContext: FinalTemplateContext<Commit> = {
    commit: 'commits',
    issue: 'issues',
    compare: 'compare',
    date: options.formatDate(new Date()),
    headerPartial: options.headerPartial,
    preamblePartial: options.preamblePartial,
    commitPartial: options.commitPartial,
    footerPartial: options.footerPartial,
    ...context
  }

  if (
    typeof finalContext.linkReferences !== 'boolean'
    && (finalContext.repository || finalContext.repoUrl)
    && finalContext.commit
    && finalContext.issue
  ) {
    finalContext.linkReferences = true
  }

  return finalContext
}

/**
 * Filter out reverted commits.
 * The filter expects a revert before the commit it reverts, so chronological commits are reversed for it.
 * @param commits
 * @param isChronological
 * @returns Commits without reverted commits, in the original order.
 */
function filterReverted<Commit extends CommitKnownProps = CommitKnownProps>(
  commits: TransformedCommit<Commit>[],
  isChronological: boolean | undefined
) {
  if (!isChronological) {
    return Array.from(filterRevertedCommitsSync(commits))
  }

  return Array.from(filterRevertedCommitsSync(commits.toReversed())).reverse()
}

/**
 * Get context prepared for template.
 * @param keyCommit
 * @param commits
 * @param filteredCommits
 * @param notes
 * @param context
 * @param options
 * @returns TemplateContext prepared for template.
 */
export async function getTemplateContext<Commit extends CommitKnownProps = CommitKnownProps>(
  keyCommit: Commit | null,
  commits: TransformedCommit<Commit>[],
  context: FinalTemplateContext<Commit>,
  options: FinalOptions<Commit>
) {
  const notes: CommitNote[] = []
  const filteredCommits = (
    options.ignoreReverted
      ? filterReverted(commits, options.reverse)
      : commits
  ).map(commit => ({
    ...commit,
    notes: commit.notes.map((note) => {
      const commitNote = {
        ...note,
        commit
      }

      notes.push(commitNote)

      return commitNote
    })
  }))
  let templateContext: FinalTemplateContext<Commit> = {
    ...context,
    ...keyCommit as Commit,
    ...getExtraContext(filteredCommits, notes, options)
  }

  if (keyCommit?.committerDate) {
    templateContext.date = keyCommit.committerDate
  }

  if (typeof templateContext.version === 'string' && isValid(templateContext.version)) {
    templateContext.isPatch ||= getPatch(templateContext.version) !== 0
  }

  templateContext = await options.finalizeContext(templateContext, options, filteredCommits, keyCommit, commits)

  options.debug(`Your final context is:\n${stringify(templateContext)}`)

  return templateContext
}

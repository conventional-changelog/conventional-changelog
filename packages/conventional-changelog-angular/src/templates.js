import {
  bold,
  compareUrl,
  each,
  link,
  list,
  reference,
  referenceRepositoryUrl,
  repositoryUrl,
  heading,
  url,
  newline,
  segments,
  strings,
  words
} from '@conventional-changelog/template'

export function headerPartial(context, formatCompareUrl = compareUrl) {
  const {
    isPatch,
    linkCompare,
    version,
    title,
    date
  } = context
  const versionText = linkCompare
    ? link(version, formatCompareUrl(context))
    : version

  return heading(
    Boolean(isPatch) + 1,
    words(
      versionText,
      title && `"${title}"`,
      date && `(${date})`
    )
  )
}

export function preamblePartial(context) {
  return strings(context.preamble)
}

function renderReferences(context, references, filter) {
  const {
    linkReferences,
    issue
  } = context

  return each(
    references?.filter(filter),
    (commitReference) => {
      if (linkReferences) {
        return link(
          reference(commitReference),
          url(referenceRepositoryUrl(context, commitReference), issue, commitReference.issue)
        )
      }

      return reference(commitReference)
    },
    ' '
  )
}

function defaultCommitUrl(context, commit) {
  return url(repositoryUrl(context), context.commit, commit.hash)
}

export function commitPartial(context, commit, formatCommitUrl = defaultCommitUrl) {
  const { linkReferences } = context
  const {
    scope,
    subject,
    header,
    shortHash,
    hash,
    references
  } = commit
  const commitLink =
    hash
      ? linkReferences
        ? `(${link(shortHash, formatCommitUrl(context, commit))})`
        : shortHash
      : ''
  const closingReferences = renderReferences(
    context,
    references,
    commitReference => commitReference.action
  )
  const otherReferences = renderReferences(
    context,
    references,
    commitReference => !commitReference.action
  )

  return strings(
    words(
      scope && bold(`${scope}:`),
      subject || header || '',
      commitLink
    ),
    closingReferences && `, closes ${closingReferences}`,
    otherReferences && `, references ${otherReferences}`
  )
}

export function footerPartial({ noteGroups }) {
  return each(
    noteGroups,
    group => segments(
      heading(3, group.title),
      list(
        group.notes,
        note => words(
          note.commit.scope && bold(`${note.commit.scope}:`),
          note.text
        )
      )
    ),
    newline(2)
  )
}

export function template(context) {
  const {
    headerPartial,
    preamblePartial,
    commitPartial,
    footerPartial,
    commitGroups
  } = context

  return segments(
    headerPartial(context),
    preamblePartial(context),
    each(
      commitGroups,
      group => segments(
        group.title && heading(3, group.title),
        list(
          group.commits,
          commit => commitPartial(context, commit)
        )
      ),
      newline(2)
    ),
    footerPartial(context)
  )
}

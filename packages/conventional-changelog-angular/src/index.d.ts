import type {
  CommitPartialFunction,
  HeaderPartialFunction
} from '@conventional-changelog/template'

export interface PresetConfig {
  ignoreCommits?: RegExp
  formatCommitUrl?: CommitPartialFunction
  formatCompareUrl?: HeaderPartialFunction
}

export default function createPreset(config?: PresetConfig): {}

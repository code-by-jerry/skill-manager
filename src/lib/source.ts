import type { ItemType } from '../data/types'

export type SourceKind = 'instagram' | 'youtube' | 'article' | 'course' | 'other'

export interface DetectedSource {
  kind: SourceKind
  /** Human label for the drawer hint, e.g. "YouTube" or "medium.com". */
  label: string
  /** Item type to pre-select, when the source implies one. */
  type: ItemType | null
}

const sources: Array<{ kind: Exclude<SourceKind, 'other'>; label: string; hosts: string[]; type: ItemType }> = [
  {
    kind: 'youtube',
    label: 'YouTube',
    hosts: ['youtube.com', 'youtu.be'],
    type: 'video',
  },
  {
    kind: 'instagram',
    label: 'Instagram',
    hosts: ['instagram.com'],
    type: 'video',
  },
  {
    kind: 'course',
    label: 'a course platform',
    hosts: [
      'coursera.org',
      'udemy.com',
      'udacity.com',
      'edx.org',
      'khanacademy.org',
      'frontendmasters.com',
      'pluralsight.com',
      'skillshare.com',
      'freecodecamp.org',
      'cs50.harvard.edu',
      'sqlbolt.com',
      'neetcode.io',
      'designgurus.io',
      'datacamp.com',
      'codecademy.com',
    ],
    type: 'course',
  },
  {
    kind: 'article',
    label: 'an article',
    hosts: [
      'medium.com',
      'dev.to',
      'hashnode.dev',
      'substack.com',
      'nngroup.com',
      'css-tricks.com',
      'smashingmagazine.com',
      'en.wikipedia.org',
      'github.com',
    ],
    type: 'article',
  },
]

function hostnameOf(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return null

  try {
    return new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
      .hostname.replace(/^www\./, '')
      .toLowerCase()
  } catch {
    return null
  }
}

/**
 * Reads a pasted link and guesses where it comes from. Nothing is fetched —
 * this is hostname matching only, so it stays instant and offline.
 */
export function detectSource(value: string): DetectedSource | null {
  const host = hostnameOf(value)
  if (!host || !host.includes('.')) return null

  for (const source of sources) {
    if (source.hosts.some((known) => host === known || host.endsWith(`.${known}`))) {
      return { kind: source.kind, label: source.label, type: source.type }
    }
  }

  return { kind: 'other', label: host, type: null }
}

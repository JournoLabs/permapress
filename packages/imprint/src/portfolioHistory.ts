import type { PropertyChange } from './postHistory'

/** A property changelog entry with the value it replaced, which a list change is read from. */
export type PortfolioChange = PropertyChange & { previousValue?: unknown }

export type PortfolioAttested = { property: string; attestationUid: string }

/** What one Publish did to one section (0277). */
export type PortfolioPublishSection = {
  seedUid: string
  /** The section's name today; null when it has left the portfolio. */
  name: string | null
  properties: PortfolioAttested[]
  /** Clips this Publish added to the section, by seed uid, with today's title where known. */
  addedClips: { seedUid: string; title: string | null }[]
}

/** A clip whose own fields a Publish changed (0296), with today's title where known. */
export type PortfolioPublishClip = {
  seedUid: string
  title: string | null
  properties: PortfolioAttested[]
}

/** One Publish of a portfolio and its sections, newest first in a history (0277). */
export type PortfolioPublish = {
  /** The time of its last attestation. */
  at: number
  /** The portfolio's Version, when the portfolio itself attested in this Publish. */
  versionUid: string | null
  /** The portfolio's Publish before this one used the same Version: a `patch`. */
  sharesVersion: boolean
  /** The portfolio's own property attestations, snake_case. */
  properties: PortfolioAttested[]
  sections: PortfolioPublishSection[]
  /** Clips listed today whose own fields this Publish changed; not a clip's first attestations (0296). */
  editedClips: PortfolioPublishClip[]
  /** What a collapsed row prints: *First sealed*, or what changed, as one sentence. */
  label: string
  /** True when it changed only `earlierVersions` or `dates` (0278), which *Changed n times* skips. */
  settingsOnly: boolean
  /**
   * The cover and logo Image seeds this Publish set (null when it left them alone), and their files
   * once the host has read them.
   */
  coverSeedUid: string | null
  logoSeedUid: string | null
  coverTx: string | null
  logoTx: string | null
}

export type PortfolioHistoryInput = {
  portfolio: readonly PortfolioChange[]
  /** Each section in the portfolio's current list, with its changelog. */
  sections: readonly { seedUid: string; name: string; entries: readonly PortfolioChange[] }[]
  /** Today's clip titles, by seed uid, any case. */
  clipTitles?: ReadonlyMap<string, string>
  /** Each clip the portfolio lists today, with its changelog (0296). */
  clips?: readonly { seedUid: string; entries: readonly PortfolioChange[] }[]
}

/** 0257's rule: a later gap means another Publish. Here it runs across the portfolio and its sections. */
const PUBLISH_GAP_SECONDS = 60

const SETTINGS = new Set(['earlier_versions', 'dates'])

const PORTFOLIO_LABELS: Record<string, string> = {
  name: 'name',
  description: 'description',
  slug: 'address',
  url: 'website',
  logo: 'logo',
  cover_image: 'cover',
  banner_style: 'banner',
  accent: 'colour',
  featured: 'featured work',
  earlier_versions: 'earlier versions setting',
  dates: 'dates setting',
}

const snake = (property: string) => property.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)

const listed = (words: string[]) =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`

const capital = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s)

const plural = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`)

/** A list relation's value as lowercased uids: an array of uids or records, or its JSON. */
export function relationUidList(value: unknown): string[] {
  let list: unknown = value
  if (typeof list === 'string') {
    try {
      list = JSON.parse(list)
    } catch {
      list = list ? [list] : []
    }
  }
  if (!Array.isArray(list)) return []
  return list
    .map((v) => {
      if (typeof v === 'string') return v
      const r = v as { seedUid?: unknown; uid?: unknown } | null
      return typeof r?.seedUid === 'string' ? r.seedUid : typeof r?.uid === 'string' ? r.uid : null
    })
    .filter((v): v is string => !!v)
    .map((v) => v.toLowerCase())
}

/** Added, removed, and whether the uids that stayed changed order. */
function listDiff(previous: unknown, next: unknown) {
  const before = relationUidList(previous)
  const after = relationUidList(next)
  const had = new Set(before)
  const has = new Set(after)
  const added = after.filter((u) => !had.has(u))
  const removed = before.filter((u) => !has.has(u))
  const keptBefore = before.filter((u) => has.has(u))
  const keptAfter = after.filter((u) => had.has(u))
  const reordered = keptBefore.some((u, i) => keptAfter[i] !== u)
  return { added, removed, reordered }
}

type Tagged = PortfolioChange & { seed: string; name: string; clip?: true }

/**
 * Group the property changelogs of the portfolio, its sections and its clips into Publishes (0277,
 * 0296), newest first. Entries may arrive in any order.
 */
export function portfolioPublishesFromChangelogs(input: PortfolioHistoryInput): PortfolioPublish[] {
  const portfolioKey = '__portfolio__'
  const sectionNames = new Map(input.sections.map((s) => [s.seedUid.toLowerCase(), s.name]))
  const titles = new Map([...(input.clipTitles ?? new Map())].map(([k, v]) => [k.toLowerCase(), v]))
  const tagged: Tagged[] = [
    ...input.portfolio.map((e) => ({ ...e, seed: portfolioKey, name: snake(e.property) })),
    ...input.sections.flatMap((s) =>
      s.entries.map((e) => ({ ...e, seed: s.seedUid.toLowerCase(), name: snake(e.property) })),
    ),
    ...(input.clips ?? []).flatMap((c) =>
      c.entries.map((e) => ({ ...e, seed: c.seedUid.toLowerCase(), name: snake(e.property), clip: true as const })),
    ),
  ].sort((a, b) => a.at - b.at)

  // Split into runs of attestations.
  const groups: Tagged[][] = []
  for (const entry of tagged) {
    const group = groups[groups.length - 1]
    const lastAt = group?.[group.length - 1]?.at ?? -Infinity
    const portfolioVersion = group?.find((e) => e.seed === portfolioKey)?.versionUid
    const same =
      group &&
      entry.at - lastAt <= PUBLISH_GAP_SECONDS &&
      !group.some((e) => e.seed === entry.seed && e.name === entry.name) &&
      !(entry.seed === portfolioKey && portfolioVersion && portfolioVersion !== entry.versionUid)
    if (same) group.push(entry)
    else groups.push([entry])
  }

  const seenSections = new Set<string>()
  const seenClips = new Set<string>()
  let lastVersion: string | null = null
  const publishes = groups.map((group, index): PortfolioPublish => {
    const own = group.filter((e) => e.seed === portfolioKey)
    const versionUid = own[0]?.versionUid ?? null
    const sharesVersion = !!versionUid && versionUid === lastVersion
    if (versionUid) lastVersion = versionUid
    const changes: string[] = []
    const changed: string[] = []

    let cover: string | null = null
    let logo: string | null = null
    for (const e of own) {
      const value = typeof e.nextValue === 'string' ? e.nextValue : null
      if (e.name === 'cover_image') cover = value
      if (e.name === 'logo') logo = value
      if (e.name === 'sections') {
        const { added, removed, reordered } = listDiff(e.previousValue, e.nextValue)
        for (const uid of added) {
          const name = sectionNames.get(uid)
          changes.push(name ? `added the ${name} section` : 'added a section')
        }
        if (removed.length) changes.push(removed.length === 1 ? 'removed a section' : `removed ${removed.length} sections`)
        if (reordered) changes.push('reordered the sections')
        continue
      }
      const label = PORTFOLIO_LABELS[e.name]
      if (label && !changed.includes(label)) changed.push(label)
    }

    const sections = new Map<string, PortfolioPublishSection>()
    for (const e of group) {
      if (e.seed === portfolioKey || e.clip) continue
      let row = sections.get(e.seed)
      if (!row) {
        row = { seedUid: e.seed, name: sectionNames.get(e.seed) ?? null, properties: [], addedClips: [] }
        sections.set(e.seed, row)
      }
      row.properties.push({ property: e.name, attestationUid: e.attestationUid })
    }
    for (const row of sections.values()) {
      // A section's first Publish is covered by *Added the … section*.
      const isNew = !seenSections.has(row.seedUid)
      seenSections.add(row.seedUid)
      const name = row.name ?? 'a section'
      const entries = group.filter((e) => e.seed === row.seedUid)
      const orderChanged = entries.some((e) => e.name === 'order')
      for (const e of entries) {
        if (e.name === 'clips') {
          const { added, removed, reordered } = listDiff(isNew ? [] : e.previousValue, e.nextValue)
          row.addedClips = added.map((uid) => ({ seedUid: uid, title: titles.get(uid) ?? null }))
          if (isNew) continue
          if (added.length) changes.push(`added ${plural(added.length, 'clip', 'clips')} to ${name}`)
          if (removed.length) changes.push(`removed ${plural(removed.length, 'clip', 'clips')} from ${name}`)
          if (reordered && !orderChanged) changes.push(`reordered ${name}`)
        } else if (!isNew && e.name === 'name') changes.push(`renamed ${name}`)
        else if (!isNew && e.name === 'layout') changes.push(`changed how ${name} is shown`)
        else if (!isNew && e.name === 'order') changes.push(`changed the order of ${name}`)
      }
    }

    // A clip's first attestations are its creation, which *Added … clips* or *First sealed* covers.
    const editedClips: PortfolioPublishClip[] = []
    for (const e of group) {
      if (!e.clip) continue
      let row = editedClips.find((c) => c.seedUid === e.seed)
      if (!row) {
        if (seenClips.has(e.seed)) {
          row = { seedUid: e.seed, title: titles.get(e.seed) ?? null, properties: [] }
          editedClips.push(row)
        } else continue
      }
      row.properties.push({ property: e.name, attestationUid: e.attestationUid })
    }
    for (const e of group) if (e.clip) seenClips.add(e.seed)
    if (editedClips.length === 1) {
      const title = editedClips[0]!.title
      changes.push(title ? `edited “${title}”` : 'edited a clip')
    } else if (editedClips.length > 1) changes.push(`edited ${editedClips.length} clips`)

    if (changed.length) changes.push(`changed the ${listed(changed)}`)
    const settingsOnly =
      sections.size === 0 && editedClips.length === 0 && own.length > 0 && own.every((e) => SETTINGS.has(e.name))
    return {
      at: group[group.length - 1]!.at,
      versionUid,
      sharesVersion,
      properties: own.map((e) => ({ property: e.name, attestationUid: e.attestationUid })),
      sections: [...sections.values()],
      editedClips,
      label: index === 0 ? 'First sealed' : changes.length ? capital(listed(changes)) : 'Changed the record',
      settingsOnly,
      coverSeedUid: cover,
      logoSeedUid: logo,
      coverTx: null,
      logoTx: null,
    }
  })
  return publishes.reverse()
}

/** Publishes past the first that changed the portfolio, not just its display settings (0278). */
export function portfolioChangesSinceFirst(history: readonly PortfolioPublish[]): number {
  return Math.max(0, history.filter((p) => !p.settingsOnly).length - 1)
}

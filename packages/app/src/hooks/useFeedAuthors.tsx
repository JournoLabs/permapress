import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isLive, type StepRow } from 'durable-runs'
import { useRuns } from 'durable-runs/react'
import {
  lookupKey,
  resolveLookup,
  withLookupEntries,
  withLookupSplit,
  type FieldMapping,
  type SourceNode,
} from '@seedprotocol/mapping'
import type { FieldMapperLookupRow } from '@seedprotocol/mapping/react'
import { PUBLISH_RUN_STEPS } from '~/components/PublishProcess/publishRunSteps'
import AuthorsSection from '~/components/Feed/AuthorsSection'
import type { HeldReleaseAsk } from '~/components/Feed/HeldReleaseDialog'
import IdentityLookup from '~/components/Feed/IdentityLookup'
import { madeIdentity } from '~/helpers/createIdentity'
import {
  putFeedAuthors,
  releaseHeldAuthor,
  retryFeedRun,
  type FeedItemRunResponse,
  type FeedPipelineResponse,
} from '~/helpers/autoPublishApi'
import {
  recordsRunLabel,
  rowForRecord,
  standInSentence,
  type FeedMapConfirmCopy,
  type FeedMapConfirmRun,
  type FeedMapPublishRecord,
} from '~/helpers/feedMapFirstPublish'
import { isRunWorking } from '~/helpers/runKinds'
import { unassignedNamesFact, type UnassignedAuthor } from '~/helpers/unassignedAuthor'
import {
  feedAuthorNames,
  lookupEntriesOf,
  lookupEntryFor,
  parseLookupSplit,
  upsertLookupEntry,
  type LookupEntry,
} from '~/helpers/feedMapLookup'
import { useFeature } from '~/helpers/features'
import { outcomeToast } from '~/helpers/toast'
import { errorMessage, type FeedMapStatus } from '~/hooks/useFeedMapStatus'
import { identityForRef, type IdentityRow, type OwnedIdentity, type StandInKeeper } from '~/hooks/useOwnedIdentityRows'
import { useRecordPublishStep } from '~/hooks/useRecordPublishStep'
import {
  authorsConfirmRunOf,
  authorsInputOf,
  authorsOutputOf,
  FEED_MAP_AUTHORS_KIND,
  feedMapAuthorsSubject,
  type FeedMapAuthorsInput,
} from '~/services/feedMapClose/feedMapAuthorsRun'
import { closeProgress } from '~/services/feedMapClose/feedMapRunShared'
import { runs as appRuns } from '~/services/runs/appRuns'
import { UNNAMED } from '@permapress/imprint'

/**
 * The authors lookup (0183–0185): every name the feed holds, the names runs are held for,
 * assigning them, and the `feed-map-authors` run that publishes a draft identity before a saved
 * pipeline's entry names it. `renderLookup` is the authors row's host slot in FieldMapper.
 */
export function useFeedAuthors({
  ensureSession,
  mayPublish,
  status: { busy, setRunLive, setError },
  map: { mappings, mappingsRef, persistMappings, unassignedAuthor, handleUnassignedAuthor, handleMappingsChange },
  sample: { feedItems, sources },
  pipeline,
  setPipeline,
  runs,
  setRuns,
  identityRows,
  ownedIdentities,
  publication,
}: {
  ensureSession: () => Promise<string | null>
  /** False for support without Turn on: the name is written and the item stays held (0250). */
  mayPublish: boolean
  status: Pick<FeedMapStatus, 'busy' | 'setRunLive' | 'setError'>
  map: {
    mappings: FieldMapping[]
    mappingsRef: { readonly current: FieldMapping[] }
    persistMappings: (next: FieldMapping[]) => void
    unassignedAuthor: UnassignedAuthor
    handleUnassignedAuthor: (next: UnassignedAuthor) => void
    /** A map edit, as the mapper makes one: the Authors step's split (0298). */
    handleMappingsChange: (next: FieldMapping[]) => void
  }
  sample: { feedItems: SourceNode[][]; sources: SourceNode[] }
  pipeline: FeedPipelineResponse | null
  setPipeline: (next: FeedPipelineResponse | null) => void
  runs: FeedItemRunResponse[]
  setRuns: (update: (prev: FeedItemRunResponse[]) => FeedItemRunResponse[]) => void
  identityRows: IdentityRow[]
  ownedIdentities: OwnedIdentity[]
  /** The page's publication, null until it has one. Absent while stand-ins are off (0246). */
  publication?: StandInKeeper | null
}) {
  const [assigningRunId, setAssigningRunId] = useState<number | null>(null)
  const [authorPublish, setAuthorPublish] = useState<{
    copy: FeedMapConfirmCopy
    entries: LookupEntry[]
    before: LookupEntry[]
    held: boolean
    release: HeldReleaseAsk | null
  } | null>(null)
  // Assigning releases nothing; this asks what to publish (0248).
  const [releaseAsk, setReleaseAsk] = useState<HeldReleaseAsk | null>(null)
  const [releasing, setReleasing] = useState(false)
  // A press that couldn't start a run: no session, so nothing is journaled.
  const [notStarted, setNotStarted] = useState<FeedMapConfirmRun | null>(null)
  const [runHidden, setRunHidden] = useState(false)

  const authorsMapping = mappings.find(
    (mapping) => mapping.propertyName === 'authors' && mapping.resolve === 'lookup',
  )
  const authorEntries = useMemo(() => lookupEntriesOf(authorsMapping), [authorsMapping])
  // The server takes entries only for a saved lookup. Until Save has made the authors row one, they
  // are part of the unsaved map, as on a feed never saved (0185).
  const savedAuthors = pipeline?.mappingDocument.mappings.find(
    (mapping) => mapping.propertyName === 'authors' && mapping.resolve === 'lookup',
  )
  const writesAtOnce = Boolean(savedAuthors)
  // An entry written at once is the saved feed's, so its publication keeps the stand-in, even
  // while the page has another one chosen and not saved.
  const savedKeeperRef = writesAtOnce ? pipeline?.publicationSeedUid : undefined
  const savedKeeperName = pipeline?.publicationName?.trim()
  const keeper = useMemo<StandInKeeper | null | undefined>(() => {
    if (!publication || !savedKeeperRef || savedKeeperRef === publication.ref) return publication
    return { ref: savedKeeperRef, name: savedKeeperName || 'this feed’s publication' }
  }, [publication?.ref, publication?.name, publication === null, savedKeeperName, savedKeeperRef]) // eslint-disable-line react-hooks/exhaustive-deps
  // Every name the feed holds, not just the sample's (0183).
  const feedNames = useMemo(
    () => feedAuthorNames(feedItems.length > 0 ? feedItems : [sources], authorsMapping?.sourceId),
    [authorsMapping?.sourceId, feedItems, sources],
  )
  const heldNames = useMemo(() => {
    const held = new Map<string, { value: string; items: number }>()
    for (const run of runs) {
      const name = run.status === 'held' ? run.heldAuthor?.trim() : ''
      if (!name) continue
      const key = lookupKey(name)
      const seen = held.get(key)
      held.set(key, { value: seen?.value ?? name, items: (seen?.items ?? 0) + 1 })
    }
    return held
  }, [runs])
  // With split on, a name is counted by its parts: a pair of known people is assigned (0245).
  const unassignedNameCount = useMemo(() => {
    if (!authorsMapping) return 0
    const missing = new Set<string>()
    for (const name of feedNames) {
      for (const part of resolveLookup(authorsMapping, name.value).unmatched) missing.add(lookupKey(part))
    }
    return missing.size
  }, [authorsMapping, feedNames])
  const unassignedFact = authorsMapping
    ? unassignedNamesFact(unassignedNameCount, unassignedAuthor)
    : null

  /** The authors edge's entries on this page. The draft keeps them until the first Save. */
  const applyAuthorEntriesLocally = useCallback(
    (entries: LookupEntry[]) => {
      persistMappings(
        mappingsRef.current.map((mapping) =>
          mapping.propertyName === 'authors' && mapping.resolve === 'lookup'
            ? withLookupEntries(mapping, entries)
            : mapping,
        ),
      )
    },
    [mappingsRef, persistMappings],
  )

  /** A saved pipeline's entries are written at once, never by Save, and never pause it (0185). */
  const [writingEntries, setWritingEntries] = useState(0)
  const writeAuthorEntries = useCallback(
    async (entries: LookupEntry[]) => {
      if (!pipeline?.id) return
      setWritingEntries((n) => n + 1)
      try {
        const token = await ensureSession()
        if (!token) throw new Error('Sign in to billing to assign authors.')
        const res = await putFeedAuthors(token, pipeline.id, entries)
        setPipeline(res.pipeline)
      } finally {
        setWritingEntries((n) => n - 1)
      }
    },
    [ensureSession, pipeline?.id, setPipeline],
  )

  /** The held names these entries answer that `before` didn't, while on (0248). */
  const releaseFor = useCallback(
    (entries: LookupEntry[], before: LookupEntry[], runId: number | null): HeldReleaseAsk | null => {
      if (!pipeline?.enabled || !mayPublish) return null
      const names = [...heldNames.values()].filter(
        (held) => lookupEntryFor(entries, held.value) && !lookupEntryFor(before, held.value),
      )
      return names.length > 0 ? { names, runId } : null
    },
    [heldNames, mayPublish, pipeline?.enabled],
  )

  /** `fromRunId`: the held run whose Assign made this change, so the ask can offer it alone. */
  const handleAuthorEntries = useCallback(
    (picked: LookupEntry[], fromRunId: number | null = null) => {
      setError(null)
      const onScreen = mappingsRef.current.find((mapping) => mapping.propertyName === 'authors')
      const before = lookupEntriesOf(onScreen)
      if (!writesAtOnce && onScreen?.resolve !== 'lookup') {
        setError('Map a source to authors first, then assign names.')
        return
      }
      // The write replaces the saved list, so names this page didn't show stay on it: an unsaved map
      // that dropped the authors row and mapped it again starts with none.
      const unseen = lookupEntriesOf(savedAuthors).filter(
        (entry) => !lookupEntryFor(before, entry.value) && !lookupEntryFor(picked, entry.value),
      )
      const entries = [...unseen, ...picked]
      applyAuthorEntriesLocally(entries)
      if (!writesAtOnce) return
      // Ingest names a uid, so a draft identity is published before the entry is written.
      const known = new Set(before.flatMap((entry) => entry.refs))
      const drafts: { ref: string; entry: LookupEntry }[] = []
      for (const entry of entries) {
        for (const ref of entry.refs) {
          if (known.has(ref) || drafts.some((draft) => draft.ref === ref)) continue
          const identity = identityForRef(ownedIdentities, ref)
          if (identity ? !identity.published : !ref.startsWith('0x')) drafts.push({ ref, entry })
        }
      }
      if (drafts.length > 0) {
        const records: FeedMapPublishRecord[] = drafts.map(({ ref, entry }) => {
          const listed = identityForRef(ownedIdentities, ref)
          // One made by this press isn't on the list yet.
          const made = listed ? undefined : madeIdentity(ref)
          return {
            kind: 'identity',
            name:
              listed?.name ??
              (made?.displayName || (entry.refs.length === 1 ? entry.value : UNNAMED.Identity)),
            seedLocalId: ref,
            ...((listed ?? made)?.keptFor ? { standIn: true } : {}),
          }
        })
        const standIn = standInSentence(records, keeper?.name || pipeline?.publicationName?.trim() || 'this publication')
        const held = drafts.some(({ entry }) => heldNames.has(lookupKey(entry.value)))
        setNotStarted(null)
        setAuthorPublish({
          entries,
          before,
          held,
          release: releaseFor(entries, before, fromRunId),
          copy: {
            needsConfirm: true,
            title:
              records.length === 1 ? `Publish ${records[0]!.name}…` : `Publish ${records.length} records…`,
            body: [
              ...(records.every((record) => record.standIn)
                ? []
                : [
                    records.length === 1
                      ? 'A new identity, public the moment it’s published.'
                      : 'New identities, public the moment they’re published.',
                  ]),
              ...(standIn ? [standIn] : []),
              held
                ? 'Items held for this name stay in Runs until you publish them. Later items by this name won’t be held.'
                : 'New items by this name will publish under it.',
            ],
            confirmLabel: records.length === 1 ? `Publish ${records[0]!.name}` : `Publish ${records.length}`,
            records,
          },
        })
        return
      }
      const release = releaseFor(entries, before, fromRunId)
      void writeAuthorEntries(entries)
        .then(() => setReleaseAsk(release))
        .catch((err) => {
          applyAuthorEntriesLocally(before)
          setError(errorMessage(err))
        })
    },
    [applyAuthorEntriesLocally, heldNames, keeper?.name, mappingsRef, ownedIdentities, pipeline?.publicationName, releaseFor, savedAuthors, setError, writeAuthorEntries, writesAtOnce],
  )

  const replaceRuns = useCallback(
    (updated: FeedItemRunResponse[]) =>
      setRuns((prev) => prev.map((run) => updated.find((next) => next.id === run.id) ?? run)),
    [setRuns],
  )

  /** Publish this one / Publish all {n} (0248). Each joins the server's one-at-a-time queue. */
  const releaseHeld = useCallback(
    async (choice: { runId: number } | { names: string[] }) => {
      if (!pipeline?.id) return
      const pipelineId = pipeline.id
      setReleasing(true)
      setError(null)
      try {
        const token = await ensureSession()
        if (!token) throw new Error('Sign in to billing to publish held items.')
        if ('runId' in choice) {
          replaceRuns([await retryFeedRun(token, pipelineId, choice.runId)])
        } else {
          for (const name of choice.names) {
            replaceRuns(await releaseHeldAuthor(token, pipelineId, name))
          }
        }
        setReleaseAsk(null)
      } catch (err) {
        setReleaseAsk(null)
        setError(errorMessage(err))
      } finally {
        setReleasing(false)
      }
    },
    [ensureSession, pipeline?.id, replaceRuns, setError],
  )

  const dismissRelease = useCallback(() => setReleaseAsk(null), [])

  /** Runs: a held name the server has an entry for offers Try again, not Assign (0248). */
  const isAuthorAssigned = useCallback(
    (name: string) => Boolean(lookupEntryFor(lookupEntriesOf(savedAuthors), name)),
    [savedAuthors],
  )

  /** A held run's **Assign**: every pick at once, so a joint name isn't half assigned (0244). */
  const assignHeldAuthor = useCallback(
    (name: string, refs: string[]) => {
      const runId = assigningRunId
      setAssigningRunId(null)
      handleAuthorEntries(upsertLookupEntry(authorEntries, name, refs), runId)
    },
    [assigningRunId, authorEntries, handleAuthorEntries],
  )

  // One host slot for the authors row (mapping 0.7): the whole list, not the sample's name.
  // Behind its flag, the list shows names only and each is decided on its own (0294).
  const oneAtATime = useFeature('authors-one-at-a-time')
  const renderLookup = useCallback(
    (row: FieldMapperLookupRow) => oneAtATime ? (
      <AuthorsSection
        feedNames={feedNames}
        split={parseLookupSplit(row.mapping?.split)}
        onSplitChange={row.onSplitChange}
        heldNames={heldNames}
        entries={authorEntries}
        onChange={(entries) => handleAuthorEntries(entries)}
        unassigned={unassignedAuthor}
        onUnassignedChange={handleUnassignedAuthor}
        saved={writesAtOnce}
        disabled={busy}
        identities={ownedIdentities}
        keeper={keeper}
      />
    ) : (
      <IdentityLookup
        feedNames={feedNames}
        split={parseLookupSplit(row.mapping?.split)}
        onSplitChange={row.onSplitChange}
        heldNames={heldNames}
        entries={authorEntries}
        onChange={(entries) => handleAuthorEntries(entries)}
        unassigned={unassignedAuthor}
        onUnassignedChange={handleUnassignedAuthor}
        saved={writesAtOnce}
        disabled={busy}
        identities={ownedIdentities}
      />
    ),
    [
      authorEntries,
      busy,
      feedNames,
      handleAuthorEntries,
      handleUnassignedAuthor,
      heldNames,
      keeper,
      oneAtATime,
      ownedIdentities,
      unassignedAuthor,
      writesAtOnce,
    ],
  )


  /** The Authors step's list, outside the mapper (0298): the split is set as the mapper sets it. */
  const renderAuthorsStep = useCallback(
    (focusName: string | null = null) => (
      <AuthorsSection
        feedNames={feedNames}
        split={parseLookupSplit(authorsMapping?.split)}
        onSplitChange={(separators) =>
          handleMappingsChange(
            mappingsRef.current.map((mapping) =>
              mapping.propertyName === 'authors' && mapping.resolve === 'lookup'
                ? withLookupSplit(mapping, separators)
                : mapping,
            ),
          )
        }
        heldNames={heldNames}
        entries={authorEntries}
        onChange={(entries) => handleAuthorEntries(entries)}
        unassigned={unassignedAuthor}
        onUnassignedChange={handleUnassignedAuthor}
        saved={writesAtOnce}
        disabled={busy}
        identities={ownedIdentities}
        keeper={keeper}
        focusName={focusName}
      />
    ),
    [
      authorEntries,
      authorsMapping?.split,
      busy,
      feedNames,
      handleAuthorEntries,
      handleMappingsChange,
      handleUnassignedAuthor,
      heldNames,
      keeper,
      mappingsRef,
      ownedIdentities,
      unassignedAuthor,
      writesAtOnce,
    ],
  )

  /** In the map, the authors row points at the Authors step instead of drawing the list (0298). */
  const lookupPointer = useCallback(
    (openAuthors: () => void) => () => (
      <p className="text-[12.5px] text-ink-3">
        Point each author to an identity in{' '}
        <button
          type="button"
          className="border-0 bg-transparent p-0 font-semibold text-ink-2 underline decoration-field underline-offset-[3px] hover:text-ink hover:decoration-ink"
          onClick={openAuthors}
        >
          Authors
        </button>
        .
      </p>
    ),
    [],
  )

  const heldItemCount = useMemo(
    () => [...heldNames.values()].reduce((sum, held) => sum + held.items, 0),
    [heldNames],
  )

  // Memoised: FeedMapPublishConfirm restarts its cost estimate whenever items changes (G14-04).
  const authorPublishItems = useMemo(() => {
    const rows = { publications: [], identities: identityRows }
    return (authorPublish?.copy.records ?? []).map((record) => rowForRecord(record, rows) ?? null)
  }, [authorPublish?.copy.records, identityRows])

  // The run lives above the routes, so this page may be its second reader: after a reload, or after
  // leaving and coming back (0262). One saved feed has one assignment at a time.
  const subject = pipeline?.id ? feedMapAuthorsSubject(pipeline.id) : ''
  const [latestRun] = useRuns(appRuns, { kind: FEED_MAP_AUTHORS_KIND, subject })
  const authorsRun = subject && latestRun && !latestRun.dismissedAt ? latestRun : undefined
  const authorsRunId = authorsRun?.id
  const authorsRunUpdated = authorsRun?.updatedAt
  const authorsLive = authorsRun !== undefined && isLive(authorsRun.status)
  const authorsInput = authorsRun && authorsInputOf(authorsRun)

  const [authorsSteps, setAuthorsSteps] = useState<StepRow[]>([])
  useEffect(() => {
    if (!authorsRunId) {
      setAuthorsSteps([])
      return
    }
    let current = true
    void appRuns.get(authorsRunId).then((found) => {
      if (current) setAuthorsSteps(found?.steps ?? [])
    })
    return () => {
      current = false
    }
  }, [authorsRunId, authorsRunUpdated])

  useEffect(() => {
    if (!authorsLive) return
    setRunLive('authors', true)
    return () => setRunLive('authors', false)
  }, [authorsLive, setRunLive])

  // A page that finds a run it didn't start shows it from what the run kept.
  useEffect(() => {
    if (!authorsInput) return
    setAuthorPublish({
      copy: authorsInput.confirm,
      entries: authorsInput.entries,
      before: authorsInput.before,
      held: authorsInput.held,
      release: authorsInput.release,
    })
  }, [authorsRunId]) // eslint-disable-line react-hooks/exhaustive-deps

  const clearAuthorPublish = useCallback(() => {
    setAuthorPublish(null)
    setNotStarted(null)
    setRunHidden(false)
    if (!authorsRunId) return
    void (authorsRun?.status === 'waiting' ? appRuns.abandon(authorsRunId) : Promise.resolve()).then(() =>
      appRuns.dismiss(authorsRunId),
    )
  }, [authorsRun?.status, authorsRunId])

  // What only a page can do once the run has ended. Once per run, whichever page finds it.
  const appliedRef = useRef<string | null>(null)
  const authorsStatus = authorsRun?.status
  useEffect(() => {
    if (authorsStatus !== 'completed' || !authorsRun || !authorsRunId || appliedRef.current === authorsRunId) return
    appliedRef.current = authorsRunId
    const output = authorsOutputOf(authorsRun)!
    applyAuthorEntriesLocally(output.entries)
    setPipeline(output.pipeline)
    // A hidden run says it finished and asks about held items at once; a shown one waits for Done.
    if (runHidden) {
      outcomeToast(`Published ${authorsInput?.records.map((record) => record.name).join(', ')}.`)
      setReleaseAsk(authorsInput?.release ?? null)
      clearAuthorPublish()
    }
  }, [authorsStatus, authorsRunId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Not while it waits: the chip then says what for.
  const runProgress = authorsRun && isRunWorking(authorsRun.status) ? closeProgress(authorsRun) : null
  const { label: publishStep, index: publishStepIndex } = useRecordPublishStep(
    (authorsRun && closeProgress(authorsRun)?.record.seedLocalId) || undefined,
    Boolean(runProgress),
  )

  const authorRun: FeedMapConfirmRun | null = authorsRun
    ? authorsConfirmRunOf({
        run: authorsRun,
        steps: authorsSteps,
        // A failed run needs an answer, so it opens the dialog again.
        hidden: authorsLive ? runHidden || !authorPublish : runHidden,
        publishStepIndex,
        closingStepIndex: PUBLISH_RUN_STEPS.length,
      })
    : notStarted

  // The chip beside the verbs, while no close run has one.
  const publishChipLabel = runProgress
    ? recordsRunLabel(runProgress, publishStep)
    : authorRun?.state === 'running'
      ? (authorRun.waitingOn ?? 'Saving the assignment…')
      : null

  /** The confirm stays open through the run and shows its result (0242). */
  const confirmAuthorPublish = useCallback(async () => {
    const pending = authorPublish
    if (!pending || !pipeline?.id) return
    setRunHidden(false)
    setNotStarted(null)
    setError(null)
    const token = await ensureSession()
    if (!token) {
      const names = pending.copy.records.map((record) => record.name).join(', ')
      setNotStarted({
        state: 'failed',
        progress: null,
        published: [],
        closingStep: 'Saving the assignment',
        closing: false,
        closingFailure: `Couldn’t assign ${names}`,
        failedStep: 0,
        error: 'Sign in to billing to assign authors.',
        hidden: false,
      })
      return
    }
    const input: FeedMapAuthorsInput = {
      pipelineId: pipeline.id,
      publicationName: pipeline.publicationName ?? '',
      publicationSeedUid: pipeline.publicationSeedUid,
      records: pending.copy.records,
      entries: pending.entries,
      before: pending.before,
      held: pending.held,
      release: pending.release,
      confirm: pending.copy,
    }
    try {
      await appRuns.start(FEED_MAP_AUTHORS_KIND, input, {
        dedupeKey: subject,
        subjects: [subject, ...input.records.map((record) => record.seedLocalId)],
      })
    } catch (err) {
      console.warn('Assigning authors didn’t start', err)
      setError('Couldn’t start publishing these identities.')
    }
  }, [authorPublish, ensureSession, pipeline?.id, pipeline?.publicationName, pipeline?.publicationSeedUid, setError, subject])

  /** Try again from the record that failed; those already published keep their uids. */
  const retryAuthorPublish = useCallback(() => {
    setRunHidden(false)
    if (authorsRunId) void appRuns.retry(authorsRunId)
    else void confirmAuthorPublish()
  }, [authorsRunId, confirmAuthorPublish])

  /**
   * Before the press, or after a failure: the name goes back to what it was. The dialog offers it
   * on a run waiting for an answer too, which counts as busy, so this doesn't check busy.
   */
  const cancelAuthorPublish = useCallback(() => {
    if (!authorPublish) return
    applyAuthorEntriesLocally(authorPublish.before)
    clearAuthorPublish()
  }, [applyAuthorEntriesLocally, authorPublish, clearAuthorPublish])

  const hideAuthorPublish = useCallback(() => setRunHidden(true), [])

  /** Done opens the ask for the items the new identity answers (0248). */
  const doneAuthorPublish = useCallback(() => {
    setReleaseAsk(authorPublish?.release ?? null)
    clearAuthorPublish()
  }, [authorPublish?.release, clearAuthorPublish])

  return {
    authorsMapping,
    /** Who keeps a stand-in made now (0246). */
    keeper,
    unassignedFact,
    assigningRunId,
    setAssigningRunId,
    assignHeldAuthor,
    renderLookup,
    renderAuthorsStep,
    lookupPointer,
    authorNameCount: feedNames.length,
    unassignedNameCount,
    heldItemCount,
    authorPublish,
    authorPublishItems,
    authorRun,
    publishChipLabel,
    publishStepIndex,
    confirmAuthorPublish,
    retryAuthorPublish,
    cancelAuthorPublish,
    hideAuthorPublish,
    doneAuthorPublish,
    releaseAsk,
    releasing,
    releaseHeld,
    dismissRelease,
    isAuthorAssigned,
    /** An assignment is on its way to the server, so the saved entries are about to change. */
    writing: writingEntries > 0,
  }
}

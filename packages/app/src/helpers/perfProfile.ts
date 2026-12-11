/**
 * Profiling for the portfolio edit page and the create runs on `/dev/portfolio-checks`.
 *
 * Only dev builds and builds made with `VITE_PERF_PROFILE=1` have it (0227): `perfBuild` is a
 * build-time constant, every export below returns at once when it is false, and so a production
 * build without the flag drops this module, the HUD and the calls. Code that reaches the profiler
 * must go through these exports, or the module comes back; `test:perf-gate` builds production and
 * checks.
 *
 * In a build that has it, it is off until switched on: open any page with `?perf=1` (`?perf=0`
 * switches it off). The choice is kept in localStorage `permapress.perf` until changed, and the
 * HUD's **turn off** button clears it. Every export is a no-op while off.
 *
 * On, it records:
 *
 * - spans (`perfSpan`, `perfTime`), also written to the User Timing track (DevTools → Performance)
 * - marks and value transitions (`perfMark`, `usePerfTrace`)
 * - counters (`perfCount`)
 * - React commits per `<Profiler id>` (`onPerfRender`), in total and per second
 * - why a component rendered: which of its inputs changed since its last commit (`usePerfWhy`)
 * - long animation frames (or long tasks where LoAF isn't supported), each with the spans open at
 *   the time and, under LoAF, the scripts that ran
 *
 * Everything is recorded per visit: each mount of a page that calls `usePerfPage` starts one, and
 * each page load starts one named `(load)` for what happens before a page mounts. The session (all
 * visits in this tab) is saved to sessionStorage, so it survives a reload; spans still open when
 * the page unloaded are listed on their visit as `interrupted`. Times are wall-clock ms
 * (`performance.timeOrigin` + `performance.now()`), so visits from different loads share a clock.
 *
 * Read it from the console: `__ppPerf.table()` (the current visit), `__ppPerf.report()` (every
 * visit), `__ppPerf.download()`, `__ppPerf.clear()` (the whole session). The HUD
 * (components/Dev/PerfHud.tsx) shows the current visit live.
 */
import { useEffect, useRef, type ProfilerOnRenderCallback } from 'react'

const STORAGE_KEY = 'permapress.perf'
const SESSION_KEY = 'permapress.perf.session'
const MAX_EVENTS_PER_VISIT = 4000
const MAX_VISITS = 30
/** Saving serializes the whole session on the main thread, so it waits; pagehide saves at once. */
const SAVE_DELAY_MS = 10_000
const PREFIX = 'pp:'

/**
 * Whether this build has the profiler. Vite replaces both reads at build time, so in a production
 * build without `VITE_PERF_PROFILE=1` this is the literal `false` and everything behind it goes.
 */
export const perfBuild = !!import.meta.env?.DEV || import.meta.env?.VITE_PERF_PROFILE === '1'

export interface PerfSwitches {
  /** `?perf=` on the URL. */
  query: string | null
  /** localStorage `permapress.perf`. */
  stored: string | null
}

/**
 * Whether profiling runs on this page load of a build that has it. The URL wins over storage, and
 * only `'1'` switches it on. scripts/test-perf-gate.ts holds the rule.
 */
export function decidePerfEnabled({ query, stored }: PerfSwitches): boolean {
  return (query ?? stored) === '1'
}

function readEnabled(): boolean {
  let query: string | null = null
  let stored: string | null = null
  try {
    query = new URLSearchParams(window.location.search).get('perf')
    if (query === '0' || query === '1') localStorage.setItem(STORAGE_KEY, query)
    stored = localStorage.getItem(STORAGE_KEY)
  } catch {
    // Storage blocked: the URL alone decides, for this load only.
  }
  return decidePerfEnabled({ query, stored })
}

/** Switches profiling on or off for this tab and later loads, then reload. */
export function setPerfEnabled(on: boolean): void {
  try {
    if (on) localStorage.setItem(STORAGE_KEY, '1')
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage blocked: the reload below applies nothing.
  }
  const url = new URL(window.location.href)
  url.searchParams.delete('perf')
  window.location.replace(url.toString())
}

/** Fixed for the page load, so the hooks below may return before calling React's. */
export const perfEnabled = perfBuild && typeof window !== 'undefined' && readEnabled()

/** Wall-clock ms, comparable across page loads. */
const clock = () => performance.timeOrigin + performance.now()

type SpanEvent = { kind: 'span'; name: string; start: number; duration: number; detail?: unknown; error?: boolean }
type MarkEvent = { kind: 'mark'; name: string; start: number; detail?: unknown }
type FrameEvent = {
  kind: 'frame'
  start: number
  duration: number
  blocking: number
  /** Spans open while the frame ran. */
  during: string[]
  scripts?: Array<{ duration: number; invoker: string; source: string }>
}
type PerfEvent = SpanEvent | MarkEvent | FrameEvent

type RenderStat = { commits: number; mounts: number; actual: number; maxActual: number; base: number }

type Visit = {
  page: string
  href: string
  /** Which page load of the session (1 for the first). */
  load: number
  start: number
  end?: number
  endedBy?: 'navigate' | 'reload'
  /** Spans still open when the page unloaded. */
  interrupted?: Array<{ name: string; ageMs: number }>
  events: PerfEvent[]
  counters: Record<string, number>
  renders: Record<string, RenderStat>
  /** Commits per Profiler id, by whole wall-clock second. */
  commits: Record<string, Record<string, number>>
}

type Session = { startedAt: number; loads: number; visits: Visit[] }

/** Open spans by id, for attributing long frames and for `interrupted`. */
const open = new Map<number, { name: string; start: number }>()
let nextSpanId = 1
const listeners = new Set<() => void>()

function newVisit(page: string, load: number): Visit {
  return {
    page,
    href: typeof location === 'undefined' ? '' : location.pathname + location.search,
    load,
    start: clock(),
    events: [],
    counters: {},
    renders: {},
    commits: {},
  }
}

function isEmpty(v: Visit): boolean {
  return v.events.length === 0 && Object.keys(v.counters).length === 0 && Object.keys(v.renders).length === 0
}

/* ------------------------------------------------------------------ session and persistence */

type Saved = Session & { savedAt: number; inFlight: Array<{ name: string; start: number }> }

function restore(): Session {
  let saved: Saved | null = null
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    if (raw) saved = JSON.parse(raw) as Saved
  } catch {
    // Blocked or corrupt: start a new session.
  }
  if (!saved?.visits) {
    const session: Session = { startedAt: clock(), loads: 1, visits: [] }
    session.visits.push(newVisit('(load)', 1))
    return session
  }
  const last = saved.visits[saved.visits.length - 1]
  if (last && last.end == null) {
    last.end = saved.savedAt
    last.endedBy = 'reload'
    if (saved.inFlight.length) {
      last.interrupted = saved.inFlight.map((s) => ({ name: s.name, ageMs: Math.round(saved!.savedAt - s.start) }))
    }
  }
  const session: Session = { startedAt: saved.startedAt, loads: saved.loads + 1, visits: saved.visits }
  session.visits.push(newVisit('(load)', session.loads))
  return session
}

const session: Session = perfEnabled ? restore() : { startedAt: 0, loads: 0, visits: [] }
const current = () => session.visits[session.visits.length - 1]!

let saveTimer: ReturnType<typeof setTimeout> | null = null

function save() {
  if (saveTimer) {
    clearTimeout(saveTimer)
    saveTimer = null
  }
  const payload: Saved = { ...session, savedAt: clock(), inFlight: [...open.values()] }
  // Over the quota, halve the oldest visits' events until it fits.
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(payload))
      return
    } catch {
      const oldest = session.visits.find((v) => v.events.length > 100)
      if (!oldest) return
      oldest.events.splice(0, Math.ceil(oldest.events.length / 2))
    }
  }
}

function changed() {
  if (!saveTimer) saveTimer = setTimeout(save, SAVE_DELAY_MS)
  notify()
}

function push(e: PerfEvent) {
  const v = current()
  v.events.push(e)
  if (v.events.length > MAX_EVENTS_PER_VISIT) v.events.splice(0, v.events.length - MAX_EVENTS_PER_VISIT)
  changed()
}

let notifyQueued = false
function notify() {
  if (notifyQueued || listeners.size === 0) return
  notifyQueued = true
  setTimeout(() => {
    notifyQueued = false
    for (const l of listeners) l()
  }, 250)
}

/** Subscribes to changes (throttled to 4 Hz). For the HUD. */
export function subscribePerf(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/* ------------------------------------------------------------------ recording */

function userTiming(name: string, start: number, end: number, detail?: unknown) {
  try {
    performance.measure(PREFIX + name, { start: start - performance.timeOrigin, end: end - performance.timeOrigin, detail })
  } catch {
    // Older engines without the options form, or an uncloneable detail.
  }
}

/** Starts a span; call the returned function to end it. */
export function perfSpan(name: string, detail?: unknown): (extra?: { error?: boolean; detail?: unknown }) => number {
  if (!perfEnabled) return () => 0
  const id = nextSpanId++
  const start = clock()
  open.set(id, { name, start })
  return (extra) => {
    if (!open.has(id)) return 0
    open.delete(id)
    const end = clock()
    const merged = extra?.detail !== undefined ? { ...(detail as object), ...(extra.detail as object) } : detail
    push({ kind: 'span', name, start, duration: end - start, detail: merged, error: extra?.error })
    userTiming(name, start, end, merged)
    return end - start
  }
}

/** Times an async (or sync) function as one span. */
export async function perfTime<T>(name: string, fn: () => Promise<T> | T, detail?: unknown): Promise<T> {
  if (!perfEnabled) return fn()
  const end = perfSpan(name, detail)
  try {
    const out = await fn()
    end()
    return out
  } catch (e) {
    end({ error: true })
    throw e
  }
}

export function perfMark(name: string, detail?: unknown): void {
  if (!perfEnabled) return
  const start = clock()
  push({ kind: 'mark', name, start, detail })
  try {
    performance.mark(PREFIX + name, { startTime: start - performance.timeOrigin, detail })
  } catch {
    // See userTiming.
  }
}

export function perfCount(name: string, by = 1): void {
  if (!perfEnabled) return
  const c = current().counters
  c[name] = (c[name] ?? 0) + by
  changed()
}

/** `<Profiler id="…" onRender={onPerfRender}>`: commits, mounts and render time per id. */
export const onPerfRender: ProfilerOnRenderCallback = (id, phase, actualDuration, baseDuration) => {
  if (!perfEnabled) return
  const v = current()
  const s = (v.renders[id] ??= { commits: 0, mounts: 0, actual: 0, maxActual: 0, base: 0 })
  s.commits++
  if (phase === 'mount') s.mounts++
  s.actual += actualDuration
  s.maxActual = Math.max(s.maxActual, actualDuration)
  s.base = baseDuration
  const bucket = (v.commits[Math.floor(clock() / 1000)] ??= {})
  bucket[id] = (bucket[id] ?? 0) + 1
  changed()
}

/* eslint-disable react-hooks/rules-of-hooks -- `perfEnabled` never changes after load. */

/**
 * Counts why a component committed: `why <name>.<input>` for each input that changed since its
 * last commit (compared with Object.is), or `why <name>.(none)` when none did, which means a
 * parent re-rendered it or a hook inside it set state. `render <name>` counts every commit, and
 * with `instance`, `render <name>[<instance>]` counts them per instance.
 */
export function usePerfWhy(name: string, inputs: Record<string, unknown>, instance?: string): void {
  if (!perfEnabled) return
  const prev = useRef<Record<string, unknown> | null>(null)
  useEffect(() => {
    perfCount(`render ${name}`)
    if (instance) perfCount(`render ${name}[${instance}]`)
    const before = prev.current
    prev.current = inputs
    if (!before) return
    let changed = false
    for (const key of Object.keys(inputs)) {
      if (!Object.is(before[key], inputs[key])) {
        perfCount(`why ${name}.${key}`)
        changed = true
      }
    }
    if (!changed) perfCount(`why ${name}.(none)`)
  })
}

/** Counts `name` when the component mounts and each time `value` changes. */
export function usePerfCountChanges(name: string, value: unknown): void {
  if (!perfEnabled) return
  useEffect(() => {
    perfCount(name)
  }, [name, value])
}

/**
 * Marks each change of `value` as `name: prev → next`, with the time since the hook mounted. Use
 * it for the flags that decide when a page settles.
 */
export function usePerfTrace(name: string, value: unknown): void {
  if (!perfEnabled) return
  const prev = useRef<{ v: unknown; mounted: number } | null>(null)
  const key = traceKey(value)
  useEffect(() => {
    const now = clock()
    if (!prev.current) {
      prev.current = { v: key, mounted: now }
      perfMark(`${name}: ${key}`, { sinceMountMs: 0 })
      return
    }
    if (prev.current.v === key) return
    perfMark(`${name}: ${String(prev.current.v)} → ${key}`, { sinceMountMs: Math.round(now - prev.current.mounted) })
    prev.current.v = key
  }, [name, key])
}

/**
 * `usePerfTrace` for a value only the profile reads: `useValue` is a hook, called only while
 * profiling, so a page doesn't subscribe to it otherwise.
 */
export function usePerfTraceOf(name: string, useValue: () => unknown): void {
  if (!perfEnabled) return
  usePerfTrace(name, useValue())
}

function traceKey(v: unknown): string {
  if (v == null || typeof v !== 'object') return String(v)
  try {
    return JSON.stringify(v).slice(0, 80)
  } catch {
    return '[object]'
  }
}

/**
 * Starts a visit when the page mounts and ends it when it unmounts. What happens after the unmount
 * and before the next page mounts (a create run still finishing) stays on this visit.
 */
export function usePerfPage(name: string): void {
  if (!perfEnabled) return
  useEffect(() => {
    // An empty visit (the load's, or one StrictMode mounted and unmounted at once) is replaced.
    if (isEmpty(current())) session.visits.pop()
    session.visits.push(newVisit(name, session.loads))
    if (session.visits.length > MAX_VISITS) session.visits.splice(0, session.visits.length - MAX_VISITS)
    perfMark(`${name}: mount`)
    return () => {
      perfMark(`${name}: unmount`)
      const v = current()
      if (v.page === name && v.end == null) {
        v.end = clock()
        v.endedBy = 'navigate'
      }
      changed()
    }
  }, [name])
}

/* eslint-enable react-hooks/rules-of-hooks */

/* ------------------------------------------------------------------ long frames */

type LoafScript = { duration: number; invoker?: string; sourceURL?: string; sourceFunctionName?: string; sourceCharPosition?: number }
type LoafEntry = PerformanceEntry & { blockingDuration?: number; scripts?: LoafScript[] }

function openSpanNames(from: number, to: number): string[] {
  const names = new Set<string>()
  for (const s of open.values()) if (s.start <= to) names.add(s.name)
  // Spans that ended inside or after the frame started.
  const events = current().events
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]!
    if (e.kind !== 'span') continue
    if (e.start + e.duration < from) {
      if (e.start < from - 30_000) break
      continue
    }
    if (e.start <= to) names.add(e.name)
  }
  return [...names]
}

function shortSource(url = ''): string {
  return url.replace(/^https?:\/\/[^/]+/, '').replace(/\?.*$/, '')
}

function observeFrames() {
  if (typeof PerformanceObserver === 'undefined') return
  const types = PerformanceObserver.supportedEntryTypes ?? []
  const type = types.includes('long-animation-frame') ? 'long-animation-frame' : types.includes('longtask') ? 'longtask' : null
  if (!type) return
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as LoafEntry[]) {
        const start = performance.timeOrigin + entry.startTime
        const end = start + entry.duration
        push({
          kind: 'frame',
          start,
          duration: entry.duration,
          blocking: entry.blockingDuration ?? Math.max(0, entry.duration - 50),
          during: openSpanNames(start, end),
          scripts: entry.scripts
            ?.filter((s) => s.duration >= 5)
            .sort((a, b) => b.duration - a.duration)
            .slice(0, 5)
            .map((s) => ({
              duration: Math.round(s.duration),
              invoker: s.invoker ?? '',
              source: `${s.sourceFunctionName || '(anonymous)'} ${shortSource(s.sourceURL)}:${s.sourceCharPosition ?? ''}`,
            })),
        })
      }
    }).observe({ type, buffered: true })
  } catch {
    // Observer refused the type.
  }
}

/* ------------------------------------------------------------------ report */

type SpanStat = { name: string; count: number; totalMs: number; meanMs: number; p95Ms: number; maxMs: number; errors: number }

const round = (n: number) => Math.round(n * 10) / 10

function spanStats(events: PerfEvent[]): SpanStat[] {
  const by = new Map<string, number[]>()
  const errs = new Map<string, number>()
  for (const e of events) {
    if (e.kind !== 'span') continue
    const list = by.get(e.name) ?? []
    list.push(e.duration)
    by.set(e.name, list)
    if (e.error) errs.set(e.name, (errs.get(e.name) ?? 0) + 1)
  }
  return [...by.entries()]
    .map(([name, d]) => {
      const sorted = [...d].sort((a, b) => a - b)
      const total = d.reduce((a, b) => a + b, 0)
      return {
        name,
        count: d.length,
        totalMs: round(total),
        meanMs: round(total / d.length),
        p95Ms: round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))]!),
        maxMs: round(sorted[sorted.length - 1]!),
        errors: errs.get(name) ?? 0,
      }
    })
    .sort((a, b) => b.totalMs - a.totalMs)
}

function frameStats(v: Visit, now: number) {
  const frames = v.events.filter((e): e is FrameEvent => e.kind === 'frame')
  return {
    count: frames.length,
    blockingMs: Math.round(frames.reduce((a, f) => a + f.blocking, 0)),
    worstMs: Math.round(frames.reduce((a, f) => Math.max(a, f.duration), 0)),
    last10s: frames.filter((f) => f.start >= now - 10_000).length,
  }
}

function renderStats(v: Visit) {
  return Object.entries(v.renders)
    .map(([id, s]) => ({ id, ...s, actual: round(s.actual), maxActual: round(s.maxActual), base: round(s.base) }))
    .sort((a, b) => b.actual - a.actual)
}

function commitRate(v: Visit, now: number): PerfSnapshot['commitRate'] {
  const second = Math.floor(now / 1000)
  const by = new Map<string, number>()
  for (let s = second - 5; s < second; s++) {
    for (const [id, n] of Object.entries(v.commits[s] ?? {})) by.set(id, (by.get(id) ?? 0) + n)
  }
  const top = [...by.entries()].map(([id, n]): [string, number] => [id, round(n / 5)]).sort((a, b) => b[1] - a[1])
  // Profilers nest, so the total is the outermost one's rate, not the sum.
  return { perSec: top[0]?.[1] ?? 0, top: top.slice(0, 6) }
}

export type PerfSnapshot = {
  /** The current visit's page, and its place in the session. */
  page: string
  load: number
  visits: number
  /** Ms since the current visit started. */
  elapsedMs: number
  frames: { count: number; blockingMs: number; worstMs: number; last10s: number }
  spans: SpanStat[]
  counters: Record<string, number>
  renders: Array<{ id: string } & RenderStat>
  /** Commits per second over the last five whole seconds, in total and by Profiler id. */
  commitRate: { perSec: number; top: Array<[string, number]> }
  inFlight: Array<{ name: string; ageMs: number }>
}

/** What the HUD and `__ppPerf.table()` show: the current visit. */
export function perfSnapshot(): PerfSnapshot {
  const now = clock()
  const v = current()
  return {
    page: v.page,
    load: v.load,
    visits: session.visits.length,
    elapsedMs: Math.round(now - v.start),
    frames: frameStats(v, now),
    spans: spanStats(v.events),
    counters: { ...v.counters },
    renders: renderStats(v),
    commitRate: commitRate(v, now),
    inFlight: [...open.values()].map((s) => ({ name: s.name, ageMs: Math.round(now - s.start) })),
  }
}

function visitReport(v: Visit, now: number) {
  const rel = (t: number) => Math.round(t - v.start)
  const startSecond = Math.floor(v.start / 1000)
  return {
    page: v.page,
    href: v.href,
    load: v.load,
    startedAt: new Date(v.start).toISOString(),
    /** Seconds from the session's start. */
    startS: round((v.start - session.startedAt) / 1000),
    durationS: round(((v.end ?? now) - v.start) / 1000),
    endedBy: v.endedBy ?? (v === current() ? 'open' : undefined),
    interrupted: v.interrupted,
    frames: frameStats(v, now),
    spans: spanStats(v.events),
    counters: v.counters,
    renders: renderStats(v),
    longFrames: v.events
      .filter((e): e is FrameEvent => e.kind === 'frame')
      .sort((a, b) => b.duration - a.duration)
      .slice(0, 25)
      .map((f) => ({ ...f, start: rel(f.start), duration: Math.round(f.duration), blocking: Math.round(f.blocking) })),
    /** Seconds from the visit's start that had commits, with the busiest Profiler ids in each. */
    commitsPerSecond: Object.entries(v.commits)
      .map(([second, by]) => ({
        s: Number(second) - startSecond,
        ...Object.fromEntries(Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 6)),
      }))
      .sort((a, b) => a.s - b.s),
    /** Times are ms from the visit's start. */
    timeline: v.events
      .filter((e) => e.kind !== 'frame')
      .map((e) => ({ ...e, start: rel(e.start), ...('duration' in e ? { duration: round(e.duration) } : {}) })),
  }
}

/** Every visit in this tab's session, oldest first, for a bug report or a diff between runs. */
export function perfReport() {
  const now = clock()
  return {
    at: new Date().toISOString(),
    userAgent: navigator.userAgent,
    session: {
      startedAt: new Date(session.startedAt).toISOString(),
      loads: session.loads,
      visits: session.visits.map((v) => `${v.page} (load ${v.load})`),
    },
    visits: session.visits.map((v) => visitReport(v, now)),
  }
}

/** Forgets the whole session, saved copy included, and starts a visit for the current page. */
export function perfClear(): void {
  const page = current().end == null ? current().page : '(load)'
  session.visits.length = 0
  session.startedAt = clock()
  session.loads = 1
  session.visits.push(newVisit(page, 1))
  try {
    sessionStorage.removeItem(SESSION_KEY)
  } catch {
    // Nothing saved to remove.
  }
  notify()
}

function perfDownload(): void {
  const blob = new Blob([JSON.stringify(perfReport(), null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `permapress-perf-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

function perfTable(): void {
  const s = perfSnapshot()
  console.log(
    `[pp:perf] ${s.page} (load ${s.load}, visit ${s.visits}) · ${s.elapsedMs} ms · ${s.frames.count} long frames · ${s.frames.blockingMs} ms blocking · worst ${s.frames.worstMs} ms`,
  )
  console.table(s.spans)
  console.table(s.renders)
  console.table(s.counters)
  if (s.inFlight.length) console.table(s.inFlight)
}

if (perfEnabled) {
  observeFrames()
  // pagehide covers reloads and closing the tab; hidden covers a tab that's discarded later.
  window.addEventListener('pagehide', save)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') save()
  })
  ;(window as unknown as { __ppPerf: unknown }).__ppPerf = {
    report: perfReport,
    table: perfTable,
    clear: perfClear,
    download: perfDownload,
    snapshot: perfSnapshot,
  }
}

export { perfDownload }

/**
 * Live numbers for the current visit from helpers/perfProfile.ts, pinned to the bottom-left
 * corner. Renders nothing when profiling is off, and a build without the profiler keeps only that
 * (helpers/perfProfile.ts, `perfBuild`). Collapsed it shows long frames, blocking time and
 * commits per second; open it shows the slowest spans, the busiest Profiler ids, counters and
 * anything still in flight. Copy and download take every visit in the session; clear forgets them;
 * turn off stops profiling and reloads.
 */
import { FC, ReactNode, useEffect, useState } from 'react'
import {
  perfClear,
  perfDownload,
  perfEnabled,
  perfReport,
  perfSnapshot,
  setPerfEnabled,
  subscribePerf,
  type PerfSnapshot,
} from '~/helpers/perfProfile'

const OPEN_KEY = 'permapress.perf.hudOpen'

const PerfHud: FC = () => {
  if (!perfEnabled) return null
  return <Hud />
}

const Hud: FC = () => {
  const [snap, setSnap] = useState<PerfSnapshot>(perfSnapshot)
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(OPEN_KEY) === '1'
    } catch {
      return false
    }
  })
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const unsubscribe = subscribePerf(() => setSnap(perfSnapshot()))
    // In-flight ages and the 10 s window move without new events.
    const t = setInterval(() => setSnap(perfSnapshot()), 1000)
    return () => {
      unsubscribe()
      clearInterval(t)
    }
  }, [])

  const toggle = () => {
    setOpen((o) => {
      try {
        localStorage.setItem(OPEN_KEY, o ? '0' : '1')
      } catch {
        // Only the HUD's own state.
      }
      return !o
    })
  }

  const copy = async () => {
    await navigator.clipboard.writeText(JSON.stringify(perfReport(), null, 2))
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }

  const f = snap.frames
  const btn = 'rounded border border-ink-3/40 px-1.5 py-0.5 hover:bg-wash'

  return (
    <div className="fixed bottom-2 left-2 z-[1000] max-h-[70vh] w-[min(440px,calc(100vw-16px))] overflow-auto rounded-md border border-ink-3/40 bg-paper/95 p-2 font-mono text-[11px] leading-snug text-ink shadow-lg">
      <div className="flex items-center gap-2">
        <button type="button" className="font-bold" onClick={toggle} aria-expanded={open}>
          perf {open ? '▾' : '▸'}
        </button>
        <span className={f.last10s > 0 ? 'text-danger' : 'text-ink-2'}>
          {f.count} long frames · {f.blockingMs} ms blocking · worst {f.worstMs} ms · {snap.commitRate.perSec} commits/s
        </span>
        <span className="ml-auto shrink-0 text-ink-3" title={`page load ${snap.load}; ${snap.visits} visits in this session`}>
          {snap.page} · {Math.round(snap.elapsedMs / 1000)} s
        </span>
      </div>
      {open ? (
        <div className="mt-2 space-y-2">
          <div className="flex gap-1.5">
            <button type="button" className={btn} onClick={() => void copy()}>
              {copied ? 'copied' : 'copy report'}
            </button>
            <button type="button" className={btn} onClick={perfDownload}>
              download
            </button>
            <button type="button" className={btn} onClick={perfClear}>
              clear session
            </button>
            <button type="button" className={btn} onClick={() => setPerfEnabled(false)}>
              turn off
            </button>
            <span className="self-center text-ink-3">
              load {snap.load} · {snap.visits} {snap.visits === 1 ? 'visit' : 'visits'}
            </span>
          </div>
          {snap.inFlight.length ? (
            <Section title="in flight">
              {snap.inFlight.map((s, i) => (
                <Row key={i} label={s.name} value={`${s.ageMs} ms`} />
              ))}
            </Section>
          ) : null}
          <Section title="spans (total · count · max)">
            {snap.spans.slice(0, 14).map((s) => (
              <Row key={s.name} label={s.name} value={`${s.totalMs} · ${s.count} · ${s.maxMs}${s.errors ? ` · ${s.errors} err` : ''}`} />
            ))}
          </Section>
          <Section title={`commits per second, last 5 s (${snap.commitRate.perSec}/s)`}>
            {snap.commitRate.top.map(([id, n]) => (
              <Row key={id} label={id} value={`${n}/s`} />
            ))}
          </Section>
          <Section title="commits (count · total ms · max)">
            {snap.renders.slice(0, 10).map((r) => (
              <Row key={r.id} label={r.id} value={`${r.commits} · ${r.actual} · ${r.maxActual}`} />
            ))}
          </Section>
          <Section title="counters">
            {Object.entries(snap.counters)
              .sort((a, b) => b[1] - a[1])
              .slice(0, 20)
              .map(([k, v]) => (
                <Row key={k} label={k} value={String(v)} />
              ))}
          </Section>
        </div>
      ) : null}
    </div>
  )
}

const Section: FC<{ title: string; children: ReactNode }> = ({ title, children }) => (
  <div>
    <div className="font-bold text-ink-2">{title}</div>
    {children}
  </div>
)

const Row: FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex gap-2">
    <span className="min-w-0 flex-1 truncate" title={label}>
      {label}
    </span>
    <span className="shrink-0 tabular-nums text-ink-2">{value}</span>
  </div>
)

export default PerfHud

import { timingSafeEqual } from 'node:crypto'

/**
 * On-demand CPU profiles of one request, for finding where a slow render spends its time without
 * a deploy per guess. `?profile=<SITE_PROFILE_TOKEN>` renders the page as usual under V8's
 * sampling profiler and answers with the `.cpuprofile` (open it in Chrome DevTools' Performance
 * panel or VS Code) instead of the HTML; the summary is also logged as `profile <path> …` lines.
 * With the variable unset, or a wrong token, the parameter is ignored and the page renders.
 * Needs Node's inspector, so it works on Vercel and under `node`, not in the Bun dev server.
 */

type CallFrame = { functionName: string; url: string; lineNumber: number }
type ProfileNode = { id: number; callFrame: CallFrame; children?: number[] }
export type CpuProfile = {
  nodes: ProfileNode[]
  startTime: number
  endTime: number
  samples: number[]
  timeDeltas: number[]
}

const NO_STORE = { 'Cache-Control': 'private, no-store' }
let profiling = false

export function profileRequested(
  url: URL,
  token = process.env.SITE_PROFILE_TOKEN ?? import.meta.env.SITE_PROFILE_TOKEN,
): boolean {
  const asked = url.searchParams.get('profile')
  if (!token || !asked) return false
  const a = Buffer.from(asked)
  const b = Buffer.from(token)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function profileRequest(
  path: string,
  run: () => Promise<Response>,
  log: (line: string) => void = console.log,
): Promise<Response> {
  if (profiling) {
    return new Response('A profile is already running on this instance; try again.\n', {
      status: 409,
      headers: NO_STORE,
    })
  }
  let Session: typeof import('node:inspector/promises').Session
  try {
    ;({ Session } = await import('node:inspector/promises'))
  } catch {
    return new Response('CPU profiling needs Node’s inspector, which this runtime lacks.\n', {
      status: 501,
      headers: NO_STORE,
    })
  }
  profiling = true
  const session = new Session()
  try {
    session.connect()
    await session.post('Profiler.enable')
    await session.post('Profiler.setSamplingInterval', { interval: 1000 })
    await session.post('Profiler.start')
    const response = await run()
    // Render the whole page: Astro keeps rendering after the Response exists.
    const bytes = (await response.arrayBuffer()).byteLength
    const { profile } = (await session.post('Profiler.stop')) as { profile: CpuProfile }
    for (const line of summarizeProfile(profile)) log(`profile ${path} ${line}`)
    const name = path.replace(/[^a-z0-9-]+/gi, '_').replace(/^_+|_+$/g, '') || 'index'
    return new Response(JSON.stringify(profile), {
      headers: {
        ...NO_STORE,
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="${name}.cpuprofile"`,
        'X-Profiled-Status': String(response.status),
        'X-Profiled-Bytes': String(bytes),
        'Server-Timing': response.headers.get('Server-Timing') ?? '',
      },
    })
  } finally {
    session.disconnect()
    profiling = false
  }
}

const SPECIAL = new Set(['(root)', '(program)', '(idle)', '(garbage collector)'])

function frameKey({ functionName, url, lineNumber }: CallFrame): string {
  const name = functionName || '(anonymous)'
  if (SPECIAL.has(name) || !url) return name
  const inPackage = url.match(/\/node_modules\/(.+)$/)
  const file = inPackage ? inPackage[1] : url.replace(/^.*\//, '')
  return `${name} ${file}:${lineNumber + 1}`
}

/**
 * The profile as log lines: the split between work, idle, GC and V8's own time; the functions
 * with the most self time; then the most inclusive time, each function counted once per sample
 * however deep it recurses. Inclusive time is what names a culprit like `extractBody`.
 */
export function summarizeProfile(profile: CpuProfile, top = 15): string[] {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]))
  const parent = new Map<number, number>()
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id)

  const self = new Map<string, number>()
  const inclusive = new Map<string, number>()
  let total = 0
  profile.samples.forEach((id, i) => {
    const ms = (profile.timeDeltas[i] ?? 0) / 1000
    total += ms
    const node = byId.get(id)
    if (!node) return
    const key = frameKey(node.callFrame)
    self.set(key, (self.get(key) ?? 0) + ms)
    const seen = new Set<string>()
    for (let at: number | undefined = id; at !== undefined; at = parent.get(at)) {
      const k = frameKey(byId.get(at)!.callFrame)
      if (k === '(root)' || seen.has(k)) continue
      seen.add(k)
      inclusive.set(k, (inclusive.get(k) ?? 0) + ms)
    }
  })

  const ms = (v: number | undefined) => `${Math.round(v ?? 0)}ms`
  const pct = (v: number) => `${Math.round((100 * v) / (total || 1))}%`
  const work = total - [...SPECIAL].reduce((a, k) => a + (self.get(k) ?? 0), 0)
  const ranked = (m: Map<string, number>, skipSpecial: boolean) =>
    [...m]
      .filter(([k]) => !(skipSpecial && SPECIAL.has(k)))
      .sort((a, b) => b[1] - a[1])
      .slice(0, top)
  return [
    `sampled=${ms(total)} work=${ms(work)} idle=${ms(self.get('(idle)'))} ` +
      `gc=${ms(self.get('(garbage collector)'))} program=${ms(self.get('(program)'))}`,
    ...ranked(self, true).map(([k, v]) => `self=${ms(v)} ${pct(v)} ${k}`),
    ...ranked(inclusive, true).map(([k, v]) => `incl=${ms(v)} ${pct(v)} ${k}`),
  ]
}

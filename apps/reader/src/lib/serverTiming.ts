/**
 * Times the steps of one render. Each step logs a line as it finishes, so a request that times
 * out still leaves the steps it got through in the runtime logs; `header()` gives the
 * `Server-Timing` value for a response that completes. A CDN hit replays the header of the miss
 * that rendered it, so read it only beside `x-vercel-cache: MISS`. Given the middleware's
 * `requestStart`, the first entry, `before`, is the time from the request reaching the middleware
 * to the page's code starting.
 */
export function serverTiming(
  path: string,
  requestStart?: number,
  log: (line: string) => void = console.log,
) {
  const entries: string[] = []
  if (requestStart !== undefined) {
    const ms = performance.now() - requestStart
    entries.push(`before;dur=${ms.toFixed(1)}`)
    log(`timing ${path} before=${Math.round(ms)}ms`)
  }
  return {
    async time<T>(name: string, work: Promise<T>): Promise<T> {
      const start = performance.now()
      try {
        return await work
      } finally {
        const ms = performance.now() - start
        entries.push(`${name};dur=${ms.toFixed(1)}`)
        log(`timing ${path} ${name}=${Math.round(ms)}ms`)
      }
    },
    header(): string {
      return entries.join(', ')
    },
  }
}

const instance = Math.random().toString(16).slice(2, 6)
let served = 0
const TICK_MS = 20

/**
 * Times a whole request, for the middleware: how long until the page's Response exists, and how
 * much of that time the event loop was blocked, measured as how late a 20 ms timer fires.
 * Synchronous work anywhere in the function (ours, the Seed SDK's, a render) counts as blocked;
 * waiting on the network does not. `instance=a1b2#1` is the first request a function instance
 * served, so a cold start shows as `#1`, and that request's lines end with the Node version the
 * instance runs, `node=v22.24.0`. The version stays out of the headers, which anyone can read.
 * Appends `response` and `blocked` to `Server-Timing`.
 *
 * Astro keeps rendering after the Response exists, so the body is passed through and a second
 * line, `body=`, logs when its last byte left: total time, bytes, blocked time and the heap.
 */
export async function timeRequest(
  path: string,
  handle: (requestStart: number) => Promise<Response>,
  log: (line: string) => void = console.log,
): Promise<Response> {
  const start = performance.now()
  const n = ++served
  const servedBy = `instance=${instance}#${n}${n === 1 ? ` node=${process.version}` : ''}`
  let last = start
  let blocked = 0
  let maxLag = 0
  const lagSince = (now: number) => {
    const lag = now - last - TICK_MS
    if (lag > 0) {
      blocked += lag
      maxLag = Math.max(maxLag, lag)
    }
    last = now
  }
  const tick = setInterval(() => lagSince(performance.now()), TICK_MS)
  const ms = () => Math.round(performance.now() - start)
  const done = (line: string) => {
    clearInterval(tick)
    lagSince(performance.now())
    log(line)
  }

  let response: Response
  try {
    response = await handle(start)
  } catch (err) {
    done(`timing ${path} response=${ms()}ms blocked=${Math.round(blocked)}ms status=error ${servedBy}`)
    throw err
  }
  lagSince(performance.now())
  const ready = performance.now() - start
  try {
    response.headers.append(
      'Server-Timing',
      `response;dur=${ready.toFixed(1)}, blocked;dur=${blocked.toFixed(1)}`,
    )
  } catch {
    // A redirect's headers are immutable; the log line still has the numbers.
  }
  log(
    `timing ${path} response=${Math.round(ready)}ms blocked=${Math.round(blocked)}ms ` +
      `maxlag=${Math.round(maxLag)}ms status=${response.status} ${servedBy}`,
  )
  if (!response.body) {
    clearInterval(tick)
    return response
  }

  let bytes = 0
  const bodyDone = (end: string) => {
    const mb = (b: number) => Math.round(b / 1048576)
    const { heapUsed, rss } = process.memoryUsage()
    done(
      `timing ${path} body=${ms()}ms bytes=${bytes} blocked=${Math.round(blocked)}ms ` +
        `maxlag=${Math.round(maxLag)}ms end=${end} heap=${mb(heapUsed)}MB rss=${mb(rss)}MB ` +
        servedBy,
    )
  }
  const reader = response.body.getReader()
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done: finished, value } = await reader.read()
        if (finished) {
          bodyDone('done')
          controller.close()
          return
        }
        bytes += value.byteLength
        controller.enqueue(value)
      } catch (err) {
        bodyDone('error')
        controller.error(err)
      }
    },
    cancel(reason) {
      bodyDone('cancelled')
      return reader.cancel(reason)
    },
  })
  return new Response(body, response)
}

import { afterEach, beforeAll, describe, expect, jest, spyOn, test } from 'bun:test'
import { serverTiming, timeRequest } from './serverTiming'

describe('serverTiming', () => {
  test('logs each step as it finishes and lists them in order in the header', async () => {
    const lines: string[] = []
    const timing = serverTiming('/deai-news-489bca1b', undefined, (line) => lines.push(line))

    expect(await timing.time('pub', Promise.resolve('a'))).toBe('a')
    await timing.time('posts', new Promise((r) => setTimeout(r, 5)))

    expect(lines).toHaveLength(2)
    expect(lines[0]).toMatch(/^timing \/deai-news-489bca1b pub=\d+ms$/)
    expect(timing.header()).toMatch(/^pub;dur=\d+\.\d, posts;dur=\d+\.\d$/)
  })

  test('a step that throws is still logged, and the error passes through', async () => {
    const lines: string[] = []
    const timing = serverTiming('/posts', undefined, (line) => lines.push(line))

    await expect(timing.time('directory', Promise.reject(new Error('EAS down')))).rejects.toThrow(
      'EAS down',
    )
    expect(lines).toHaveLength(1)
    expect(timing.header()).toStartWith('directory;dur=')
  })

  test('given the request start, the first entry is the time before the page ran', () => {
    const lines: string[] = []
    const timing = serverTiming('/posts', performance.now() - 50, (line) => lines.push(line))

    expect(lines[0]).toMatch(/^timing \/posts before=\d+ms$/)
    expect(Number(timing.header().match(/^before;dur=([\d.]+)$/)?.[1])).toBeGreaterThanOrEqual(50)
  })
})

describe('timeRequest', () => {
  // Use up the first request, whose lines also name the Node version.
  beforeAll(async () => {
    await timeRequest('/', async () => new Response(null), () => {})
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  // On a fake clock: a real one also counts the time a busy machine keeps the process waiting.
  test('counts synchronous work as blocked and network waits as not', async () => {
    jest.useFakeTimers()
    const clock = performance.now.bind(performance)
    let spun = 0
    const now = spyOn(performance, 'now').mockImplementation(() => clock() + spun)
    try {
      const lines: string[] = []
      const pending = timeRequest(
        '/posts',
        async () => {
          await new Promise((r) => setTimeout(r, 60))
          // Synchronous work: the clock moves on and no timer fires.
          spun += 150
          return new Response('ok', { headers: { 'Server-Timing': 'directory;dur=1.0' } })
        },
        (line) => lines.push(line),
      )
      // The network wait: timers fire on time.
      jest.advanceTimersByTime(60)
      const response = await pending

      // The 150 ms of work, less the 20 ms until the next tick was due.
      expect(response.headers.get('Server-Timing')).toBe('directory;dur=1.0, response;dur=210.0, blocked;dur=130.0')
      expect(lines[0]).toMatch(
        /^timing \/posts response=210ms blocked=130ms maxlag=130ms status=200 instance=[0-9a-f]+#\d+$/,
      )
    } finally {
      now.mockRestore()
    }
  })

  test('logs a second line when the last byte of the body has left', async () => {
    const lines: string[] = []
    const response = await timeRequest(
      '/posts',
      async () => new Response('<html>' + 'x'.repeat(994)),
      (line) => lines.push(line),
    )
    expect(lines).toHaveLength(1)
    expect(await response.text()).toHaveLength(1000)
    expect(lines[1]).toMatch(
      /^timing \/posts body=\d+ms bytes=1000 blocked=\d+ms maxlag=\d+ms end=done heap=\d+MB rss=\d+MB instance=[0-9a-f]+#\d+$/,
    )
  })

  test('a redirect keeps its immutable headers and is still logged', async () => {
    const lines: string[] = []
    const response = await timeRequest(
      '/old',
      async () => Response.redirect('https://permapress.xyz/new', 301),
      (line) => lines.push(line),
    )
    expect(response.status).toBe(301)
    expect(lines[0]).toContain('status=301')
  })

  test("only an instance's first request names the Node version, and only in the log", async () => {
    // A copy of the module that has served nothing yet. A variable, as tsc can't resolve the query.
    const unserved = './serverTiming?unserved'
    const fresh: typeof import('./serverTiming') = await import(unserved)
    const lines: string[] = []
    const request = () =>
      fresh.timeRequest('/posts', async () => new Response('ok'), (line) => lines.push(line))

    const first = await request()
    await first.text()
    await (await request()).text()

    expect(lines).toHaveLength(4)
    expect(lines[0]).toEndWith(`#1 node=${process.version}`)
    expect(lines[1]).toEndWith(`#1 node=${process.version}`)
    expect(lines[2]).toEndWith('#2')
    expect(lines[3]).toEndWith('#2')
    expect(first.headers.get('Server-Timing')).not.toContain('node')
  })
})

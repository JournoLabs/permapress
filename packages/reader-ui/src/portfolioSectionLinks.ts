/**
 * A portfolio's section links (0200, 0276). The links are anchors and work without this. With it, a
 * click scrolls the page on the travel tokens, the link in view is marked (`aria-current`), and
 * Top appears once the row has stuck. `apps/reader` runs it from a page script, the authoring app's
 * Preview from the component, in the frame's own document.
 */

/** The space between the row and a label it scrolled to (0276). */
const LANDING_GAP = 12
/** The distance at which a scroll takes `--motion-travel-max`. */
const TRAVEL_FULL_DISTANCE = 5000
/** The tokens' values, for a document without `tokens.css`. */
const TRAVEL_DEFAULTS: { min: number; max: number; ease: [number, number, number, number] } = {
  min: 800,
  max: 1300,
  ease: [0.45, 0, 0.15, 1],
}

/** A CSS duration in milliseconds, or null when it isn't one. */
export function parseDuration(value: string): number | null {
  const match = /^\s*(-?[\d.]+)(ms|s)\s*$/.exec(value)
  if (!match) return null
  const n = Number(match[1])
  return Number.isFinite(n) ? (match[2] === 's' ? n * 1000 : n) : null
}

/** The four numbers of a `cubic-bezier(…)`, or null. */
export function parseCubicBezier(value: string): [number, number, number, number] | null {
  const match = /cubic-bezier\(\s*([^)]+)\)/.exec(value)
  const nums = match?.[1]!.split(',').map((n) => Number(n.trim()))
  return nums && nums.length === 4 && nums.every(Number.isFinite) ? (nums as [number, number, number, number]) : null
}

/** The progress at time `t` (0–1) along a CSS cubic Bézier. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const at = (u: number, a: number, b: number) => 3 * (1 - u) * (1 - u) * u * a + 3 * (1 - u) * u * u * b + u * u * u
  return (t) => {
    if (t <= 0) return 0
    if (t >= 1) return 1
    let lo = 0
    let hi = 1
    let u = t
    for (let i = 0; i < 30; i++) {
      const x = at(u, x1, x2)
      if (Math.abs(x - t) < 1e-5) break
      if (x < t) lo = u
      else hi = u
      u = (lo + hi) / 2
    }
    return at(u, y1, y2)
  }
}

/** How long a scroll of `distance` px takes: the square root of the distance, min to max (0276). */
export function travelDuration(distance: number, min: number, max: number): number {
  if (max <= 0) return 0
  return Math.round(min + (max - min) * Math.min(1, Math.sqrt(Math.abs(distance) / TRAVEL_FULL_DISTANCE)))
}

function travelTokens(doc: Document) {
  const win = doc.defaultView
  const style = win ? win.getComputedStyle(doc.documentElement) : null
  const read = (name: string) => style?.getPropertyValue(name) ?? ''
  const min = parseDuration(read('--motion-travel-min')) ?? TRAVEL_DEFAULTS.min
  const max = parseDuration(read('--motion-travel-max')) ?? TRAVEL_DEFAULTS.max
  const ease = parseCubicBezier(read('--motion-travel-ease')) ?? TRAVEL_DEFAULTS.ease
  return { min, max, ease: cubicBezier(...ease) }
}

export function watchPortfolioSections(nav: HTMLElement): () => void {
  const doc = nav.ownerDocument
  const win = doc.defaultView
  if (!win) return () => {}
  const list = nav.querySelector<HTMLElement>('[data-portfolio-list]') ?? nav
  const top = nav.querySelector<HTMLAnchorElement>('[data-portfolio-top]')
  const links = Array.from(list.querySelectorAll<HTMLAnchorElement>('a[href^="#"]'))
  const targets = links.map((a) => doc.getElementById(decodeURIComponent(a.hash.slice(1))))
  const root = () => doc.scrollingElement ?? doc.documentElement

  let frame = 0
  let last = -1
  /** While a clicked link's scroll runs, its mark holds. */
  let held: number | null = null
  let travel = 0
  let travelDone: (() => void) | null = null

  const mark = (current: number) => {
    links.forEach((a, i) => {
      if (i === current) a.setAttribute('aria-current', 'true')
      else a.removeAttribute('aria-current')
    })
    // On a narrow page the list scrolls sideways; keep the marked link in it. Only the list moves.
    const link = links[current]
    if (link && last !== current) {
      last = current
      const left = link.offsetLeft // the list is the links' offset parent
      if (left < list.scrollLeft || left + link.offsetWidth > list.scrollLeft + list.clientWidth) {
        list.scrollLeft = Math.max(0, left - 16)
      }
    }
  }

  const update = () => {
    frame = 0
    const scrolled = root().scrollTop
    // The row is sticky at the top: once it is there and the page has moved, Top is offered.
    if (top) {
      const stuck = scrolled > 0 && nav.getBoundingClientRect().top <= 0.5
      top.toggleAttribute('data-shown', stuck)
      top.inert = !stuck
    }
    if (held !== null) return
    // A jump lands its label just under the links (`scroll-margin-top`); count it as in view.
    const line = nav.getBoundingClientRect().bottom + 40
    let current = 0
    targets.forEach((target, i) => {
      if (target && target.getBoundingClientRect().top <= line) current = i
    })
    // At the foot of the page the last section may never reach the line; it is the one in view.
    if (scrolled > 0 && win.innerHeight + scrolled >= root().scrollHeight - 2) current = targets.length - 1
    mark(current)
  }

  const stop = () => {
    if (!travel) return
    win.cancelAnimationFrame(travel)
    travel = 0
    const done = travelDone
    travelDone = null
    done?.()
  }

  /** Scroll the page to `to` on the travel tokens; instant when they are zero (0167). */
  const scrollTo = (to: number, done: () => void) => {
    stop()
    const el = root()
    const end = Math.max(0, Math.min(to, el.scrollHeight - win.innerHeight))
    const from = el.scrollTop
    const { min, max, ease } = travelTokens(doc)
    const duration = travelDuration(end - from, min, max)
    if (duration <= 0 || Math.abs(end - from) < 2) {
      el.scrollTop = end
      done()
      return
    }
    let start: number | null = null
    travelDone = done
    const step = (now: number) => {
      start ??= now
      const k = Math.min(1, (now - start) / duration)
      el.scrollTop = from + (end - from) * ease(k)
      if (k < 1) {
        travel = win.requestAnimationFrame(step)
        return
      }
      travel = 0
      const finish = travelDone
      travelDone = null
      finish?.()
    }
    travel = win.requestAnimationFrame(step)
  }

  /**
   * Back returns to where the reader was (0276). Not in a frame: Preview's entries would land in the
   * authoring app's history.
   */
  const pushHash = (hash: string) => {
    if (win.top !== win) return
    try {
      const url = new URL(win.location.href)
      url.hash = hash
      if (url.href !== win.location.href) win.history.pushState(null, '', url.href)
    } catch {
      // A page whose URL can't take a hash keeps its entry; the scroll still runs.
    }
  }

  // Preview's frame cancels every click before this runs (0179), so `defaultPrevented` says nothing.
  const onLink = (e: MouseEvent) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const link = (e.target as Element | null)?.closest?.('a')
    if (!link) return
    if (link === top) {
      e.preventDefault()
      held = null
      scrollTo(0, update)
      pushHash('')
      return
    }
    const i = links.indexOf(link as HTMLAnchorElement)
    const target = targets[i]
    if (i < 0 || !target) return
    e.preventDefault()
    stop()
    held = i
    mark(i)
    const at = target.getBoundingClientRect().top + root().scrollTop - nav.offsetHeight - LANDING_GAP
    scrollTo(at, () => {
      held = null
      update()
    })
    pushHash(link.hash)
  }

  const onScroll = () => {
    if (!frame) frame = win.requestAnimationFrame(update)
  }
  // A reader who reaches for the page takes it back at once.
  const interrupts = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const
  update()
  nav.addEventListener('click', onLink)
  win.addEventListener('scroll', onScroll, { passive: true })
  win.addEventListener('resize', onScroll)
  interrupts.forEach((type) => win.addEventListener(type, stop, { passive: true }))
  return () => {
    stop()
    if (frame) win.cancelAnimationFrame(frame)
    nav.removeEventListener('click', onLink)
    win.removeEventListener('scroll', onScroll)
    win.removeEventListener('resize', onScroll)
    interrupts.forEach((type) => win.removeEventListener(type, stop))
  }
}

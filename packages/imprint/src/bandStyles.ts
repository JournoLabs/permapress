/**
 * The generative banner styles — decisions 0204 and 0212. Each draws SVG body markup on a frame
 * 1200 wide and `h` high, in the accent only: 160 for the page's band, 300 for the share card's
 * banner (0206).
 * A taller frame is drawn at the same scale, with more of the pattern, never stretched; counts that
 * were fixed for 160 grow with the height and are unchanged at 160. Ported from
 * `prototype/permapress-imprint-empty-banners-generative.html` and, for portfolios,
 * `prototype/permapress-imprint-empty-banners-portfolio.html`; where a style differs from the
 * prototype it is only in how the path is written down (relative coordinates, curvature-sampled
 * curves, shared Voronoi edges), so the drawing keeps its character and stays under 0204's 80 KB
 * budget at 160.
 */

export const FRAME_W = 1200
export const FRAME_H = 160
const W = FRAME_W

export type Rand = () => number
export type Noise = (x: number, y: number, octaves?: number) => number
export type DrawContext = {
  /** The accent. */
  a: string
  r: Rand
  n: Noise
  /** The accent at 7% on paper, for use in a `style` attribute (it names `var(--paper)`). */
  ground: string
  /** Prefix for ids inside this band's SVG, unique per instance. */
  id: string
  /** Frame height: `FRAME_H` for the page, taller for the share card. */
  h: number
}
type Pt = [number, number]

export const fnv = (s: string): number => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** mulberry32: a small seeded PRNG, so a seed always yields the same sequence. */
export const mulberry = (seed: number): Rand => () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Value noise summed into fBm, seeded. */
export const makeNoise = (seed: number): Noise => {
  const hash = (ix: number, iy: number) => {
    let h = seed ^ Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263)
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    h ^= h >>> 16
    return (h >>> 0) / 4294967296
  }
  const sm = (t: number) => t * t * (3 - 2 * t)
  const noise = (x: number, y: number) => {
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    const fx = sm(x - ix)
    const fy = sm(y - iy)
    const a = hash(ix, iy)
    const b = hash(ix + 1, iy)
    const c = hash(ix, iy + 1)
    const d = hash(ix + 1, iy + 1)
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
  }
  return (x, y, oct = 4) => {
    let s = 0
    let amp = 0.5
    let f = 1
    let n = 0
    for (let o = 0; o < oct; o++) {
      s += amp * noise(x * f + o * 17.3, y * f - o * 9.1)
      n += amp
      amp *= 0.5
      f *= 2.03
    }
    return s / n
  }
}

/* ---- writing paths compactly ---- */

const f1 = (n: number) => Math.round(n * 10) / 10

/** A number counted in 1/q of a frame unit (tenths by default), with no leading zero. */
const num = (steps: number, q = 10): string => {
  const s = String(steps / q)
  if (s.startsWith('0.')) return s.slice(1)
  if (s.startsWith('-0.')) return '-' + s.slice(2)
  return s
}

/** Join numbers with the fewest separators SVG path syntax allows. */
const joinNums = (parts: string[]): string => {
  let out = ''
  let prev = ''
  for (const p of parts) {
    if (out && !p.startsWith('-') && !(p.startsWith('.') && prev.includes('.'))) out += ' '
    out += p
    prev = p
  }
  return out
}

/** Open or closed polyline: absolute start, then relative steps from the rounded positions. */
const poly = (pts: Pt[], close = false): string => {
  if (pts.length === 0) return ''
  let px = Math.round(pts[0][0] * 10)
  let py = Math.round(pts[0][1] * 10)
  const steps: string[] = []
  for (let i = 1; i < pts.length; i++) {
    const x = Math.round(pts[i][0] * 10)
    const y = Math.round(pts[i][1] * 10)
    if (x === px && y === py) continue
    steps.push(num(x - px), num(y - py))
    px = x
    py = y
  }
  return `M${joinNums([num(Math.round(pts[0][0] * 10)), num(Math.round(pts[0][1] * 10))])}${steps.length ? 'l' + joinNums(steps) : ''}${close ? 'Z' : ''}`
}

/**
 * Many open polylines as one chain: each starts with a move relative to where the last one ended,
 * and the steps after it are implicit relative lines.
 */
const chain = (runs: Pt[][], q = 10): string => {
  let out = ''
  let px = 0
  let py = 0
  for (const run of runs) {
    if (run.length < 2) continue
    const parts: string[] = []
    for (const [fx, fy] of run) {
      const x = Math.round(fx * q)
      const y = Math.round(fy * q)
      parts.push(num(x - px, q), num(y - py, q))
      px = x
      py = y
    }
    // After an absolute M the implied lines are absolute too, so the first run needs its own l.
    out += out
      ? 'm' + joinNums(parts)
      : `M${joinNums(parts.slice(0, 2))}l${joinNums(parts.slice(2))}`
  }
  return out
}

/** Round-capped dots as zero-length strokes: one absolute move, then relative moves. */
const dots = (pts: Pt[]): string => {
  let out = ''
  let px = 0
  let py = 0
  pts.forEach(([fx, fy], i) => {
    const x = Math.round(fx * 10)
    const y = Math.round(fy * 10)
    out += i
      ? `m${joinNums([num(x - px), num(y - py)])}h0`
      : `M${joinNums([num(x), num(y)])}h0`
    px = x
    py = y
  })
  return out
}

/** Ramer–Douglas–Peucker: keep points where the curve bends, drop the ones on a straight run. */
const simplify = (pts: Pt[], tol: number): Pt[] => {
  if (pts.length < 3) return pts
  const keep = new Uint8Array(pts.length)
  keep[0] = 1
  keep[pts.length - 1] = 1
  const stack: [number, number][] = [[0, pts.length - 1]]
  const t2 = tol * tol
  while (stack.length) {
    const [s, e] = stack.pop()!
    const [ax, ay] = pts[s]
    const dx = pts[e][0] - ax
    const dy = pts[e][1] - ay
    const len2 = dx * dx + dy * dy || 1e-9
    let worst = -1
    let at = -1
    for (let i = s + 1; i < e; i++) {
      const cross = (pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx
      const d2 = (cross * cross) / len2
      if (d2 > worst) {
        worst = d2
        at = i
      }
    }
    if (worst > t2) {
      keep[at] = 1
      stack.push([s, at], [at, e])
    }
  }
  return pts.filter((_, i) => keep[i])
}

/* ---- publication styles: built, geometric ---- */

const guilloche = ({ a, r, h: H }: DrawContext) => {
  // Two families of waves whose phase advances line by line, so neighbours cross and weave as on a
  // rose-engine plate. A slow third wave swells the weave so no stretch repeats.
  const period = 150 + r() * 120
  const k = (Math.PI * 2) / period
  const slow = 0.0023 + r() * 0.0015
  const ps = r() * 6.28
  const amp = 16 + r() * 10
  const fam = (n: number, sign: number, ph: number) => {
    const dph = sign * (0.42 + r() * 0.2)
    let d = ''
    for (let i = 0; i < n; i++) {
      const base = -24 + ((H + 48) * i) / (n - 1)
      const line: Pt[] = []
      for (let x = -10; x <= W + 10; x += 6) {
        const swell = 0.55 + 0.45 * Math.sin(slow * x + ps + i * 0.05)
        line.push([x, base + amp * swell * Math.sin(k * x + ph + i * dph) + 5 * Math.sin(k * 2.618 * x - i * 0.3)])
      }
      d += poly(line)
    }
    return d
  }
  // Twenty lines across 160 (plus the overhang); a taller frame gets more at the same spacing.
  const lines = Math.round((20 * (H + 48)) / (FRAME_H + 48))
  return `<path d="${fam(lines, 1, r() * 6.28)}" fill="none" stroke="${a}" stroke-width=".7" opacity=".55"/><path d="${fam(lines, -1, r() * 6.28)}" fill="none" stroke="${a}" stroke-width=".7" opacity=".4"/>`
}

const truchet = ({ a, r, h: H }: DrawContext) => {
  // Multi-scale Truchet: a quadtree of squares, each carrying two quarter-arcs. Smaller cells sit on top.
  const leaves: [number, number, number, number][] = []
  const split = (x: number, y: number, s: number, depth: number) => {
    const p = [0.75, 0.55, 0.4, 0][depth]
    if (s > 20 && r() < p) {
      const h = s / 2
      split(x, y, h, depth + 1)
      split(x + h, y, h, depth + 1)
      split(x, y + h, h, depth + 1)
      split(x + h, y + h, h, depth + 1)
    } else leaves.push([x, y, s, depth])
  }
  for (let y = 0; y < H; y += 160) for (let x = 0; x < W; x += 160) split(x, y, 160, 0)
  let fills = ''
  let arcs = ''
  for (const [x, y, s, depth] of leaves) {
    const h = s / 2
    const flip = r() < 0.5
    if ((Math.round(x / s) + Math.round(y / s) + depth) % 2) fills += `M${x} ${y}h${s}v${s}h${-s}Z`
    const sw = f1(Math.max(1.2, s * 0.09))
    arcs += flip
      ? `<path d="M${x + h} ${y}A${h} ${h} 0 0 1 ${x} ${y + h}M${x + s} ${y + h}A${h} ${h} 0 0 0 ${x + h} ${y + s}" stroke-width="${sw}"/>`
      : `<path d="M${x + h} ${y}A${h} ${h} 0 0 0 ${x + s} ${y + h}M${x} ${y + h}A${h} ${h} 0 0 1 ${x + h} ${y + s}" stroke-width="${sw}"/>`
  }
  return `<path d="${fills}" fill="${a}" opacity=".07"/><g fill="none" stroke="${a}" opacity=".5">${arcs}</g>`
}

const penrose = ({ a, r, h: H }: DrawContext) => {
  // Penrose P3 by Robinson-triangle subdivision. Aperiodic: no part of it repeats by translation.
  const phi = (1 + Math.sqrt(5)) / 2
  const cx = r() * W
  const cy = H / 2 + (r() - 0.5) * 400
  const R = 1500
  const rot = r() * Math.PI * 2
  type Tri = [0 | 1, Pt, Pt, Pt]
  let tris: Tri[] = []
  for (let i = 0; i < 10; i++) {
    let b: Pt = [cx + R * Math.cos(rot + ((2 * i - 1) * Math.PI) / 10), cy + R * Math.sin(rot + ((2 * i - 1) * Math.PI) / 10)]
    let c: Pt = [cx + R * Math.cos(rot + ((2 * i + 1) * Math.PI) / 10), cy + R * Math.sin(rot + ((2 * i + 1) * Math.PI) / 10)]
    if (i % 2 === 0) [b, c] = [c, b]
    tris.push([0, [cx, cy], b, c])
  }
  const lerp = (p: Pt, q: Pt, t: number): Pt => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
  const touches = ([, A, B, C]: Tri) => {
    const xs = [A[0], B[0], C[0]]
    const ys = [A[1], B[1], C[1]]
    return Math.max(...xs) > -20 && Math.min(...xs) < W + 20 && Math.max(...ys) > -20 && Math.min(...ys) < H + 20
  }
  for (let gen = 0; gen < 8; gen++) {
    const next: Tri[] = []
    for (const [k, A, B, C] of tris) {
      if (k === 0) {
        const P = lerp(A, B, 1 / phi)
        next.push([0, C, P, B], [1, P, C, A])
      } else {
        const Q = lerp(B, A, 1 / phi)
        const Rr = lerp(B, C, 1 / phi)
        next.push([1, Rr, C, A], [1, Q, Rr, B], [0, Rr, Q, A])
      }
    }
    tris = next.filter(touches)
  }
  let thin = ''
  let thick = ''
  let edges = ''
  for (const [k, A, B, C] of tris) {
    const d = poly([A, B, C], true)
    if (k === 0) thin += d
    else thick += d
    edges += poly([C, A, B])
  }
  return `<path d="${thin}" fill="${a}" opacity=".2"/><path d="${thick}" fill="${a}" opacity=".06"/><path d="${edges}" fill="none" stroke="${a}" stroke-width=".8" opacity=".4" stroke-linejoin="round"/>`
}

const halftone = ({ a, n, h: H }: DrawContext) => {
  // An AM halftone screen at 45 degrees, the angle presses give the black plate. Dot size follows
  // fBm tone. Dots are binned by size and drawn as round-capped zero-length strokes.
  const pitch = 9
  const c = Math.SQRT1_2
  const bins: Pt[][] = Array.from({ length: 9 }, () => [])
  for (let v = -W; v < W + H; v += pitch)
    for (let u = -H; u < W + H; u += pitch) {
      const x = (u - v) * c
      const y = (u + v) * c
      if (x < -6 || x > W + 6 || y < -6 || y > H + 6) continue
      let t = n(x / 260, y / 260, 4)
      t = Math.min(1, Math.max(0, (t - 0.28) / 0.46))
      const b = Math.round(t * 8)
      if (b) bins[b].push([x, y])
    }
  return bins
    .map((pts, b) =>
      pts.length
        ? `<path d="${dots(pts)}" stroke="${a}" stroke-width="${f1((b / 8) * pitch * 0.95)}" stroke-linecap="round" opacity=".42"/>`
        : '',
    )
    .join('')
}

const voronoi = ({ a, r, n, id, h: H }: DrawContext) => {
  // Sites thinned by noise, cells clipped by bisector half-planes, filled by noise tone. Each cell is
  // written once; the edges stroke the same paths through <use>, under one group opacity.
  const sites: Pt[] = []
  for (let y = -10; y < H + 10; y += 11)
    for (let x = -10; x < W + 10; x += 11) {
      const px = x + r() * 11
      const py = y + r() * 11
      if (r() < 0.25 + n(px / 300, py / 300) * 0.75) sites.push([px, py])
    }
  const clip = (poly: Pt[], a0: number, b0: number, c0: number): Pt[] => {
    const out: Pt[] = []
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i]
      const q = poly[(i + 1) % poly.length]
      const fp = a0 * p[0] + b0 * p[1] - c0
      const fq = a0 * q[0] + b0 * q[1] - c0
      if (fp <= 0) out.push(p)
      if (fp * fq < 0) {
        const t = fp / (fp - fq)
        out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])])
      }
    }
    return out
  }
  // Only sites within sqrt(3200) of a site can cut its cell, so look them up in a 60-unit grid,
  // in their original order so the cells come out as the all-pairs loop draws them.
  const bucket = new Map<string, number[]>()
  const cellKey = (x: number, y: number) => `${Math.floor(x / 60)},${Math.floor(y / 60)}`
  sites.forEach((p, i) => {
    const k = cellKey(p[0], p[1])
    if (!bucket.has(k)) bucket.set(k, [])
    bucket.get(k)!.push(i)
  })
  const near = (p: Pt): Pt[] => {
    const gx = Math.floor(p[0] / 60)
    const gy = Math.floor(p[1] / 60)
    const idx: number[] = []
    for (let i = gx - 1; i <= gx + 1; i++)
      for (let j = gy - 1; j <= gy + 1; j++) idx.push(...(bucket.get(`${i},${j}`) ?? []))
    return idx.sort((x, y) => x - y).map((i) => sites[i])
  }
  const groups = ['', '', '', '']
  for (const s of sites) {
    let cell: Pt[] = [
      [s[0] - 40, s[1] - 40],
      [s[0] + 40, s[1] - 40],
      [s[0] + 40, s[1] + 40],
      [s[0] - 40, s[1] + 40],
    ]
    for (const t of near(s)) {
      if (t === s) continue
      const dx = t[0] - s[0]
      const dy = t[1] - s[1]
      if (dx * dx + dy * dy > 3200) continue
      cell = clip(cell, dx, dy, (dx * (s[0] + t[0]) + dy * (s[1] + t[1])) / 2)
      if (cell.length < 3) break
    }
    if (cell.length < 3) continue
    const tone = Math.min(3, Math.floor(n(s[0] / 160 + 50, s[1] / 160) * 3.2))
    groups[tone] += poly(cell, true)
  }
  const defs = groups.map((d, i) => `<path id="${id}c${i}" d="${d}"/>`).join('')
  const fills = [0.04, 0.12, 0.22].map((o, i) => `<use href="#${id}c${i}" fill="${a}" opacity="${o}"/>`).join('')
  const edges = groups.map((_, i) => `<use href="#${id}c${i}"/>`).join('')
  return `<defs>${defs}</defs>${fills}<g fill="none" stroke="${a}" stroke-width=".8" opacity=".45">${edges}</g>`
}

/** L-system plants are written in half frame units: thousands of 2–4 unit steps, and tenths put them over budget. */
const LSYSTEM_Q = 2

const lsystem = ({ a, r, h: H }: DrawContext) => {
  // Bracketed L-system plants rising from the lower edge. Collinear steps are written as one, and
  // every branch is one chained path. On a taller frame the plants grow with it, at the same
  // stroke, so they still reach the top.
  const k = H / FRAME_H
  const runs: Pt[][] = []
  const rule = 'F[+F]F[-F][F]'
  let s = 'F'
  for (let g = 0; g < 4; g++) s = s.replace(/F/g, rule)
  for (let x0 = 20 + r() * 40; x0 < W; x0 += (70 + r() * 90) * k) {
    const ang = ((20 + r() * 9) * Math.PI) / 180
    const step = (2.2 + r() * 1.6) * k
    let x = x0
    let y = H + 4
    let t = -Math.PI / 2 + (r() - 0.5) * 0.4
    const st: [number, number, number][] = []
    let run: Pt[] = [[x, y]]
    let runT = t
    const flush = () => {
      if (run.length > 1) runs.push(run)
    }
    for (const c of s) {
      if (c === 'F') {
        x += Math.cos(t) * step
        y += Math.sin(t) * step
        if (run.length > 1 && t === runT) run[run.length - 1] = [x, y]
        else run.push([x, y])
        runT = t
      } else if (c === '+') t += ang
      else if (c === '-') t -= ang
      else if (c === '[') st.push([x, y, t])
      else if (c === ']') {
        flush()
        ;[x, y, t] = st.pop()!
        run = [[x, y]]
        runT = t
      }
    }
    flush()
  }
  return `<path d="${chain(runs, LSYSTEM_Q)}" fill="none" stroke="${a}" stroke-width=".8" opacity=".55" stroke-linecap="round"/>`
}

/* ---- identity styles: drawn, organic ---- */

// Ink drop (Jaffer): P' = C + (P - C) * sqrt(1 + r^2 / |P - C|^2)
const drop = (pts: Pt[], cx: number, cy: number, rad: number) => {
  const r2 = rad * rad
  for (const p of pts) {
    const dx = p[0] - cx
    const dy = p[1] - cy
    const d2 = dx * dx + dy * dy || 1e-6
    const s = Math.sqrt(1 + r2 / d2)
    p[0] = cx + dx * s
    p[1] = cy + dy * s
  }
}

const vortex = (pts: Pt[], cx: number, cy: number, z: number, lam: number) => {
  for (const p of pts) {
    const dx = p[0] - cx
    const dy = p[1] - cy
    const t = z * Math.exp(-((Math.hypot(dx, dy) / lam) ** 2))
    const c = Math.cos(t)
    const s = Math.sin(t)
    p[0] = cx + dx * c - dy * s
    p[1] = cy + dx * s + dy * c
  }
}

const swirl = ({ a, r, h: H }: DrawContext) => {
  // Stripes turned by four to six vortices with a Gaussian falloff, as a stylus drawn in circles
  // marbles the bath. Warped at the prototype's density, then sampled where the stripes bend.
  const lines: Pt[][] = []
  // Lines come in pairs; a taller frame adds pairs below, at the same spacing.
  for (let i = 0, count = 26 + 2 * Math.ceil((H - FRAME_H) / 20); i < count; i++) {
    const y = -40 + i * 10
    const line: Pt[] = []
    for (let x = -60; x <= W + 60; x += 3.5) line.push([x, y])
    lines.push(line)
  }
  const pts = lines.flat()
  for (let q = 0, n = 4 + Math.floor(r() * 3); q < n; q++)
    vortex(pts, ((q + 0.3 + r() * 0.4) / n) * W, 30 + r() * (H - 60), (r() < 0.5 ? -1 : 1) * (2.2 + r() * 2), 45 + r() * 40)
  let out = ''
  for (let i = 0; i < lines.length - 1; i += 2) {
    const ring = [...simplify(lines[i], 0.25), ...simplify(lines[i + 1].slice().reverse(), 0.25)]
    out += `<path d="${poly(ring, true)}" fill="${a}" opacity="${[0.22, 0.12, 0.32][(i / 2) % 3]}"/>`
  }
  return out
}

const contour = ({ a, n, h: H }: DrawContext) => {
  // Marching squares on fBm. Every fifth level is an index contour, as on a survey map.
  const g = 8
  const cols = W / g + 1
  const rowsN = Math.ceil(H / g) + 1
  const v: number[] = []
  for (let j = 0; j < rowsN; j++) for (let i = 0; i < cols; i++) v.push(n((i * g) / 230, (j * g) / 230, 5))
  let lo = 1
  let hi = 0
  for (const x of v) {
    lo = Math.min(lo, x)
    hi = Math.max(hi, x)
  }
  const levels = 22
  const at = (i: number, j: number) => v[j * cols + i]
  const SEGS: Record<number, [number, number][]> = {
    1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 0], [1, 2]], 6: [[0, 2]], 7: [[3, 2]],
    8: [[2, 3]], 9: [[0, 2]], 10: [[0, 1], [2, 3]], 11: [[1, 2]], 12: [[1, 3]], 13: [[0, 1]], 14: [[0, 3]],
  }
  const thin: Pt[][] = []
  const thick: Pt[][] = []
  for (let l = 1; l < levels; l++) {
    const t = lo + ((hi - lo) * l) / levels
    const d: Pt[][] = []
    for (let j = 0; j < rowsN - 1; j++)
      for (let i = 0; i < cols - 1; i++) {
        const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
        const c = Number(q[0] > t) | (Number(q[1] > t) << 1) | (Number(q[2] > t) << 2) | (Number(q[3] > t) << 3)
        if (c === 0 || c === 15) continue
        const x = i * g
        const y = j * g
        const lerp = (p: number, q2: number) => ((t - p) / (q2 - p)) * g
        const e: Pt[] = [
          [x + lerp(q[0], q[1]), y],
          [x + g, y + lerp(q[1], q[2])],
          [x + lerp(q[3], q[2]), y + g],
          [x, y + lerp(q[0], q[3])],
        ]
        for (const [s0, s1] of SEGS[c]) d.push([e[s0], e[s1]])
      }
    ;(l % 5 === 0 ? thick : thin).push(...d)
  }
  return `<path d="${chain(thin)}" fill="none" stroke="${a}" stroke-width=".8" opacity=".4" stroke-linecap="round"/><path d="${chain(thick)}" fill="none" stroke="${a}" stroke-width="1.6" opacity=".55" stroke-linecap="round"/>`
}

const ridgelines = ({ a, n, r, ground, h: H }: DrawContext) => {
  // Stacked plots that occlude the ones behind, after the Unknown Pleasures cover.
  const gap = 9.5
  const rows = 17 + Math.ceil((H - FRAME_H) / gap)
  const centre = 0.25 + r() * 0.5
  let out = ''
  for (let i = 0; i < rows; i++) {
    const base = 16 + i * gap
    const line: Pt[] = [[-10, H + 10]]
    for (let x = -10; x <= W + 10; x += 6) {
      const env = Math.exp(-Math.pow((x / W - centre) / 0.28, 2)) * 0.8 + n(x / 400, i * 0.5 + 40, 2) * 0.5
      const pk = Math.pow(n(x / 70, i * 0.9, 4), 3) * 150 * env
      line.push([x, base - pk + 24])
    }
    line.push([W + 10, H + 10])
    out += `<path d="${poly(line, true)}"/>`
  }
  return `<g style="fill:${ground}" stroke="${a}" stroke-width=".9" stroke-opacity=".6">${out}</g>`
}

const stipple = ({ a, n, r, h: H }: DrawContext) => {
  // Hedcut-style stippling: dots on a jittered grid, kept with a probability set by hill-shading
  // a fractal surface, so dense dots read as the shadowed side of soft forms.
  const pitch = 4.2
  const light = [-0.6, -0.8]
  const e = 3
  const kept: Pt[] = []
  const h = (x: number, y: number) => n(x / 210, y / 210, 4)
  for (let y = 0; y < H; y += pitch)
    for (let x = 0; x < W; x += pitch) {
      const px = x + (r() - 0.5) * pitch
      const py = y + (r() - 0.5) * pitch
      const gx = (h(px + e, py) - h(px - e, py)) * 260
      const gy = (h(px, py + e) - h(px, py - e)) * 260
      const len = Math.hypot(gx, gy, 1)
      const shade = (light[0] * -gx + light[1] * -gy + 0.35) / len
      const dens = Math.min(1, Math.max(0, 0.5 - shade * 1.1 + (0.5 - h(px, py)) * 0.6)) ** 1.2
      if (r() < dens) kept.push([px, py])
    }
  return `<path d="${dots(kept)}" stroke="${a}" stroke-width="1.8" stroke-linecap="round" opacity=".72"/>`
}

const stone = ({ a, r, h: H }: DrawContext) => {
  // Ebru's battal: ringed ink drops, each pushing every earlier drop aside. Nothing is combed.
  const shapes: { pts: Pt[]; o: number }[] = []
  const count = Math.round(((26 + Math.floor(r() * 10)) * H) / FRAME_H)
  for (let k = 0; k < count; k++) {
    const cx = r() * W
    const cy = r() * H
    const rings = 2 + Math.floor(r() * 3)
    const r0 = 10 + r() * 22
    for (let j = rings; j >= 1; j--) {
      const rad = (r0 * j) / rings
      drop(shapes.flatMap((sh) => sh.pts), cx, cy, rad)
      const pts: Pt[] = []
      for (let t = 0; t < 72; t++) {
        const th = (t / 72) * Math.PI * 2
        pts.push([cx + rad * Math.cos(th), cy + rad * Math.sin(th)])
      }
      shapes.push({ pts, o: [0.3, 0.12, 0.22][(k + j) % 3] })
    }
  }
  return (
    `<rect width="${W}" height="${H}" fill="${a}" opacity=".1"/>` +
    shapes.map((sh) => `<path d="${poly(sh.pts, true)}" fill="${a}" opacity="${sh.o}"/>`).join('')
  )
}

const packing = ({ a, r, n, id, h: H }: DrawContext) => {
  // Circles placed at random and grown until they touch, largest size set by noise.
  const cs: [number, number, number][] = []
  const cell = 24
  const grid = new Map<string, [number, number, number][]>()
  const key = (i: number, j: number) => i + ',' + j
  for (let t = 0, tries = Math.round((9000 * H) / FRAME_H); t < tries; t++) {
    const x = r() * W
    const y = r() * H
    let rad = 4 + Math.pow(n(x / 260, y / 260), 2) * 46
    const gi = Math.floor(x / cell)
    const gj = Math.floor(y / cell)
    for (let i = gi - 3; i <= gi + 3 && rad > 1.5; i++)
      for (let j = gj - 3; j <= gj + 3; j++)
        for (const c of grid.get(key(i, j)) || []) rad = Math.min(rad, Math.hypot(c[0] - x, c[1] - y) - c[2] - 1.5)
    if (rad < 2) continue
    const c: [number, number, number] = [x, y, rad]
    cs.push(c)
    for (let i = Math.floor((x - rad) / cell); i <= Math.floor((x + rad) / cell); i++)
      for (let j = Math.floor((y - rad) / cell); j <= Math.floor((y + rad) / cell); j++) {
        const k = key(i, j)
        if (!grid.has(k)) grid.set(k, [])
        grid.get(k)!.push(c)
      }
  }
  // Every third circle is filled. Each circle is written once; the outlines stroke both paths
  // through <use>, under one group opacity.
  const circle = ([x, y, rad]: [number, number, number]) => {
    const r10 = Math.round(rad * 10)
    const rr = num(r10)
    return `M${joinNums([num(Math.round(x * 10) - r10), num(Math.round(y * 10))])}a${joinNums([rr, rr])} 0 1 0 ${joinNums([num(2 * r10), '0'])}a${joinNums([rr, rr])} 0 1 0 ${joinNums([num(-2 * r10), '0'])}`
  }
  let filled = ''
  let open = ''
  cs.forEach((c, i) => {
    if (i % 3 === 0) filled += circle(c)
    else open += circle(c)
  })
  return `<defs><path id="${id}p0" d="${filled}"/><path id="${id}p1" d="${open}"/></defs><use href="#${id}p0" fill="${a}" opacity=".16"/><g fill="none" stroke="${a}" stroke-width=".8" opacity=".5"><use href="#${id}p0"/><use href="#${id}p1"/></g>`
}

/* ---- portfolio styles: paper, handled (decision 0212) ---- */

/** The accent mixed into paper, for opaque pieces; a `style` value, since it names `var(--paper)`. */
export const onPaper = (a: string, pct: number) => `color-mix(in srgb, ${a} ${pct}%, var(--paper))`

const P = (p: Pt) => `${f1(p[0])} ${f1(p[1])}`
const rot = ([x, y]: Pt, cx: number, cy: number, t: number): Pt => {
  const c = Math.cos(t)
  const s = Math.sin(t)
  const dx = x - cx
  const dy = y - cy
  return [cx + dx * c - dy * s, cy + dx * s + dy * c]
}

/** Keep the side of a convex polygon where a·x + b·y ≤ c (one Sutherland–Hodgman edge). */
const clipHalf = (poly: Pt[], a: number, b: number, c: number): Pt[] => {
  const out: Pt[] = []
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]
    const q = poly[(i + 1) % poly.length]
    const fp = a * p[0] + b * p[1] - c
    const fq = a * q[0] + b * q[1] - c
    if (fp <= 0) out.push(p)
    if (fp * fq < 0) {
      const t = fp / (fp - fq)
      out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])])
    }
  }
  return out
}

const area = (poly: Pt[]) => {
  let s = 0
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]
    const q = poly[(i + 1) % poly.length]
    s += p[0] * q[1] - q[0] * p[1]
  }
  return Math.abs(s) / 2
}

const centroid = (poly: Pt[]): Pt =>
  poly.reduce<Pt>((m, p) => [m[0] + p[0] / poly.length, m[1] + p[1] / poly.length], [0, 0])

const bounds = (poly: Pt[]) => {
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const [x, y] of poly) {
    minX = Math.min(minX, x)
    maxX = Math.max(maxX, x)
    minY = Math.min(minY, y)
    maxY = Math.max(maxY, y)
  }
  return { minX, maxX, minY, maxY }
}

/** The part of the segment p0→p1 inside a convex polygon (Cyrus–Beck), or null. */
const clipSeg = (p0: Pt, p1: Pt, poly: Pt[]): [Pt, Pt] | null => {
  let t0 = 0
  let t1 = 1
  const dx = p1[0] - p0[0]
  const dy = p1[1] - p0[1]
  let sgn = 0
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]
    const q = poly[(i + 1) % poly.length]
    sgn += p[0] * q[1] - q[0] * p[1]
  }
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]
    const q = poly[(i + 1) % poly.length]
    // Outward normal of the edge p→q.
    let nx = q[1] - p[1]
    let ny = p[0] - q[0]
    if (sgn < 0) {
      nx = -nx
      ny = -ny
    }
    const num = nx * (p0[0] - p[0]) + ny * (p0[1] - p[1])
    const den = nx * dx + ny * dy
    if (Math.abs(den) < 1e-9) {
      if (num > 0) return null
      continue
    }
    const t = -num / den
    if (den < 0) t0 = Math.max(t0, t)
    else t1 = Math.min(t1, t)
    if (t0 > t1) return null
  }
  return [
    [p0[0] + dx * t0, p0[1] + dy * t0],
    [p0[0] + dx * t1, p0[1] + dy * t1],
  ]
}

/** The frame, with a 12-unit overhang so cuts and pieces run off every edge. */
const frame = (H: number): Pt[] => [
  [-12, -12],
  [W + 12, -12],
  [W + 12, H + 12],
  [-12, H + 12],
]

/** A count fixed for 160, grown with the frame so a taller one has the same density. */
const perHeight = (count: number, H: number) => Math.round((count * H) / FRAME_H)

const clippings = ({ a, r, n, h: H }: DrawContext) => {
  // Cuttings pasted down in no order: each piece has two scissor-cut edges and two torn ones, sits
  // a few degrees off square and covers what was pasted before it. Size follows noise, so the band
  // has a few large cuttings and runs of small ones. The pieces are blank (0212).
  const tear = (p: Pt, q: Pt): Pt[] => {
    const pts: Pt[] = [p]
    const steps = Math.max(2, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3.5))
    const nx = -(q[1] - p[1])
    const ny = q[0] - p[0]
    const L = Math.hypot(nx, ny) || 1
    let off = 0
    for (let i = 1; i < steps; i++) {
      off = off * 0.55 + (r() - 0.5) * 3.2
      const t = i / steps
      pts.push([p[0] + (q[0] - p[0]) * t + (nx / L) * off, p[1] + (q[1] - p[1]) * t + (ny / L) * off])
    }
    return pts
  }
  let out = ''
  const count = perHeight(34 + Math.floor(r() * 12), H)
  for (let k = 0; k < count; k++) {
    const cx = -40 + r() * (W + 80)
    const cy = -10 + r() * (H + 20)
    const s = 0.35 + Math.pow(n(cx / 300, cy / 300 + 7), 1.6) * 2.2
    const w = (50 + r() * 90) * s
    const h = (34 + r() * 50) * s
    const t = (r() - 0.5) * 0.28
    const c = (
      [
        [cx - w / 2, cy - h / 2],
        [cx + w / 2, cy - h / 2],
        [cx + w / 2, cy + h / 2],
        [cx - w / 2, cy + h / 2],
      ] as Pt[]
    ).map((p) => rot(p, cx, cy, t))
    // Which pair of adjacent edges is torn.
    const torn = Math.floor(r() * 4)
    const pts: Pt[] = []
    const tornRuns: Pt[][] = []
    for (let e = 0; e < 4; e++) {
      const p = c[e]
      const q = c[(e + 1) % 4]
      if (e === torn || e === (torn + 1) % 4) {
        const seg = tear(p, q)
        pts.push(...seg)
        tornRuns.push([...seg, q])
      } else pts.push(p)
    }
    const o = [10, 16, 24, 33][Math.floor(r() * 4)]
    // Each piece's fill and torn edge are drawn in turn, so a later piece covers both. Only the torn
    // edges take the group's stroke.
    out += `<path d="${poly(pts, true)}" style="fill:${onPaper(a, o)};stroke:none"/><path d="${tornRuns.map((run) => poly(run)).join('')}"/>`
  }
  return `<rect width="${W}" height="${H}" fill="${a}" opacity=".05"/><g fill="none" stroke="${a}" stroke-width=".8" stroke-opacity=".55">${out}</g>`
}

const patchwork = ({ a, r, n, h: H }: DrawContext) => {
  // Pieced: the band is cut and cut again at uid-chosen angles, finer where noise says, and each
  // piece gets one of five treatments. Seams are stitched, drawn once per cut.
  const leaves: Pt[][] = []
  const seams: Pt[][] = []
  // Ten levels of cuts cover 160; each doubling of the frame needs one more.
  const maxDepth = 9 + Math.max(0, Math.ceil(Math.log2(H / FRAME_H)))
  const split = (shape: Pt[], depth: number) => {
    const [cx, cy] = centroid(shape)
    const want = 900 + Math.pow(n(cx / 320, cy / 320 + 3), 2) * 9000
    if (depth > maxDepth || area(shape) < want) {
      leaves.push(shape)
      return
    }
    const { minX, maxX, minY, maxY } = bounds(shape)
    // Cut across the longer extent, up to 28 degrees off square.
    const across = maxX - minX > (maxY - minY) * 1.1 ? 0 : Math.PI / 2
    const th = across + (r() - 0.5) * 0.98
    const px = cx + (r() - 0.5) * (maxX - minX) * 0.3
    const py = cy + (r() - 0.5) * (maxY - minY) * 0.3
    const na = Math.cos(th)
    const nb = Math.sin(th)
    const nc = na * px + nb * py
    const L = clipHalf(shape, na, nb, nc)
    const R = clipHalf(shape, -na, -nb, -nc)
    if (L.length < 3 || R.length < 3) {
      leaves.push(shape)
      return
    }
    const seg = clipSeg([px - nb * 3000, py + na * 3000], [px + nb * 3000, py - na * 3000], shape)
    if (seg) seams.push(seg)
    split(L, depth + 1)
    split(R, depth + 1)
  }
  split(frame(H), 0)
  const fills = ['', '', '']
  const hatch: Pt[][] = []
  const dotted: Pt[] = []
  const hatchAng = r() * Math.PI
  for (const shape of leaves) {
    const kind = Math.floor(r() * 5)
    if (kind < 3) {
      fills[kind] += poly(shape, true)
      continue
    }
    if (kind === 3) {
      // Hatched, at the portfolio's one hatch angle or square to it.
      const th = hatchAng + (r() < 0.5 ? 0 : Math.PI / 2)
      const ux = Math.cos(th)
      const uy = Math.sin(th)
      const [cx, cy] = centroid(shape)
      for (let o = -160; o <= 160; o += 4.5) {
        const seg = clipSeg([cx - uy * o - ux * 400, cy + ux * o - uy * 400], [cx - uy * o + ux * 400, cy + ux * o + uy * 400], shape)
        if (seg) hatch.push(seg)
      }
    } else {
      // Dotted, on a square grid. The piece is convex, so a point is inside when it is on one side
      // of every edge (either side, since the winding isn't fixed).
      const { minX, maxX, minY, maxY } = bounds(shape)
      const side = (x: number, y: number, sign: number) =>
        shape.every((p, i) => {
          const q = shape[(i + 1) % shape.length]
          return sign * ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) >= 0
        })
      for (let y = Math.ceil(minY / 6) * 6; y < maxY; y += 6)
        for (let x = Math.ceil(minX / 6) * 6; x < maxX; x += 6) if (side(x, y, 1) || side(x, y, -1)) dotted.push([x, y])
    }
  }
  return (
    `<path d="${fills[0]}" fill="${a}" opacity=".06"/><path d="${fills[1]}" fill="${a}" opacity=".15"/><path d="${fills[2]}" fill="${a}" opacity=".26"/>` +
    (hatch.length ? `<path d="${chain(hatch)}" stroke="${a}" stroke-width=".8" opacity=".4"/>` : '') +
    (dotted.length ? `<path d="${dots(dotted)}" stroke="${a}" stroke-width="2" stroke-linecap="round" opacity=".38"/>` : '') +
    `<path d="${chain(seams)}" fill="none" stroke="${a}" stroke-width=".9" stroke-dasharray="3 2.2" opacity=".6"/>`
  )
}

const hatching = ({ a, n, r, h: H }: DrawContext) => {
  // Copperplate tone, by line alone: one family of parallel lines where the noise is light, a
  // second across it where it is darker, a third on the diagonal in the deepest shade.
  const th = ((25 + r() * 40) * Math.PI) / 180
  const tone = (x: number, y: number) => Math.min(1, Math.max(0, (n(x / 250, y / 250, 4) - 0.25) / 0.5))
  const layer = (ang: number, thr: number) => {
    const ux = Math.cos(ang)
    const uy = Math.sin(ang)
    const vx = -uy
    const vy = ux
    // Only the offsets and lengths that reach the band.
    const oMax = (W * Math.abs(vx) + H * Math.abs(vy)) / 2 + 6
    const tMax = (W * Math.abs(ux) + H * Math.abs(uy)) / 2 + 6
    const runs: Pt[][] = []
    for (let o = -oMax; o <= oMax; o += 5) {
      let start: Pt | null = null
      for (let t = -tMax; t <= tMax; t += 4) {
        const x = W / 2 + vx * o + ux * t
        const y = H / 2 + vy * o + uy * t
        const on = x > -6 && x < W + 6 && y > -6 && y < H + 6 && tone(x, y) > thr
        if (on && !start) start = [x, y]
        if (!on && start) {
          runs.push([start, [x, y]])
          start = null
        }
      }
      if (start) runs.push([start, [start[0] + ux * 4, start[1] + uy * 4]])
    }
    return chain(runs)
  }
  return (
    `<path d="${layer(th, 0.18)}" stroke="${a}" stroke-width=".75" opacity=".45"/>` +
    `<path d="${layer(th + Math.PI / 2, 0.45)}" stroke="${a}" stroke-width=".75" opacity=".45"/>` +
    `<path d="${layer(th + Math.PI / 4, 0.7)}" stroke="${a}" stroke-width=".75" opacity=".5"/>`
  )
}

const folio = ({ a, r, h: H }: DrawContext) => {
  // Leaves fanned from a bolt below the band, as a swatch book or a hand of proofs is spread. Each
  // fan is turned a different way, and each leaf covers the one under it. A taller frame adds a
  // tier of fans for every 160 above the first, drawn top tier first so the lower ones cover it.
  let out = ''
  for (let tier = Math.ceil(H / FRAME_H) - 1; tier >= 0; tier--) {
    const fans = 5 + Math.floor(r() * 3)
    for (let f = 0; f < fans; f++) {
      const px = ((f + 0.15 + r() * 0.7) / fans) * W
      const py = H - tier * FRAME_H + 30 + r() * 70
      const lw = 70 + r() * 70
      const lh = 190 + r() * 90
      const leaves = 7 + Math.floor(r() * 8)
      const step = ((2.5 + r() * 4) * Math.PI) / 180
      const start = (r() - 0.5) * 1.1 - (leaves * step) / 2
      for (let i = 0; i < leaves; i++) {
        const t = start + i * step
        const c = (
          [
            [px, py],
            [px + lw, py],
            [px + lw, py - lh],
            [px, py - lh],
          ] as Pt[]
        ).map((p) => rot(p, px, py, t))
        out += `<path d="${poly(c, true)}" style="fill:${onPaper(a, 6 + ((i * 3 + f) % 4) * 4)}"/>`
      }
    }
  }
  return `<rect width="${W}" height="${H}" fill="${a}" opacity=".05"/><g stroke="${a}" stroke-width=".7" stroke-opacity=".4">${out}</g>`
}

const pastepaper = ({ a, r, n, ground, h: H }: DrawContext) => {
  // Bookbinder's paste paper: pigment in paste brushed over the sheet, then combed. Each sweep pushes
  // paste into a darker band and the comb's teeth scrape light lines through it. Most sweeps are
  // arcs turned about a pivot, written as SVG arcs; some are waves dragged across. Later sweeps cut
  // through earlier ones.
  let out = `<rect width="${W}" height="${H}" fill="${a}" opacity=".16"/>`
  const sweeps = perHeight(14 + Math.floor(r() * 9), H)
  for (let k = 0; k < sweeps; k++) {
    const teeth = 5 + Math.floor(r() * 8)
    const sp = 3.5 + r() * 2.5
    const sw = f1(1.2 + r() * 0.8)
    let band = ''
    let lines = ''
    if (r() < 0.7) {
      const cx = -40 + r() * (W + 80)
      const cy = -30 + r() * (H + 60)
      const r0 = 14 + Math.pow(n(cx / 300, cy / 300 + 2), 1.5) * 150
      const r1 = r0 + teeth * sp
      const t0 = r() * Math.PI * 2
      const dt = 0.9 + r() * 2.2
      const t1 = t0 + dt
      const big = dt > Math.PI ? 1 : 0
      const pt = (rad: number, t: number) => P([cx + rad * Math.cos(t), cy + rad * Math.sin(t)])
      band = `M${pt(r1, t0)}A${f1(r1)} ${f1(r1)} 0 ${big} 1 ${pt(r1, t1)}L${pt(r0, t1)}A${f1(r0)} ${f1(r0)} 0 ${big} 0 ${pt(r0, t0)}Z`
      for (let i = 0; i <= teeth; i++) {
        const rad = r0 + i * sp
        lines += `M${pt(rad, t0)}A${f1(rad)} ${f1(rad)} 0 ${big} 1 ${pt(rad, t1)}`
      }
    } else {
      const x0 = -20 + r() * W * 0.8
      const len = 260 + r() * 700
      const y0 = -10 + r() * (H - 20)
      const k1 = (Math.PI * 2) / (60 + r() * 110)
      const ph = r() * 6.28
      const amp = 6 + r() * 16
      const row = (off: number): Pt[] => {
        const pts: Pt[] = []
        for (let x = x0; x <= x0 + len; x += 12) pts.push([x, y0 + off + amp * Math.sin(k1 * x + ph)])
        return pts
      }
      band = poly([...row(0), ...row(teeth * sp).reverse()], true)
      lines = Array.from({ length: teeth + 1 }, (_, i) => poly(row(i * sp))).join('')
    }
    out += `<path d="${band}" fill="${a}" opacity=".14"/><path d="${lines}" fill="none" style="stroke:${ground}" stroke-width="${sw}" stroke-linecap="round" opacity=".95"/>`
  }
  return out
}

const cutouts = ({ a, r, n, h: H }: DrawContext) => {
  // Shapes cut from painted sheets with scissors and laid flat, after Matisse's late cut-outs:
  // lobed leaf forms with curved cuts, and straight-cut offcuts between them. Each is opaque and
  // covers what lies under it. The set's one organic form (0212).
  const smooth = (pts: Pt[]) => {
    // Closed Catmull–Rom through the points, as cubic Béziers.
    let d = 'M' + P(pts[0])
    for (let i = 0; i < pts.length; i++) {
      const p0 = pts[(i - 1 + pts.length) % pts.length]
      const p1 = pts[i]
      const p2 = pts[(i + 1) % pts.length]
      const p3 = pts[(i + 2) % pts.length]
      d += `C${P([p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6])} ${P([p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6])} ${P(p2)}`
    }
    return d + 'Z'
  }
  let out = ''
  const count = perHeight(24 + Math.floor(r() * 10), H)
  for (let k = 0; k < count; k++) {
    const cx = -30 + r() * (W + 60)
    const cy = -10 + r() * (H + 20)
    const R = 12 + Math.pow(n(cx / 260, cy / 260 + 5), 1.4) * 70
    const rotT = r() * Math.PI * 2
    const fill = onPaper(a, [12, 19, 27, 36][Math.floor(r() * 4)])
    if (r() < 0.7) {
      // Each lobe is two shoulders at the full radius and a notch cut in toward the centre, so the
      // lobes come out round, like leaves, not pointed.
      const lobes = 2 + Math.floor(r() * 4)
      const step = (Math.PI * 2) / lobes
      const pts: Pt[] = []
      for (let i = 0; i < lobes; i++) {
        const t = rotT + i * step
        const outer = R * (0.7 + r() * 0.45)
        const notch = R * (0.2 + r() * 0.3)
        const shoulders: [number, number][] = [
          [step * 0.2, outer],
          [step * 0.62, outer * (0.85 + r() * 0.2)],
          [step * 0.97, notch],
        ]
        for (const [dt, rad] of shoulders) pts.push([cx + rad * Math.cos(t + dt) * 1.2, cy + rad * Math.sin(t + dt) * 0.9])
      }
      out += `<path d="${smooth(pts)}" style="fill:${fill}"/>`
    } else {
      const m = 3 + Math.floor(r() * 2)
      const pts: Pt[] = []
      for (let i = 0; i < m; i++) {
        const t = rotT + (i / m) * Math.PI * 2 + (r() - 0.5) * 0.8
        pts.push([cx + R * 0.7 * Math.cos(t), cy + R * 0.7 * Math.sin(t)])
      }
      out += `<path d="${poly(pts, true)}" style="fill:${fill}"/>`
    }
  }
  return `<rect width="${W}" height="${H}" fill="${a}" opacity=".04"/>` + out
}

export const PUBLICATION_DRAW = { guilloche, truchet, penrose, halftone, voronoi, lsystem } as const
export const IDENTITY_DRAW = { swirl, contour, ridgelines, stipple, stone, packing } as const
export const PORTFOLIO_DRAW = { clippings, patchwork, hatching, folio, pastepaper, cutouts } as const

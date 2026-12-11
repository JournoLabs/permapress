import { useState, type CSSProperties, type FC, type ReactNode } from 'react'
import { TOKEN_HEX } from '@permapress/imprint'
import { buttonVariants } from '~/components/ui/button'

/** Timing and the custom properties the keyframes read, in Start.css. */
function at(delayMs: number, vars: Record<string, string | number> = {}): CSSProperties {
  const style: Record<string, string | number> = { animationDelay: `${delayMs}ms` }
  for (const [k, v] of Object.entries(vars)) style[`--${k}`] = v
  return style as CSSProperties
}

// SVG presentation attributes can't read the token variables.
const { ink: INK, field: FIELD, rule: RULE, paper: PAPER } = TOKEN_HEX

const Line: FC<{ x1: number; x2: number; y: number; ink?: boolean; w?: number; style?: CSSProperties; className?: string }> = ({
  x1,
  x2,
  y,
  ink,
  w = 4,
  style,
  className,
}) => (
  <line
    x1={x1}
    y1={y}
    x2={x2}
    y2={y}
    stroke={ink ? INK : FIELD}
    strokeWidth={w}
    strokeLinecap="round"
    className={className}
    style={style}
  />
)

/** 1. A draft types itself into the browser; a boundary closes round it; the network stays empty. */
const DeviceStage: FC = () => (
  <svg viewBox="0 0 480 190" role="img" aria-label="A draft being written inside a browser window. A boundary closes around the window, and the network outside it stays empty.">
    <rect x="40" y="28" width="220" height="132" rx="8" fill={PAPER} stroke={FIELD} />
    <line x1="40" y1="48" x2="260" y2="48" stroke={RULE} />
    {[54, 64, 74].map((cx) => (
      <circle key={cx} cx={cx} cy="38" r="3" fill={FIELD} />
    ))}
    <Line x1={62} x2={212} y={72} ink w={5} className="a-draw" style={at(150, { len: 150 })} />
    {[176, 164, 170, 96].map((w, i) => (
      <Line key={i} x1={62} x2={62 + w} y={94 + i * 16} className="a-draw" style={at(500 + i * 260, { len: w })} />
    ))}
    <rect
      x="30"
      y="18"
      width="240"
      height="152"
      rx="12"
      fill="none"
      stroke={INK}
      strokeWidth="1.5"
      className="a-draw"
      style={at(1750, { len: 760 })}
    />
    <text className="k a-fade" style={at(2350)} x="40" y="186">
      This browser
    </text>
    <g opacity=".55">
      {[
        [330, 46],
        [400, 46],
        [365, 104],
      ].map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="44" height="44" rx="11" fill="none" stroke={FIELD} strokeDasharray="4 4" />
      ))}
    </g>
    <text x="330" y="176">
      The network: nothing yet
    </text>
  </svg>
)

/** 2. Copied to three places on Arweave; a page goes live; the page comes down, the copies stay. */
const PermanentStage: FC = () => {
  const nodes = [
    [380, 14],
    [380, 64],
    [380, 114],
  ]
  return (
    <svg viewBox="0 0 480 190" role="img" aria-label="A draft is copied to three places on the network and a public page appears. Then the page fades out, labelled Unpublished, while the three copies remain.">
      <rect x="36" y="62" width="52" height="66" fill={PAPER} stroke={FIELD} />
      <Line x1={46} x2={78} y={78} ink />
      <Line x1={46} x2={78} y={92} w={3} />
      <Line x1={46} x2={72} y={102} w={3} />
      <text x="30" y="150">
        Your draft
      </text>
      {nodes.map(([x, y]) => (
        <rect key={y} x={x} y={y} width="56" height="40" rx="10" fill={PAPER} stroke={FIELD} />
      ))}
      {nodes.map(([x, y], i) => (
        <g key={`c${y}`} className="a-move" style={at(300 + i * 160, { dx: `${36 - x}px`, dy: `${66 - y}px` })}>
          <rect x={x + 18} y={y + 7} width="20" height="26" fill={PAPER} stroke={INK} />
          <line x1={x + 22} y1={y + 14} x2={x + 34} y2={y + 14} stroke={INK} strokeWidth="2" />
        </g>
      ))}
      <text className="k a-fade" style={at(1300)} x="380" y="176">
        Arweave
      </text>
      <g transform="translate(-24 0)">
        <g className="a-fade" style={at(1700)}>
          <g className="a-dim" style={at(3300)}>
            <rect x="160" y="44" width="150" height="102" rx="8" fill={PAPER} stroke={INK} />
            <line x1="160" y1="62" x2="310" y2="62" stroke={RULE} />
            <text className="mono" x="170" y="57" style={{ fontSize: 9 }}>
              permapress.xyz/posts/…
            </text>
            <Line x1={174} x2={276} y={82} ink w={6} />
            <Line x1={174} x2={294} y={102} />
            <Line x1={174} x2={290} y={116} />
            <Line x1={174} x2={240} y={130} />
          </g>
        </g>
        <g className="a-fade" style={at(1700)}>
          <text className="k a-out" style={at(3300)} x="160" y="168">
            Your page is live
          </text>
        </g>
        <text className="k a-fade" style={at(3500)} x="160" y="168">
          Unpublished: the page comes down
        </text>
        <text className="a-fade" style={at(3900)} x="160" y="184">
          The copies stay on Arweave
        </text>
      </g>
    </svg>
  )
}

/** 3. A signature, then the page's fingerprint against its record's. No seal: nothing here has a record. */
const SignedStage: FC = () => (
  <svg viewBox="0 0 480 190" role="img" aria-label="A signature is drawn under a page. Then the page’s fingerprint and the record’s fingerprint appear side by side, and they match.">
    <rect x="40" y="20" width="150" height="150" fill={PAPER} stroke={FIELD} />
    <Line x1={58} x2={160} y={44} ink w={6} />
    {[172, 168, 170, 120].map((x2, i) => (
      <Line key={i} x1={58} x2={x2} y={62 + i * 14} />
    ))}
    <line x1="58" y1="146" x2="172" y2="146" stroke={RULE} />
    <path
      d="M60 136 C 68 118, 76 118, 78 132 S 90 146, 96 126 S 108 118, 112 134 S 126 140, 132 128 L 150 130"
      fill="none"
      stroke={INK}
      strokeWidth="1.8"
      strokeLinecap="round"
      className="a-draw"
      style={at(300, { len: 190 })}
    />
    <text className="mono a-fade" style={at(1000)} x="58" y="160">
      0x7a3…e91c · 13 Oct
    </text>
    <text className="a-fade" style={at(1500)} x="230" y="46">
      This page
    </text>
    <text className="mono a-fade" style={{ ...at(1500), fill: INK, fontSize: 13 }} x="230" y="66">
      3f9a 2c11 b4e0 77d2
    </text>
    <text className="a-fade" style={at(2000)} x="230" y="134">
      Its record
    </text>
    <text className="mono a-fade" style={{ ...at(2000), fill: INK, fontSize: 13 }} x="230" y="154">
      3f9a 2c11 b4e0 77d2
    </text>
    <line x1="224" y1="78" x2="224" y2="142" stroke={INK} strokeWidth="1.5" className="a-draw" style={at(2600, { len: 64 })} />
    <text className="k a-fade" style={at(2900)} x="232" y="104">
      Same
    </text>
  </svg>
)

type Card = { title: string; body: ReactNode; Stage: FC }

const CARDS: Card[] = [
  {
    title: 'Drafts stay on this device until you publish.',
    body: 'Nothing you write or bring in leaves this browser before you press Publish. You can work on a draft for as long as you like.',
    Stage: DeviceStage,
  },
  {
    title: 'Publishing makes that version permanent.',
    body: 'It’s copied to Arweave, a network that keeps files for good, and your page goes live. Unpublish can take the page down later; the words stay on the network.',
    Stage: PermanentStage,
  },
  {
    title: 'It’s signed, so anyone can check it.',
    body: 'Each version is signed under your account and recorded. Anyone can compare a page with its record, without trusting us or you. Each publish costs a few cents, shown beside the button before you press it.',
    Stage: SignedStage,
  },
]

type Props = {
  /** Last card's Continue, or Skip. */
  onDone: () => void
}

/**
 * How publishing works here, one idea at a time (0193). The author paces it: Next, Back, Skip on
 * every card. Each stage animates once when it mounts; Replay remounts it.
 */
const HowCards: FC<Props> = ({ onDone }) => {
  const [index, setIndex] = useState(0)
  const [replay, setReplay] = useState(0)
  const card = CARDS[index]
  const last = index === CARDS.length - 1

  return (
    <div
      key={index}
      className="how-card mt-3 border border-rule"
      role="group"
      aria-roledescription="card"
      aria-label={`${index + 1} of ${CARDS.length}`}
    >
      <div className="how-stage relative border-b border-rule bg-wash">
        <div key={replay} className="[&_svg]:block [&_svg]:h-auto [&_svg]:max-h-[220px] [&_svg]:w-full">
          <card.Stage />
        </div>
        <button
          type="button"
          onClick={() => setReplay((r) => r + 1)}
          className="absolute right-2.5 top-2 cursor-pointer px-1 py-1 text-[12px] font-semibold text-ink-3 hover:text-ink hover:underline hover:underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          Replay
        </button>
      </div>
      <div className="px-[18px] pt-4">
        <p className="m-0 text-[12.5px] text-ink-3" aria-live="polite">
          {index + 1} of {CARDS.length}
        </p>
        <h3 className="mb-1.5 mt-1 text-[17px] font-bold tracking-tight text-ink">{card.title}</h3>
        <p className="m-0 min-h-[44px] max-w-[56ch] text-[14px] leading-[1.55] text-ink-2">{card.body}</p>
      </div>
      <div className="flex items-center gap-3.5 px-[18px] pb-4 pt-3">
        {index > 0 ? (
          <button
            type="button"
            onClick={() => setIndex((i) => i - 1)}
            className="cursor-pointer px-0.5 py-1 text-[13px] font-semibold text-ink-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            Back
          </button>
        ) : null}
        <span className="flex-1" />
        <button
          type="button"
          onClick={onDone}
          className="cursor-pointer text-[13px] font-semibold text-ink-2 underline decoration-line underline-offset-[3px] hover:text-ink hover:decoration-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          Skip
        </button>
        <button
          type="button"
          onClick={() => (last ? onDone() : setIndex((i) => i + 1))}
          className={buttonVariants({ size: 'verb' })}
        >
          {last ? 'Continue' : 'Next'}
        </button>
      </div>
    </div>
  )
}

export default HowCards

# 0169 — A Seed component that ships `--seed-*` tokens is painted by mapping them. Files is the first

- **Status** — Accepted; **interim clauses (the `:has()` red fill, toast imitation, host patches for package defects, *still wrong until the package changes*) superseded by [0170](./0170-files-removes-from-this-device.md)**
- **Date** — 2026-10-06
- **Argued in** — no study — decided in review (the `@seedprotocol/react` OPFSFilesManager redesign)
- **Supersedes** — —
- **Extends** — [0109](./0109-feed-map-is-a-paper-tool.md) (the host paints Seed's machines),
  [0033](./0033-deletion-vocabulary.md), [0032](./0032-danger-b3261e.md),
  [0159](./0159-a-toast-reports-what-you-just-did.md)

## Context

`@seedprotocol/react` rebuilt `OPFSFilesManager`, the machine behind `/files`. It used to be
Tailwind classes the package never shipped, so it rendered with whatever classes Permapress
happened to generate. It now styles itself (seed-protocol-sdk ADR 0002): every colour, radius and
shadow is a `--seed-*` custom property on `.seed-fm`; the stylesheet is injected inside
`@layer seed-opfs-files-manager`, so any unlayered host rule wins; class names are a stable public
hook; `theme` takes `'none'` to skip the paint.

That is the CSS-variable hook 0109 called welcome. FieldMapper didn’t have one, so the feed map
took `theme="none"` and repaints the whole machine in 580 lines of `feedMap.css`.

The package’s own paint is a second design language on an Imprint page:

| Package default | Rule it breaks |
| --- | --- |
| `--seed-kind-text` `#3F6F9A` is hue 208° | Principle 09: 190–225 is the seal’s |
| Image 164°, JSON 34°, database 256° sit on `--pub-1`, `--pub-4`, `--pub-3` | 58: type is a word, not a hue; accents name titles (0088) |
| A green `--seed-accent` for focus, selection, checkboxes and the primary button | 08, [0100](./0100-focus-is-ink-not-seal.md): focus is ink |
| `--seed-warn` amber on the `db/seed.db` warning | 12: no warning yellow |
| A tinted, rounded box; folders as a grid of equal cards | 05, 47: structure is radius zero; no chooser cards |
| A dark selection bar | 0109: a dark island is not a tool treatment |
| Its own toasts, bottom-left, with a check or an alert icon | 0159 |
| A selected thumbnail shrinks to 94%; loading tiles shimmer | 77: nothing scales or flashes |
| Delete is always a solid red fill | 10: red means no copy exists anywhere else |

## Decision

**When a Seed component exposes `--seed-*` tokens, the host maps them to Imprint and overrides only
what a token can’t say. It keeps the package’s stylesheet and structure. `theme="none"` is for a
component with no token contract.**

- One host sheet per component, scoped to the component’s root class plus a host class
  (`.seed-fm.imprint-files`), imported by the page that mounts it. Unlayered, so it beats the
  package’s layer without `!important`. Paint never goes through `classNames` — a Tailwind class
  there loses to the package layer.
- `theme="light"`: Imprint ships light ([0078](./0078-imprint-ships-light.md)).

**The token map**

| `--seed-*` | Imprint |
| --- | --- |
| `bg` | `transparent` — the page is the ground |
| `surface` · `sunken` · `hover` | `--paper` · `--wash` · `--wash` |
| `fg` · `fg-muted` · `fg-faint` | `--ink` · `--ink-2` · `--ink-3` |
| `border` · `border-strong` | `--rule` · `--field` |
| `accent` · `accent-fg` · `accent-soft` | `--ink` · `--paper` · `--press-soft` |
| `danger` · `danger-soft` | `--danger` · `--danger-soft` |
| `warn` · `warn-soft` | `--danger` · `--danger-soft` — the one default warning is a consequence note (0032) |
| `kind-*` (all six) | `--ink-3` |
| `shadow` | `0 8px 24px rgb(15 20 25 / .06)`, the floating layer (0159) |
| `radius-sm` · `radius-md` · `radius-lg` | `0` · `0` · `16px` |

The accent maps to ink, so focus, the selection line and checkboxes follow 0100 in one line. Selected
rows take `--press-soft`, as 0109 set for the mapper. Files has no page verb, so it carries no
`--press` fill.

**What a token can’t say, for Files**

- The head sits on `PageHeader`’s measure: no inset of its own, a 15px bold title, `headingLevel={1}`.
- Buttons are pills on a `--line` hairline. Search and sort are fields: a hairline on `--field`,
  2px `--ink` on focus (0099).
- Section labels are a 13px bold label with a rule through it (principle 07). The toolbar loses
  its own rule.
- Folders are hairline rows. Names are 15px (0091); meta is 12.5px `--ink-3`.
- Storage is words: *398 KB used by this site · 10 GB available*, then each kind’s size. The
  coloured bar and swatches are hidden.
- Type is a mono word in `--ink-3`. No swatch, no tinted chip.
- The selection bar is paper on the floating layer. The details panel takes `.record-panel`’s sheet:
  28rem, a `--rule` edge, no shadow. Thumbnails do not scale; skeletons hold still on `--wash`.
- The confirm’s fill is **ink**. It is **red only when the dialog states a consequence**, that is
  when it carries the package’s warning, which by default flags `db/seed.db`: local drafts that
  exist nowhere else. Destructive verbs stay `--danger` text.
- Until the package can hand its toasts to the app’s toaster, they are drawn as the app’s: bottom
  centre of the content column, paper, `--rule`, 13.5px, no icon.

## Alternatives

- **`theme="none"` and repaint everything, as the feed map does.** Refused for a component with a
  token contract. It throws away the package’s layout, container queries and states, then
  re-derives them by hand, and every package release becomes a diff to chase.
- **Fork the package or vendor the component.** Refused in 0109 for FieldMapper; the reason holds.
- **Pass Tailwind classes through `classNames`.** They lose to the package’s layer for the same
  property (seed ADR 0002), and they would put Imprint paint in TSX instead of one sheet.
- **Ask the SDK to ship Imprint values.** Refused, as in
  "Connect button styling stays in PermaPress": the SDK gets generic hooks,
  never PermaPress tokens.
- **Keep the meter, recoloured in ink tints.** Six greys say nothing six words don’t. A count earns
  its place only if it changes what you’d do (principle 14); the sizes do, the bar adds nothing.

## Consequences

- `packages/app/src/pages/filesManager.css` paints `/files`. `FilesPage` passes `theme="light"`,
  `headingLevel={1}`, `className="imprint-files"` and
  `classNames={{ dialog: 'imprint-files-dialog' }}`.
- The sheet also covers two package defects found while doing this, until they are fixed upstream:
  `.seed-fm button { color: inherit }` outranks the package’s own variant colours (a primary
  button’s label came out ink on ink), and Tailwind’s preflight zeroes the `margin: auto` that
  centres a modal `<dialog>`. Both are in "Asks for `@seedprotocol/react` (OPFSFilesManager / `/files`)".
- **Still wrong until the package changes** (asks in `seed-react-asks.md`):
  - The verb is *Delete*. 0033 wants *Remove from this device* for a file whose bytes are on
    Arweave, and the package can’t know which files those are. It needs a host hook for the label
    and tone.
  - The package hosts its own toaster. A failure toast times out instead of waiting for Dismiss,
    and a second toaster can stack against the app’s. It needs a host callback.
- FieldMapper stays on `theme="none"` and `feedMap.css` until it moves to `--seed-*` (seed ADR 0005).
  When it does, it follows this record.
- The colour clauses here bind any future Seed component: kinds are words, the accent is ink,
  nothing enters the seal or press bands.

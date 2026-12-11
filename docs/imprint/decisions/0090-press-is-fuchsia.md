# 0090 — `--press` is fuchsia; pubs and avatars walk around it

- **Status** — Accepted
- **Date** — 2026-09-05
- **Argued in** — no study — decided in review (`--press` candidates; [0088](./0088-authoring-app-is-a-tool.md) left the hex open)
- **Supersedes** — the “hex is a follow-up audit” clause of [0088](./0088-authoring-app-is-a-tool.md); `--pub-5: #7A2E8F` (study 05 Plum)
- **Extends** — [0011](./0011-reserve-hue-band.md) (a second reserved band; the seal band stands)

## Context

[0088](./0088-authoring-app-is-a-tool.md) allowed one product hue in the authoring app and refused to
invent the hex in that record. The audit order it implied — pick `--press` so it misses the existing
`--pub-*` colours — treated a supporting palette as senior to the brand.

The colour the product already was, before Imprint retired it, is Tailwind fuchsia-600. Hue 293.
`--pub-5` Plum `#7A2E8F` is hue 287. Six degrees. A title mark and a Publish pill in the same row
would be the same colour, which is the failure [0011](./0011-reserve-hue-band.md) exists to prevent
for the seal.

`--press` is the most important colour in the tool. The six publication accents identify titles.
They recede.

## Decision

```
--press:      #C026D3   /* 4.71:1 white on fill; hue 293 */
--press-2:    #A21CAF   /* hover; 6.32:1 */
--press-soft: #F9E9FB   /* selected / wash; ink on it is 15.93:1 */
```

**Hues 275–310 belong to `--press` and nothing else may enter the band.** Same width as the seal
band. Same enforcement: the publication palette skips it; generated avatar hues wrap around it
rather than clamping to its edges.

```
--pub-5: #3F5414   /* Moss; hue 80; 8.44:1 white on fill */
```

The sixth slot stays. The token name stays. Only the paint changes. Moss sits in the open sector
between `--pub-4` ochre (33°) and `--pub-1` (159°), outside both reserved bands.

`--press` is the verb in the authoring app and, once used, on marketing. It is not a page flood, not
a link colour, not a breadcrumb, not the seal, not a publication mark.

## Alternatives

- **Pick a `--press` that misses Plum (magenta, oxide, olive).** Rejected: that is the brand
  yielding to a supporting token.
- **Leave Plum and be careful in the UI.** Rejected: at 15px two purples in one row are one colour.
- **Deepen fuchsia to `--press-2` as the fill**, for a more comfortable contrast ratio. Deferred.
  `#C026D3` is the colour that was already the product. 4.71:1 meets AA. Hover may use the deeper
  sibling.
- **Delete the sixth chromatic** and let graphite cover the slot. Rejected: six is the ceiling
  ([open question #11](../open-questions.md)), not an invitation to shrink the set.
- **Slide Plum toward indigo or rose.** Rejected: those seats are taken (`--pub-3` 249°, `--pub-2` 339°).

## Consequences

- Principle 09 becomes reserved bands, plural. [0011](./0011-reserve-hue-band.md) is not rewritten.
- Open question 10b closes.
- `skipSealHue` becomes a skip of both bands. App and host helpers stay in lockstep.
- Every title that already hashed to index 5 recolours from Plum to Moss. Legal under
  [0087](./0087-accent-derived-from-seed-uid.md) (accents are not a sealed hex). Visible. Say so
  if anyone asks why a mark changed.
- Studies and HTML prototypes that still show `#7A2E8F` are stale, the way study 01's seal tag is
  stale. Do not rewrite them.
- Implementation follows the tokens. `--primary` in the authoring app maps to `--press`. Quiet
  actions and the button `link` variant stay ink ([0025](./README.md) still forbids fuchsia
  breadcrumbs and fuchsia-as-link).

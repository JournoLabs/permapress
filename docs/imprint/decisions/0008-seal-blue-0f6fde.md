# 0008 — Seal blue is `#0F6FDE`

- **Status** — Accepted
- **Argued in** — study 03 §05, amended in study 04
- **Supersedes** — [0007](./0007-seal-blue-1d9bf0.md)

## Context

`#1D9BF0` measured 3.2:1 on paper and collided with both the publication palette and the generated
avatar hues. See [0007](./0007-seal-blue-1d9bf0.md).

## Decision

```
--seal:      #0F6FDE   /* 4.83:1 on paper */
--seal-soft: #E9F1FD
```

The seal is the only blue in the system. Nothing else may be blue — not links, not primary buttons,
not selection, not draft state, and not links in running prose. The focus ring is the single permitted
exception, because it means the same thing in a different tense.

`--seal` on `--seal-soft` measures **4.25:1**, which is below the floor for a label. This is why the
`Sealed` tag sets its text in `--ink` rather than `--seal` — see [0018](./README.md).

## Alternatives

Staying with `#1D9BF0` and lightening the surround was considered and rejected: it fixes legibility
without fixing the collision, and the collision was the real bug.

## Consequences

- Every occurrence of `#1D9BF0` in the app and in the prototypes is wrong.
- `--seal` is now darker than the value most people picture when they hear "verification blue".
  Expect it to be questioned; the answer is 4.83:1 versus 3.2:1 at 15px.
- Pairs with [0011](./0011-reserve-hue-band.md), which is what actually prevents the collision
  recurring. This record alone would not.

# 0049 — Render on demand, revalidate by pulling EAS, cache in two layers

- **Status** — Accepted; the *render* key row is **superseded by [0136](./0136-render-key-includes-the-publication.md)**; the probe's head-uid comparison is **superseded by [0211](./0211-a-pin-is-a-version-and-a-time.md)** (it compares the newest attestation time too)
- **Argued in** — study 10 §11
- **Supersedes** — [0048](./0048-prerender-and-push.md)

## Context

Public pages are an opinionated view of three things PermaPress does not own: an HTML blob on Arweave,
its images, and an attestation on Ethereum. The server is a renderer and a cache in front of those and
nothing more. The first attempt at a delivery model treated the pages as static and pushed
invalidations at them; see [0048](./0048-prerender-and-push.md) for why that fails.

## Decision

**The server renders a post on first request and then serves it like a static file. Every request may
trigger an asynchronous check for a newer version; when one is found the page is re-rendered and the
cache updated.** Stale-while-revalidate, per RFC 5861.

Four cache layers, split so that the expensive artifact is keyed by what produced it rather than by
the URL that asked for it:

| layer | key | lifetime |
| --- | --- | --- |
| the pointer | `{publication}/{post}` | seconds — the only thing ever revalidated |
| the render | `hash(theme version + attestation uid)` | immutable, `max-age=31536000` |
| the bytes | arweave tx id | immutable — never re-fetch, never re-probe |
| the negative | `{publication}/{post}` → 404 | minutes |

The probe is **one EAS query**, returning the head version's uid and a revocation flag. Four rules
keep it cheap: probe EAS only (Arweave is append-only, so nothing there can change under you); compare
before rebuilding (if the head uid matches the render key, stop — no gateway fetch, no sanitise, no
re-render); one probe per window rather than per request; and single-flight locking so concurrent
misses collapse into one probe.

## Alternatives

- **Prerender everything.** [0048](./0048-prerender-and-push.md). No authoritative list to enumerate.
- **Push-only invalidation.** Kept as a latency optimisation via the ISR bypass token, but it cannot
  be what correctness rests on. *Push is an optimisation; pull is the guarantee.*
- **Probe Arweave too.** Pointless. Content addressing means a transaction already read can never
  differ.
- **Server islands for the session-aware control.** Rejected: an island renders on the server and the
  server cannot see a wallet. PermaPress has no server session — identity is a connected wallet held
  in local storage by thirdweb. It is a client island.

## Consequences

- **The theme version must be in the render key.** Without it a CSS deploy leaves every page stale
  while no content has changed, and the only remedy is a global purge. With it, a theme deploy rolls
  the cache by itself.
- **Version permalinks become free** at `/{publication}/{post}/v/{uid}`, because a pinned uid is
  already the key. See [0051](./README.md).
- **Revocation detection falls out for free** — the query that finds a new version finds a withdrawal.
  What the page should then *show* is still open; see [`open-questions.md`](../open-questions.md).
- **The negative cache is not optional.** Without it, making the renderer expensive costs an attacker
  a `for` loop over invented slugs.
- **This needs a read path that does not exist.** The head version's uid and revocation flag are not
  available from RSS today. See [`schema-gaps.md`](../schema-gaps.md) — this is the blocker the whole
  architecture rests on.
- Media bytes get copied into our own store on first render rather than optimised off a gateway; see
  [0052](./README.md).

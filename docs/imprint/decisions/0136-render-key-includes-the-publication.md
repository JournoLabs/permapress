# 0136 — The render key includes the publication version that supplies the masthead

- **Status** — Accepted; the render-key formula is **superseded by [0156](./0156-cache-keys-name-the-chain.md)** (chain id joins every key; the masthead reasoning stands); the *masthead version* and *post version uid* components are **superseded by [0211](./0211-a-pin-is-a-version-and-a-time.md)** (each is a version and a time)
- **Date** — 2026-09-30
- **Argued in** — no study — decided in review
- **Supersedes** — the *render* row of [0049](./0049-pull-revalidation.md)’s cache table; the
  render-key clause of [0082](./0082-public-reads-via-query.md)’s cache table; the
  `hash(theme + versionUid)` clause of principle 52

## Context

0049 keys the rendered post by `hash(theme version + attestation uid)` and caches it as immutable
for a year. That had two inputs because only two things could change the bytes of a post page: the
post’s version, and the typesetting.

*Theme version* is the version of the deployed Imprint typesetting build: CSS, templates and the
compositor ([0046](./0046-typesetting-not-in-the-record.md)). It is not a per-publication premium
theme; [0057](./0057-premium-restyles-this-page.md) forbids premium from restyling the post page,
so every post is typeset by the same build. It is in the key because the render is immutable:
without it, a typesetting deploy never reaches a cached page short of a global purge (0049,
*Consequences*).

The post page also prints its title’s masthead, the mark and name
([0095](./0095-public-masthead.md)). That was a hidden third input. Under
[0135](./0135-a-post-may-be-in-many-titles.md) it can no longer stay hidden:

- **Two titles, one version.** The Ledger and Salt Line include the same version. Both use the
  Imprint build, so both produce the same key, and whichever rendered first serves its masthead for
  the other.
- **A title edits its head.** The Ledger changes its name or mark and publishes. The post’s version
  and the theme are unchanged, so the key is unchanged, and the immutable render keeps the old
  masthead for a year.

## Decision

**The render key is every input that decides the bytes:
`hash(theme version + masthead version + post version uid)`.**

- **theme version**: the Imprint typesetting build, as 0049.
- **masthead version**: the attested version uid of the publication in the path, the one that
  supplies the mark and name. For a post rendered at its `/posts/…` home, the literal `host`.
- **post version uid**: the version the path shows. Under a title, the version that title pins
  ([0134](./0134-inclusion-pins-a-version.md)). At `/posts/…`, the head.

| layer | key | lifetime |
| --- | --- | --- |
| the pointer | `{publication}/{post}` → (masthead version, post version) | seconds — the only thing ever revalidated |
| the render | `hash(theme version + masthead version \| host + post version uid)` | immutable |
| the bytes | arweave tx id | immutable |
| the negative | `{publication}/{post}` → 404 | minutes |

The key stays content-addressed: every component is immutable, and the pointer is still the only
thing revalidated. The probe is still EAS only. It now returns the publication’s head version and the
path title’s Inclusion alongside the post’s.

Anything that changes without a new version of the post or the title (the Inclusion list in the
record panel, [0135](./0135-a-post-may-be-in-many-titles.md)) is composed in at the pointer layer, the
way the publication page composes its archive ([0054](./0054-publication-page-is-a-live-index.md)).
It is never part of the immutable render.

## Alternatives

- **Keep `hash(theme + version)`.** Rejected: both failures above.
- **Key by publication seed uid.** Rejected: a title that renames itself keeps serving the old
  masthead from an immutable entry.
- **Key by a hash of only the masthead fields (name, mark).** Considered: fewer re-renders when a title
  publishes an edit that the post page doesn’t show, such as staff or description. Rejected for now:
  it moves the choice of what the masthead reads from the compositor into the cache. Keying on the
  version is simpler to reason about. Revisit only if title edits turn out to cause real render load.
- **Make the masthead a client island.** Rejected: the masthead is not session-aware, and principle 28
  reserves the one island for what is.

## Consequences

- Any Publish of a title (a staff change under [0133](./0133-staff-is-asked.md), a new description)
  rolls the render key for every post page under that title. Re-renders happen lazily, on the next
  request per page.
- Render entries multiply by the number of titles a version is in. That’s expected, and bounded.
- Principle 52 and AGENTS.md state the new key.

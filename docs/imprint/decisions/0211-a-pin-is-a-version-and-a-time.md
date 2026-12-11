# 0211 — A pin is a version and a time

- **Status** — Accepted; the *version permalinks* consequence **superseded by
  [0253](./0253-a-history-row-is-a-publish.md)**; the pin time for an Inclusion **superseded by [0302](./0302-inclusion-and-staff-are-attestation-pairs.md)** (the
  newest owner half’s `timeCreated`)
- **Date** — 2026-10-17
- **Argued in** — no study — decided in review of the Seed SDK's answer to
  "Change request: read one version of a seed, and many seeds at once, through `@seedprotocol/query`" (SDK ADR 0011)
- **Supersedes** — the *post version* and *masthead version* components of the render key in
  [0136](./0136-render-key-includes-the-publication.md) and
  [0156](./0156-cache-keys-name-the-chain.md); the head-uid comparison in
  [0049](./0049-pull-revalidation.md)'s probe; the first sentence of principle 26
- **Extends** — [0134](./0134-inclusion-pins-a-version.md), [0205](./0205-portfolio-models.md)

## Context

A version uid does not name fixed text. The SDK publishes in two modes: `new_version` attests a new
Version with every property, and `patch` attests the changed properties onto the seed's current
Version, under the same uid. `patch` is the default, and it is the authoring app's **Publish
updates** (`PostEditFormButtons.tsx`). Query assembles the newest attestation of each property on a
version, so a version uid read later shows every patch made to it while it was the head.

Four places assumed otherwise:

- **Portfolio cards** (0205) print a pinned post's title and summary. The site read the head, or the
  pinned version's changelog `after`; both include patches made after the pin. Check 9 in
  "Spec: Portfolio — sections, clips and saved copies" expected this to fail on a patch.
- **The authoring app** read a pinned version's words as the newest attested row on that version,
  with the same result.
- **Inclusions** (0134) promise the title shows the text its owner read. A patch after the Accept
  changes that text under the same uid.
- **The render key** (0049, 0136, 0156) caches HTML as immutable under the post version uid and the
  masthead version uid, and 0049's probe stops when the head uid matches. A patch changes neither
  uid, so the cached page would never be rebuilt, and the probe would not see why.

`@seedprotocol/query`'s next release reads a seed as of a time: `getSeed(uid, { versionUid, asOf })`
and `getSeeds(uids, { pins })` leave out attestations created after `asOf` (unix seconds).

## Decision

**A pin names a version uid and a time. Anything that reads or caches a version names both.**

- **The pin time** is when the pinning record was attested. For a clip, the clip's `timeCreated`:
  `postVersion` is set only when the clip is created. For an Inclusion, the Inclusion's
  `timeCreated`: *Accept this version* attests a new Inclusion, so the seed's own time is the pin.
- **Pinned reads** pass `asOf` with the version uid, including when the pinned version is the head.
- **The authoring app** reads a published clip's pinned version as of the clip's attestation time,
  which is what the site prints. An unpublished clip reads the version as it stands, which is what
  the site will print once Publish attests the clip.
- **The render key** is
  `hash(chain id + theme version + masthead version@time | host + post version@time)`, where
  *version@time* is a version uid and a unix time. Under a title, the post's time is the
  Inclusion's pin time. At `/posts/…`, and for the masthead, it is the time of the newest attestation
  on that head version.
- **The probe** returns, with the head version's uid, the time of the newest attestation on it, and
  rebuilds when either differs from the render key. It still reads EAS only. Whether that fits 0049's
  one request is for the KV build to show.

## Alternatives

- **The version uid alone.** Rejected: every case in *Context* shows patched text, and an immutable
  render would serve it stale with nothing to roll its key.
- **Make every Publish a `new_version`.** Rejected: it changes publishing and every existing seed's
  history, and it is the SDK's choice. SDK ADR 0011 rejected it on the same grounds.
- **Key the render by query's content ETag.** Considered: the ETag changes with any edit. Rejected
  for now because the Seed JSON must be assembled before the key is known, so the probe would stop
  being a comparison of uids and times.
- **Store the pin time on the clip as a property.** Rejected for now: a schema change, and equal to
  the clip's `timeCreated` while pins are set only at create. Revisit if a clip can be re-pinned.

## Consequences

- The portfolio page needs `asOf`, which ships in the next `@seedprotocol/query` release. Until then
  a card shows patches made after its pin. The authoring app reads as of the pin now.
- A patch to the post between adding it to a portfolio and publishing the portfolio is part of the
  pin, because the clip's attestation is the pin time. The owner is the post's author, so it is the
  author's own text.
- If a clip can ever be re-pinned by a patch, its `timeCreated` stops being the pin time. Query's
  records don't carry each property's attestation time; the changelog does, at `granularity:
  'property'`.
- A property attestation revoked after the pin drops out of an `asOf` read (SDK ADR 0011), and the
  render key does not see the revocation.
- 0049's version permalinks (`/v/{uid}`) name a uid without a time, so they show the version as it
  stands.
- No cache needs migrating: the 0049 KV stack isn't built, and Phase 1 serves short CDN lifetimes
  (`apps/site/src/lib/cacheHeaders.ts`).
- Principles 26 and 52 and AGENTS.md state the new key.

# 0156 — Every public cache key names the chain

- **Status** — Accepted; the *masthead version* and *post version* components are **superseded by [0211](./0211-a-pin-is-a-version-and-a-time.md)** (each is a version and a time)
- **Date** — 2026-10-02
- **Argued in** — no study — decided in review ("Design: Permapress without a fixed chain")
- **Supersedes** — the render-key formula of
  [0136](./0136-render-key-includes-the-publication.md) and of principle 52

## Context

0136 keys the render by `hash(theme version + masthead version + post version uid)`. Every input is
content-addressed, so the key was safe as long as there was one chain.

There isn’t, now. A host reads the chain from its profile, and a local fork of OP Sepolia is the
first other chain we’ll run. A fork shares every attestation made before the fork block with the
chain it forked: **the same seed uids and the same version uids**, because an EAS uid is a hash of
the attestation’s fields and the chain id isn’t one of them. After the fork, each chain gets its own
new versions.

So a cache shared across chains, or a host whose chain changes, can:

- resolve a slug-trunc pointer to a head that exists only on the other chain;
- serve a 404 cached on one chain for a post that exists on the other.

The render layer alone would survive: identical version uids name identical attestations, so the
bytes match. It takes the chain id anyway, so the rule has no exceptions to remember.

## Decision

**Chain id is the first component of every public cache key.**

| layer | key | lifetime |
| --- | --- | --- |
| the pointer | `{chain id}/{publication}/{post}` → (masthead version, post version) | seconds — the only thing ever revalidated |
| the render | `hash(chain id + theme version + masthead version \| host + post version uid)` | immutable |
| the bytes | arweave tx id | immutable |
| the negative | `{chain id}/{publication}/{post}` → 404 | minutes |

The Seed JSON cache in `@seedprotocol/query` (0082) is keyed by chain id as well; that’s Seed’s to
provide and ours to pass. The Arweave layer is unchanged: a transaction id is the same bytes on any
chain.

A host still serves exactly one chain. Routes don’t carry it.

**Phase 1** (`apps/site/src/lib/cacheHeaders.ts`: CDN `Cache-Control` by URL, no KV) already meets
this: the chain is build-time env, and a deploy replaces the CDN cache. The rule binds the 0049 KV
stack when it’s built.

## Alternatives

- **Rely on one chain per host and leave keys alone.** Rejected: true until the first config change
  on a host, or the first shared KV namespace between a fork environment and staging. Then the
  failures above are silent.
- **Put the chain in the route (`/{chain}/{pub}/{post}`).** Rejected: readers don’t choose a chain,
  and URLs would change for every existing page.
- **Key by the profile’s RPC or EAS endpoint.** Rejected: those change for operational reasons
  (a new RPC provider) without the records changing. Chain id changes exactly when the records can.

## Consequences

- Principle 52 and AGENTS.md state the new key.
- A fork must run with its own chain id. One that keeps 11155420 can’t be told apart from OP Sepolia
  by any key, and its signatures replay there too; `chain-agnostic.md` already requires a distinct id.
- Render entries don’t multiply in practice: one host, one chain.

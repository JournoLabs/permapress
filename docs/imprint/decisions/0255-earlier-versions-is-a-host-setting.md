# 0255 — Showing earlier versions is a host setting, and a hidden history still says the post changed

- **Status** — **Superseded by [0258](./0258-earlier-versions-is-an-attested-property.md)**, which
  keeps the *Changed n times* line and attests the setting
- **Date** — 2026-10-30
- **Argued in** — no study — raised with `prototype/record-panel-study`
- **Supersedes** — —
- **Extends** — [0085](./0085-publish-unpublish.md), [0253](./0253-a-history-row-is-a-publish.md)

## Context

An author may have reason not to keep old text one click from the current page: a correction of
something harmful, say. 0045 calls the version list the most valuable part of the record, because
an edit here can't be silent. Hiding must not make it silent. The attestations and Arweave files
are public, and this host can't remove them.

## Decision

**Earlier versions is a setting on this host. It controls what the host links to and serves, not
what exists.**

- **Where:** a row in post Details, *Earlier versions*: *Use the publication's setting*, *Show on
  the public page*, *Hide from the public page*. A publication setting gives the default, so a
  mapped feed needs no per-post choice. The product default is shown.
- **It takes effect at once,** with a toast and Undo (principle 20). It is not a Publish.
- **Hidden means** no Publish rows before the current one, no *What changed*, and `/v/` pages 404 on
  this host.
- **Hidden keeps:** the Seed, the current Publish's proofs, Inclusions, and one line: *Changed {n}
  times since {date}. Those versions are not shown on this site. Their attestations stay public.*
- **The hint in Details** states the limit in the same words. The product never says old text was
  removed (0085).
- **Storage:** off-chain, on `permapress-api`, because this is one host's display choice, as
  Unpublish's effect on the page is. If the setting can't be read, the page hides earlier versions.
- **A title's pinned version** is unaffected: an Inclusion pinned an earlier version and its page
  still shows that text.

## Alternatives

- **An attested Post property.** It needs no API at render and no new cache input, and it travels
  to other hosts. It costs an attestation per change and puts the setting's own changes in the
  history. It is the fallback if the render dependency proves too costly.
- **Hide with nothing said.** Rejected: the page would imply the post never changed, and the chain
  says otherwise.
- **Hidden by default.** Rejected: it gives up the property 0045 names.
- **Per publication only.** Rejected: the case for hiding is usually one post.

## Consequences

- Post pages gain their first read from `permapress-api`; `apps/site` calls it nowhere on these
  routes today. That read, not the page, has to fail safe.
- The setting becomes an input to the HTML, so the 0049 render key has to name it. In Phase 1 a
  change reaches a cached page after `s-maxage` plus one stale serve, so *at once* holds for the
  author's setting and not for a cached page. The toast has to say so or the host has to purge.
- Another Seed client ignores this setting. That is the honest limit of a host setting.
- Whoever hides versions can't hide them from an archive that already copied them.

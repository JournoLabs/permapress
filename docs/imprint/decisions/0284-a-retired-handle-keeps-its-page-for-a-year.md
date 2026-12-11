# 0284 — A retired handle opens its page for a year. A lapsed account’s handles keep opening theirs

- **Status** — Accepted; the extras-only, price and Premium-ended clauses superseded by [0303](./0303-a-handle-costs-ten-dollars-once.md)
- **Date** — 2026-11-06
- **Argued in** — no study — click-through `prototype/permapress-imprint-handles-app.html`; decided in review
- **Supersedes** — —
- **Extends** — [0281](./0281-a-handle-is-a-short-address-the-account-holds.md),
  [0283](./0283-a-handle-is-never-given-to-another-account.md)

## Context

[0283](./0283-a-handle-is-never-given-to-another-account.md) never gives a handle to another account.
That leaves two questions: how an author stops paying for a handle, and what a handle does when the
author stops paying for Premium. Links to a handle are already out in the world either way.
[0222](./0222-premium-ending-turns-auto-publish-off.md) turns Auto-publish off when Premium ends;
a handle has no equivalent off that leaves its links working.

## Decision

**Retiring a handle stops its price. The handle keeps opening its page for a year, then is a host 404,
and nobody can claim it again. When Premium ends, every handle keeps opening its page and none can be
changed until Premium is back.**

- **Only extra handles can be retired.** The included handle can only be pointed elsewhere. Retire is
  in an extra handle’s sheet, beside its price ([0285](./0285-handles-live-in-settings-and-on-the-page.md)).
- **Retire is confirmed** in a dialog, because it can’t be walked back (principle 20): *It keeps
  opening {page} for a year, then readers get Not found. Nobody can claim it again, you included.
  The $5 a month stops at the end of this billing period.* The verb is ink, not red: nothing is
  lost that has no copy (principle 10).
- **Premium ended** (`canceled`, `unpaid`, `incomplete_expired`, as 0222): handles keep opening their
  pages. The Handles tab says so and draws no verbs (principle 15). Subscribing again restores every
  handle as it was. An extra handle whose subscription item alone is removed in the Stripe portal is
  treated the same way.
- **Its page went away:** the row says *Opened {page}, which isn’t on the host any more. Readers get
  Not found.* and offers *Point at another page*. The handle is not retired.

## Alternatives

- **Retire the included handle too.** Rejected for now: an author could claim and retire one free
  handle after another, each holding a page for a year.
- **A retired handle stops at once.** Rejected: links already shared would break the day the author
  stops paying $5.
- **A retired handle redirects for good.** Rejected: a handle nobody pays for would hold a page
  forever.
- **Handles stop when Premium ends.** Rejected: one missed payment would break every link to the
  author’s pages.

## Consequences

- An account that never resubscribes holds its handles with no end date. Question 48 asks for a
  cut-off, after which they retire.
- The yearly 404 needs a scheduled job in permapress-api, and the handle table keeps retired rows
  for good.

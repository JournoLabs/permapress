# 0282 — Premium includes one handle. More are $5 a month each, and the verb carries the price

- **Status** — **Superseded by [0303](./0303-a-handle-costs-ten-dollars-once.md)**
- **Date** — 2026-11-06
- **Argued in** — no study — click-through `prototype/permapress-imprint-handles-app.html`; decided in review
- **Supersedes** — —
- **Extends** — [0281](./0281-a-handle-is-a-short-address-the-account-holds.md)

## Context

When handles are free, the first hours become a land rush: Facebook’s 2009 opening took over 500,000
handles in 15 minutes. Paid handles draw anger in two cases: when a handle given free is taken back and
sold (Telegram, X), and when payment reads as trust (X’s paid checkmark). PermaPress has given no
handles away, and 0281 keeps handles out of the head and out of blue.

## Decision

**A Premium subscription includes one handle. Each further handle is $5 a month, added to the same
Stripe subscription. Plans that include more handles are planned and not designed here (question 49).**

- **Checking needs no Premium.** Anyone signed in can type a handle and get its answer. It is
  something the product can do (principle 15).
- **Claiming without Premium** is one verb, *Subscribe and claim*. It opens Stripe Checkout with
  the handle and its target attached. The claim happens when checkout succeeds. The handle is not held
  while you pay; the sheet says so, and if someone claims it first the author chooses another.
- **Past the included handle** the verb is *Claim for $5 a month*. That verb is the confirm; there is
  no second dialog. Stripe adds a subscription item from today and prorates the first month.
- **Counting:** the Handles tab opens with *{used} of {included} included with Premium*. A handle’s row
  says *included* or *$5 a month*. The Premium tab lists the extra handles in its status line.
- **Without Premium** the Handles tab shows the check field and the price line. A page’s head shows
  a fact with a link to Settings, the way [`PremiumNeededFact`](../../../packages/app/src/components/Feed/PremiumNeededFact.tsx)
  reads on Auto-publish, never a claim control that would be refused.

## Alternatives

- **Free handles.** Rejected: the land rush, and nothing to make a held handle cost its holder.
- **A one-time price per handle.** Rejected: a handle then never stops being held for nobody.
- **Hold a handle while checkout runs.** Rejected: a hold that outlives an abandoned checkout is a
  free handle, and one that expires has to be explained.
- **Price by length, as ENS does.** Not needed while handles are one price and one per account to
  start. It may come back with the plan bundles.

## Consequences

- permapress-api creates the checkout session with handle metadata and claims on the webhook, and
  adds or removes a subscription item for each extra handle.
- Downgrading to a plan with fewer included handles needs a rule for which handles become paid extras
  (question 49).

# 0303 — A handle costs $10 once and is held for good. It can open a different page three times a year

- **Status** — Accepted
- **Date** — 2026-11-23
- **Argued in** — no study — decided in review
- **Supersedes** — [0282](./0282-handles-come-with-premium.md); the extras-only, price and Premium-ended
  clauses of [0284](./0284-a-retired-handle-keeps-its-page-for-a-year.md); the price labels and
  without-Premium line of [0285](./0285-handles-live-in-settings-and-on-the-page.md)

## Context

0282 priced every handle past the included one at $5 a month and rejected a one-time price because a
handle would then be held forever for nobody. But 0283 already gives no handle to another account,
and 0284 keeps a handle opening its page after payment stops. A monthly price therefore never frees
a name: it charges for holding one and changes nothing about the namespace. Releasing names to fix
that is the arbitration problem Twitter has had over released handles, which 0283 exists to avoid.

0282 also put every handle behind Premium. Premium's main feature is Auto-publish from RSS (0089),
which few authors need, while a short address is useful to anyone with a page.

## Decision

**Anyone signed in can buy a handle for $10, once. Premium includes one handle claim per account. A
handle, bought or included, is the account's for good and needs no subscription to keep or to point.
Each handle can be pointed at a different page three times in any 365 days.**

- **Buying:** the verb is *Claim for $10*, and it opens Stripe Checkout with the handle and its page
  attached. The claim happens when payment succeeds. The handle is not held while you pay. If
  someone claims it first, the payment is refunded in full and the sheet opens to choose another.
- **Included with Premium:** one claim per account, ever. While it is unused and Premium is active,
  the verb is *Claim*. Subscribing again after Premium ends doesn't give a second one. Without
  Premium, the sheet's line under the verb reads *Premium includes one handle.* and links to the
  Premium tab.
- **No Premium needed afterwards.** When Premium ends, every handle keeps opening its page and can
  still be pointed and retired. There is no lapsed state.
- **Pointing elsewhere:** three changes per handle in any 365 days. Choosing the page when claiming
  doesn't count. A change undone inside its minute (0285's toast) doesn't count. Pointing a handle
  whose page went away (0284's *Point at another page*) doesn't count. With no changes left, the
  sheet shows the handle's page as fixed text and says *This handle can open a different page again
  on {date}.* No control is offered that would be refused (principle 15).
- **Counting:** the sheet says *{n} of 3 changes left this year* above *Point here*. The Handles tab
  opens with *{used} of {included} included with Premium* only while an included claim exists; rows
  say *included* or nothing, never a price.
- **Undo:** an included claim keeps 0285's Undo. A bought claim has none; Checkout's pay button is
  its confirm.
- **Retire** works on any handle, the included one too, behind 0284's confirm without its price
  sentence. Retiring returns no money and no claim. The handle opens its page for a year, then is a
  host 404, and nobody can claim it again (0283).
- **Refunds and disputes:** a payment refunded by support, or a dispute PermaPress loses, retires
  the handle, with the same year of service. An open dispute changes nothing.
- **On a page's head**, with no handle: *Give this page a handle · included with Premium* while the
  included claim is unused, else *Give this page a handle · $10*. Both open the sheet with the page
  chosen.

## Alternatives

- **$5 a month per extra handle (0282).** Rejected: payment stopping never frees the name, so the
  monthly price paid for nothing the namespace needs.
- **$5 once and $3 for each change of page.** Rejected: changes are rare, because a handle points at
  a seed and survives new slugs and versions, and the common reason for one is a page that was
  unpublished. Stripe's fee takes about 13% of $3, and each charge needs a Checkout or a saved card
  that can still ask for 3-D Secure.
- **Unlimited free changes.** Rejected: a handle that can be repointed without limit works as a
  rotating redirect. Three a year covers a move and a correction.
- **A credit for another handle when someone claims first.** Rejected: an unspent credit needs a
  place in the interface and a refund path anyway.
- **Release names after a long lapse.** Rejected: there is no lapse to measure, and released names
  bring arbitration over who deserves them (0283).

## Consequences

- Question 48 is answered: handles never end. Question 49 keeps the plan counts and loses its
  downgrade half, since no held handle depends on a plan.
- The yearly 404 for retired handles (0284) is still needed. Every other handle row lives for good.
- permapress-api: Checkout in `mode: "payment"` with a one-time `STRIPE_HANDLE_PRICE_ID`; the
  `checkout.session.completed` handler claims on a `payment` session and refunds when the handle is
  taken; `charge.refunded` and a lost `charge.dispute.closed` retire. The subscription item for
  extras, its quantity sync, `lapsed`, the Undo proration and Retire's quantity change are removed. A
  change log per handle counts the 365 days. Handle writes stop checking Premium, except the included claim.
- The app replaces `EXTRA_PRICE` with the one-time price and adds the change count and the
  no-changes-left sentence to the sheet. The *Subscribe and claim* verb goes.
- Stripe keeps its fee on a refund, so each claimed-first refund costs PermaPress about $0.59.
- The included claim is the only handle a Premium subscriber gets without paying, so an author who
  bought a handle before subscribing gets a second handle, not money back.

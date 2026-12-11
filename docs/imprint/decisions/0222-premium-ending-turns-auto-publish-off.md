# 0222 — Premium ending turns every Auto-publish off, and says which

- **Status** — Accepted
- **Date** — 2026-10-24
- **Argued in** — no study — decided in review
- **Supersedes** — —

## Context

Auto-publish is a Premium feature. The write endpoints check `wallet_is_premium`, and so does the
pipeline: `poll_pipeline` skips a pipeline whose owner isn't Premium and writes *Premium lapsed;
polling skipped* to `last_error`, and `map_run` and the publish step mark waiting runs skipped.
`enabled` stays true. So a lapsed owner's feed reads *On* while it publishes nothing, nobody is
told, and if Premium returns, polling resumes and everything that arrived in between publishes
late, against 0149.

Stripe reports a subscription's life as a status. `wallet_is_premium` counts `active` and
`trialing`. `past_due` means a renewal charge failed and Stripe is retrying it. `canceled`,
`unpaid` and `incomplete_expired` mean it has ended.

## Decision

**When a wallet's subscription ends, the API turns off every Auto-publish that wallet has on, and
emails the owner what it turned off.**

- **Ended means `canceled`, `unpaid` or `incomplete_expired`.** `past_due` is not an end: the poll
  keeps today's skip while Stripe retries the card, nothing is turned off, and a feed catches up
  if the payment goes through. A subscription set to cancel at period end ends when Stripe reports
  `canceled`.
- **The webhook does it.** When `customer.subscription.updated` or `.deleted` moves a wallet into
  an ended status, set `enabled = false` on that wallet's pipelines on this chain. Record each as a
  change by *billing*, so the pipeline page says *Turned off on {date}: Premium ended.*
- **The poll checks too.** Where it skips a pipeline today, it also turns the pipeline off if the
  owner's subscription has ended, in case a webhook was missed.
- **The Auto-publish grant is left alone.** Its session key stays enrolled until it expires or the
  owner turns Auto-publish off.
- **Nothing turns back on by itself.** Subscribing again leaves every feed off. The owner, or
  support with **Turn on**, turns each one on, and 0149 applies: items that arrived while off are
  not published.
- **Support can't help until Premium is back.** Every support endpoint checks the owner's Premium
  (0219). Staff restore it in Stripe or the Django admin first. That tooling is not part of this
  record.

**The email.** Sent once, only when at least one Auto-publish was turned off, to the address on the
Stripe customer. *Always sent* ([0221](./0221-notifications-are-settings-and-email.md)).

> **Subject:** Your Auto-publish feeds are off
>
> Your PermaPress Premium subscription ended on {date}, so we turned off {n} Auto-publish
> {feed|feeds}:
>
> - {publication name} · {feed host and path}
> - …
> - And {m} more
>
> New items in these feeds won't be published. Turning a feed back on doesn't publish what
> arrived while it was off. Everything already published stays published.
>
> To turn them back on, subscribe again, then turn each one on in PermaPress.

- **Five or fewer are all named. Six or more: the three with the most recent runs are named, then
  *And {n − 3} more*.** Naming four of five, or five of six, saves no space.
- A feed is named by its publication and its feed URL, as the Auto-publish list names it. The
  server doesn't hold publication names, so the pipeline stores the name the app last saved with
  it; a pipeline without one is named by its feed URL alone.

## Alternatives

- **Turn feeds off at `past_due`.** Refused: one failed card would turn every feed off during
  Stripe's retries, and the owner may fix the card within the day.
- **Leave feeds on and skip them (today).** Refused for an ended subscription: the page says *On*
  about a feed that publishes nothing, nobody is told, and a return to Premium publishes the gap
  late.
- **Turn feeds back on when Premium returns.** Refused: the owner may not want all of them back,
  and 0149's baseline would be taken without anyone looking.
- **Name every feed in the email.** Refused: an org with forty feeds gets a page of names. The
  pipeline list in the app has them all.

## Consequences

- `poll_feed_pipelines` and the Stripe webhook both learn what *ended* means; one helper beside
  `wallet_is_premium` should hold it.
- `FeedPipeline` gains `publication_name`, written by the app on create and update. Display only;
  the seed uid stays the reference.
- Wallets whose Premium has already ended have feeds that read *On* and are skipped today. The
  migration that ships this should turn those off too, without email, and log how many.
- While `past_due`, a feed still reads *On* and is skipped. The page should say so; not decided
  here.

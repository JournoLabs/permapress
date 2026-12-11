# 0221 — Notifications are a Settings section; each email is its own switch

- **Status** — Accepted; *Turning an email off by replying* **superseded by
  [0223](./0223-a-notification-is-turned-off-by-its-own-link.md)** (a link per owner and email)
- **Date** — 2026-10-24
- **Argued in** — no study — decided in review; click-through
  `prototype/permapress-imprint-support-access-app.html`
- **Supersedes** — —

## Context

[0219](./0219-support-edits-auto-publish-until-the-owner-revokes.md) lets support change an owner's
Auto-publish, and the owners it is for rarely open the app. The click-through showed that a change
made for them is visible only on a page they don't visit.
[0222](./0222-premium-ending-turns-auto-publish-off.md) turns every Auto-publish off when Premium
ends, which the owner needs to hear about the same way.

PermaPress has no address for most users: identity is a wallet. Premium is the exception. Stripe
Checkout collects an email onto the Stripe customer, and the API maps wallet to customer
(`billing.Customer`). It does not store the email itself. Mail goes out through Mailgun
(`anymail`), from `noreply@mg.permapress.xyz`. More notifications will follow, so each should be
controllable on its own.

## Decision

**Settings has a Notifications section: one row per email PermaPress sends, each a switch
([0220](./0220-a-switch-is-a-setting-that-takes-effect.md)) or, for an email the user can't turn
off, a fact.**

- **The address is a fact at the top:** *Emails go to {address}, the address on your Premium
  subscription. Change it in Manage subscription.* With no Premium customer, the section says
  *PermaPress emails you only once you have Premium, at the address you give at checkout.* and
  draws no rows. There is no email field: PermaPress does not collect addresses outside billing.
- **Rows today:**

  | row | sentence | default |
  | --- | --- | --- |
  | **Support changes** | An email when PermaPress support changes, turns on or turns off one of your Auto-publish feeds. | on |
  | **Premium ended** | An email listing the Auto-publish feeds turned off when Premium ends. | always sent |

  *Premium ended* is a fact row reading *Always sent*: it reports that publishing under the
  owner's name stopped, which they can't afford to miss.
- **A new email ships with its row,** default on unless its record says otherwise.

**Support changes are batched.** One email per Auto-publish, sent 15 minutes after support's last
change to it, listing every change in that window. Subject: *PermaPress support changed {publication
name}*. The body names the feed, lists what changed (as the pipeline page does), says whether it is
on, links to it, and ends with the two ways to stop these emails.

**Turning an email off by replying.** Each email's `Reply-To` is a per-recipient address on an
inbound Mailgun route.

- A reply whose first line, ignoring quoted text, is *stop* or *unsubscribe* (any case) turns that
  row off and gets a one-line confirmation: *You won't get {row} emails from PermaPress any more.
  Turn them back on in Settings › Notifications.*
- Any other reply is forwarded to support. A reply is also how owners ask about a change, so it
  must not unsubscribe them.
- Every email also carries `List-Unsubscribe` and `List-Unsubscribe-Post` one-click headers, which
  turn off the same row.
- An *Always sent* email says nothing about stopping it.

## Alternatives

- **Reply with anything to stop.** Refused: an owner asking support *why did you change this?*
  would unsubscribe.
- **One email per support change.** Refused: an edit session is several saves.
- **A global email on/off.** Refused: granular control is the point of the section, and one switch
  would also silence *Premium ended*.
- **Collect an address in Settings.** Refused for now: billing already has one, and a second
  address field invites the two to disagree.
- **Let *Premium ended* be turned off.** Refused: it is the only notice that publishing stopped.

## Consequences

- The API needs a `NotificationPreference` per wallet and row, the inbound route and handler, the
  batching task, and the owner's email read from the Stripe customer at send time (or cached from
  `customer.updated`). See the handoff.
- Email templates join `emails/registry.py`, so staff can preview them in the gallery.
- If a wallet's Stripe customer has no email, nothing is sent and the section says so.
- When PermaPress later collects addresses outside billing, this record's address fact changes.

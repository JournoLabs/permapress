# 0286 — Settings shows one section at a time behind tabs, and each tab has its own route

- **Status** — Accepted
- **Date** — 2026-11-06
- **Argued in** — no study — click-through `prototype/permapress-imprint-handles-app.html`; decided in review
- **Supersedes** — —
- **Extends** — [0201](./0201-manage-shows-one-section-at-a-time.md), principle 07

## Context

`SettingsPage` stacks four sections: On-chain accounts, Premium (with support access,
[0219](./0219-support-edits-auto-publish-until-the-owner-revokes.md)), Notifications
([0221](./0221-notifications-are-settings-and-email.md)) and Versions
([0260](./0260-a-version-is-a-commits-ancestor-count.md)). Handles
([0285](./0285-handles-live-in-settings-and-on-the-page.md)) would make a fifth. Each is its own list
of settings, and an author comes to Settings for one of them. Links into Settings
(*Open Settings*, *Subscribe again in Settings*, the Stripe return URL) land at the top of the page.

[0201](./0201-manage-shows-one-section-at-a-time.md) allows tabs on portfolio manage because each
section is a real list. It rejected a section list in the left column, because the app sidebar is
already there.

## Decision

**Settings shows one section at a time behind a tab strip: Accounts, Premium, Handles,
Notifications, Versions. Each tab is a route, `/settings/{tab}`; `/settings` opens Accounts.**

- **Tabs are 0201’s:** ink text over a 2px ink rule for the selected tab, `--ink-2` for the rest,
  one `--rule` hairline under the strip. Never `--press`, never `--seal`. On a narrow screen the
  strip scrolls sideways; the page does not.
- **Each tab is a screen** for principle 12’s one `--press` fill. Premium may draw *Subscribe* while
  another tab draws its own verb.
- **Links name the tab:** *Handles in Settings* opens `/settings/handles`; Auto-publish’s Premium facts
  open `/settings/premium`. `billingSettingsUrl` returns from Stripe to the tab that sent the author,
  with the `billing` parameter on that route.
- **Contents:** Accounts holds the wallet and publishing account; Premium holds the subscription
  and support access; Handles holds handles; Notifications and Versions are unchanged. Notifications
  stays a tab without Premium, holding the one sentence that says when PermaPress emails.

## Alternatives

- **Keep one long page.** Rejected in review: with a fifth section the page is mostly scrolling.
- **A section list in the left column.** Rejected for the reason 0201 gives.
- **Fold Versions into Accounts.** Rejected: Versions is four facts about the deployment, not about
  the account, and support asks for it by name.

## Consequences

- Principle 07 now names Settings beside portfolio manage.
- `SettingsPage` becomes a tab strip over five routes; `billingSettingsUrl` and every link to
  `/settings` take a tab.

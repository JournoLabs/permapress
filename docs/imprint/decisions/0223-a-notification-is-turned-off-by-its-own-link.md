# 0223 — A notification email is turned off by its own link, not by a reply

- **Status** — Accepted
- **Date** — 2026-10-24
- **Argued in** — no study — decided in review
- **Supersedes** — [0221](./0221-notifications-are-settings-and-email.md)'s *Turning an email off
  by replying*

## Context

[0221](./0221-notifications-are-settings-and-email.md) let an owner turn off a notification by
replying *stop*, through a per-recipient `Reply-To` on an inbound Mailgun route, with any other
reply forwarded to support. That needs an inbound domain production doesn't have, a parser for
quoted replies, and a rule owners have to know. People expect an unsubscribe link.

A link that turns something off when it is fetched does not work either. Mail security scanners
and link previews (Outlook Safe Links, corporate gateways, some clients' prefetch) open every link
in a message before the recipient sees it. A link that turned the email off on `GET` would turn it
off for owners who never clicked.

## Decision

**Every switchable notification email carries a link unique to that owner and that notification.
Clicking it opens a page with one button that turns that email off.**

- **The token.** A random token (32 bytes, URL-safe) per wallet and kind, stored on that
  wallet's `NotificationPreference` row and made with it. It can switch only that one kind for
  that one wallet. It doesn't expire, so an old email's link still works. It is not derived from a
  secret, so rotating keys never breaks one.
- **The page.** Served by the API at `/notifications/off/{token}`, with no sign-in. It names the
  email kind and nothing else: no wallet, no address.

  > **Turn off Support changes emails?**
  > You won't get an email when PermaPress support changes one of your Auto-publish feeds.
  > **Turn off**

  **Turn off** is a `POST` to the same URL. A `GET` never changes anything.
- **After.** *You won't get Support changes emails from PermaPress any more.* with **Turn back
  on** (principle 20: undo, not confirm) and *You can also change this in Settings ›
  Notifications.*
- **The footer of each switchable email:** *Don't want these emails? Turn off Support changes
  emails* (the link), *or change it in Settings › Notifications.*
- **One-click from the mail client.** `List-Unsubscribe: <{the same URL}>` and
  `List-Unsubscribe-Post: List-Unsubscribe=One-Click`. The client's own **Unsubscribe** sends the
  `POST` and turns the email off without the page.
- **Replies are not read by the product.** `Reply-To` is the support inbox, so an owner who replies
  to ask about a change reaches a person. Nothing turns off by reply.
- *Always sent* emails (*Premium ended*) carry no link and no header.

## Alternatives

- **Reply *stop* (0221).** Superseded: it needs an inbound domain and a reply parser, and owners
  don't expect it.
- **Turn off on `GET`, one click.** Refused: scanners and previews would turn emails off for owners
  who never clicked. The mail client's own one-click button is the one-click path, and it uses
  `POST`.
- **A signed token instead of a stored one.** Refused: rotating the signing key would break every
  link already sent, and a signed token can't be revoked on its own.
- **Link to Settings in the app.** Refused: Settings needs the owner's wallet to sign in, which is
  too much to ask of someone who wants fewer emails.

## Consequences

- Production no longer needs a Mailgun inbound domain or route for notifications.
- `NotificationPreference` gains `unsubscribe_token` (unique, indexed). A row is created, with its
  token, the first time an email of that kind is sent to a wallet, so a default-on preference
  still has a link.
- The API serves one small page in two states, Imprint type on paper. It is the only owner-facing
  page the API renders.
- [0221](./0221-notifications-are-settings-and-email.md)'s rejected alternative *Reply with
  anything to stop* no longer applies.

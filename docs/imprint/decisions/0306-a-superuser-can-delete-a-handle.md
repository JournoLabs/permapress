# 0306 — A Django superuser can delete a handle. Nobody else can, after its first minute

- **Status** — Accepted
- **Date** — 2026-11-24
- **Argued in** — no study — decided in review
- **Supersedes** — [0283](./0283-a-handle-is-never-given-to-another-account.md)’s rule that a
  claimed handle is never freed, for superuser deletes only
- **Extends** — [0281](./0281-a-handle-is-a-short-address-the-account-holds.md),
  [0284](./0284-a-retired-handle-keeps-its-page-for-a-year.md)

## Context

[0283](./0283-a-handle-is-never-given-to-another-account.md) keeps every handle row for good, so a
name is never freed and given to another account. Django Admin enforced it by refusing delete to
everyone, and the only delete path was the Undo of an included claim inside its first minute
([0285](./0285-handles-live-in-settings-and-on-the-page.md)).

That leaves no way to remove a row that should never have existed: a handle staff claimed on
production to test handles before opening them, a row a bug wrote, or a claim against the wrong
wallet. Retiring doesn't remove it: a retired handle keeps opening its page for a year and its name
is gone for good.

## Decision

**A Django superuser can delete a handle in Django Admin, one row or several. The row and its change
log go, the name can be claimed again, and an included claim it used is given back. Staff who aren't
superusers, the app and the API keep 0283's rule.**

- **When:** for a row that shouldn't exist (a test claim by staff, a row a bug wrote). Not to settle
  a dispute or move a name between accounts: 0283's support path stays the only one for those.
- **Freeing the name** is the point of the delete. When the name should stay unclaimable, add a
  `HandleReservation` for it in the same visit.
- **Money:** a delete refunds nothing. Refund a bought handle's payment in Stripe by hand. Its
  `charge.refunded` webhook finds no row and does nothing.
- **Record:** Django Admin's own log keeps who deleted which handle and when.
- **Readers:** `/@{handle}` is a host 404 once the cached page expires (0281's 15 s and one stale
  serve).

## Alternatives

- **No delete at all (0283 as written).** Rejected: the first bug that writes a wrong row would need
  a hand-written SQL delete on production.
- **Delete for all staff.** Rejected: staff access is handed out more widely than superuser, and a
  delete can send a reader's old links to a stranger.
- **A management command instead of Admin.** Rejected: it needs a shell on production, and Admin
  already logs the change.

## Consequences

- `HandleAdmin.has_delete_permission` returns `request.user.is_superuser`.
- Principle 89's *never given to another account* now names this exception.
- A superuser can do what 0283 exists to prevent. The safeguard is who holds superuser, not code.

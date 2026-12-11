# 0241 — A superuser may change an owner's support access, with their agreement and a reason

- **Status** — Accepted
- **Date** — 2026-10-28
- **Argued in** — no study — decided in review, for an owner who asked for help and can't sign in
- **Supersedes** — [0219](./0219-support-edits-auto-publish-until-the-owner-revokes.md)'s *only the
  owner changes support access* and the handoff's *No admin action changes them*
- **Extends** — [0224](./0224-support-access-ships-first-for-feeds-that-are-off.md)

## Context

0219 gives the owner final authority over support access: support can't turn it back on, only the
owner can, in Settings. Owners who subscribed before support access shipped have it off
(migration 0006).

An owner on production asked PermaPress to fix their Auto-publish and can't sign in to PermaPress.
They can't turn support access on, so support can't open their feed. The only other route was a
production shell, which changes the switch without saying who did it: `SupportAccessChange` had no
actor, so the log would read as the owner's own change.

## Decision

**A superuser may change an owner's three switches on the `SupportAccess` admin page, when the
owner has agreed and can't change them in the app.**

- **Superusers only.** Other staff see the switches read-only, as before. Nothing in the product
  or the support token can change them.
- **A reason is required,** saying why and how the owner agreed (*Owner asked by email on 28
  Oct*). The form doesn't save without one.
- **Every change is logged with who and why.** `SupportAccessChange` gains `staff_user` and
  `reason`; the owner's own changes have neither. The admin page lists the last ten.
- **Put it back afterwards.** The superuser returns the switches to what the owner had once the
  fix is done, unless the owner asked to keep them on.
- Everything else is unchanged: 0224's limits on a running feed, Turn on only with the owner's
  active grant, and the support-changes email for every change support makes to a feed.

## Alternatives

- **Keep 0219 as written.** Refused: an owner who asked for help and can't sign in would get
  none.
- **A production shell only.** Refused: it records the change as the owner's, with no reason.
- **Any staff user.** Refused: overriding the owner's switch is rarer and weightier than working
  on a feed, so it stays with the few people who hold superuser.
- **Make the map editable in the pipeline admin instead.** Refused: it is the raw JSON route 0219
  closed, with none of the page's checks and no record of who changed what.

## Consequences

- 0219's notice still tells owners *PermaPress support can't turn this back on. Only you can.* That
  is now true of support in the product, not of a superuser in the admin. The notice should say
  so; until a record changes it, this override is for owners who asked.
- The owner isn't emailed when a superuser changes their switches. The support-changes email for
  the feed itself still goes out.
- Server change: `permapress-api` `531149e`.

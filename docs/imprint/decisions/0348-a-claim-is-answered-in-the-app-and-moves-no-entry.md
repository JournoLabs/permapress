# 0348 — A claim is answered in the app, and moves no lookup entry

- **Status** — Accepted
- **Date** — 2026-12-27
- **Argued in** — no study — mockup `prototype/permapress-imprint-stand-in-claim-flows-app.html`
- **Supersedes** — [0247](./0247-a-stand-in-is-claimed-by-ask-and-agree.md)'s `/claim/{id}` on the
  host, its lookup entries that move with a claim, *Claiming itself costs you nothing*, and **Sign
  and copy link** as one step; [0293](./0293-a-claim-answers-an-ask-attestation.md)'s note of
  **Not now**, and ending a claim by revoking only its own Ask
- **Extends** — 0247, 0293, [0251](./0251-an-unknown-name-can-publish-under-a-new-stand-in.md)
  (**That's {identity}**), [0084](./0084-identity-url-slug-trunc.md) (identity URLs),
  [principle 20](../principles.md) (Undo)

## Context

0247 and 0293 say what a claim is. Clicking through every flow showed what they leave open or get
wrong once Seed 0.8.5 reads and writes claims:

- The host has no wallet and no Seed client, so nobody can answer an ask there. The app has both, but
  every route is behind the beta invite, and a contributor hasn't got one.
- If the feed's entries move to the contributor's identity, items published during a claim name the
  contributor for good. Ending the claim can't give those back.
- Who pays for an attestation is open question 24, so no sentence can say claiming is free.
- The newest live claim on a stand-in wins, over all of its Asks. Revoking only the newest Ask brings
  an older claim back.

## Decision

**The contributor answers in the app, at a page that needs no invite. A claim changes what readers
see and nothing else: feed entries keep naming the stand-in.**

- **Address.** `/claim/{ask uid}#{key}` in the web app. This route needs no invite; every other one
  still does. The app takes the key off the address before anything else runs and keeps it on the
  device. The key is never sent in a request, logged, kept in a run's record or printed on a page.
- **Entries.** A lookup entry that names the stand-in goes on naming it. The host resolves the claim
  when it reads, so later items follow the claim and stop following it when it ends.
- **What it covers.** Every post the stand-in names. The page lists them before **Agree** and says
  *It covers every post above. If you didn't write all of them, talk to {publication} before you
  agree.*
- **Cost.** The line is the one any publish shows: the estimate, or Covered. No text says claiming
  costs nothing.
- **Sign, then Copy link.** **Sign** records the ask. The same dialog then offers **Copy link**, which
  is always its own click. The link is never drawn on the page.
- **Not now** closes the page and is noted nowhere. The link still works, and the owner's row goes on
  saying it is waiting.
- **Given back.** The owner's row reads *{identity} gave it back {date}. Not claimed.*, from the
  revoked Claim.
- **Ending, cancelling and asking again** each revoke every live Ask on the stand-in, the live claim's
  last. If one fails partway, the claim people see is still the current one, never an older one.
  Asking again stops the earlier link, and the confirm says so.
- **An own identity.** **It's one of mine** opens a menu of **That's {identity}**, one for each of the
  owner's published identities.
- **The stand-in's old address** redirects with a 301 that no browser keeps (`max-age=0`), because the
  claim can end. The host's cache holds it as long as an identity page.
- **Which claims the host prints.** A claim counts only on a real stand-in (0246: the publication it
  names and the identity have the same attester), and only when the claiming identity is published and
  isn't itself a stand-in. So two records can't redirect to each other.
- **A failed read.** When EAS doesn't answer for claims, the page prints the stand-in and takes the
  15 s cache with no stale serve.
- **The word.** Authors see *kept byline*, which matches *byline kept by {publication}*. Code, schemas
  and these records keep *stand-in*. A contributor sees neither word.

## Alternatives

- **The page on the host (0247).** Refused. It would need a wallet, sign-in and a Seed client there,
  for one page.
- **The page behind the invite.** Refused. The contributor meets the Private beta screen and can't
  answer.
- **Moving entries to the contributor's identity (0247).** Refused for the posts it strands after a
  claim ends, and because a server would have to watch EAS for claims.
- **Noting *Not now* for the owner (0293).** Left out. It is the only server work in the flow, and the
  owner can already ask the contributor, whom they reached themselves.
- **A claim on some of the posts.** Left out: it needs a record per post. Either side can end the
  claim.
- **Copying the link on Sign (0247).** Refused. The copy would come seconds after the click, when a
  browser may refuse it.
- **An *Open PermaPress* button when the claim is done.** Refused while the beta needs an invite: it
  leads to the invite screen. The page says to keep the link, which is where the byline can be given
  back.

## Consequences

- `@permapress/imprint` decides which identity stands in a stand-in's place, for the Reader and for
  Preview.
- No API work, and no server that watches for claims.
- The key is on one device. On another, or if the tab closed before the ask was confirmed, the
  owner's row offers **Ask again** and **Cancel ask** but no **Copy link**.
- A contributor without an invite can give the byline back only from the link.
- A cached page shows the old byline for up to its `s-maxage` plus one stale serve, for a claim
  landing and for one ending. The app reads EAS, never the host, to say what is true.
- Hosts that share a chain share its claims.
- Feature flag `stand-in-claims` holds back the app's screens. The Reader has no flag: it prints a
  claim wherever there is one.

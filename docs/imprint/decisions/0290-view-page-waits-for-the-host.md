# 0290 — View page waits until the host serves the page. The app asks a probe, not the page

- **Status** — Accepted
- **Date** — 2026-12-27
- **Argued in** — no study — decided in review (open question 28)
- **Supersedes** — [0182](./0182-view-page-goes-to-the-live-page.md)'s *“The link fades in when the
  row reaches Published”*: the link now waits for the host. For post routes, the two-plus-ten-minute
  404 headers of Phase 1 ([`cacheHeaders.ts`](../../../apps/reader/src/lib/cacheHeaders.ts))
- **Extends** — [0182](./0182-view-page-goes-to-the-live-page.md), [0049](./0049-pull-revalidation.md),
  [0156](./0156-cache-keys-name-the-chain.md), [0330](./0330-progress-shows-done-of-total-and-the-last-publish.md)

## Context

0182 offered *View page* as soon as a run read Published. The host reads EAS through
`@seedprotocol/query`, and the indexer can lag a Publish by seconds or minutes. A click in that gap
got a 404, and post 404s carried `s-maxage=120, stale-while-revalidate=600`. The author's first
click could cache a 404 for every reader for about twelve minutes, and the product had offered an
action it could not perform (principle 15).

The app can't fetch the page to find out. The host sends no CORS headers on its pages, so a
cross-origin read is opaque and a 404 looks the same as a 200. Fetching the page early is also what
caches the 404.

## Decision

**For a recently published post, the app asks the host whether the page is up, and offers View
page only once it is.**

### The probe

- `GET {host}/posts/live?post={seedUid}` answers `200 {ready: true, path}` or `404 {ready: false}`,
  and `503 {ready: false}` when the indexer or a gateway fails. It sends `Cache-Control: no-store`
  and `Access-Control-Allow-Origin: *`, and holds only public facts. A uid that isn't a full seed
  uid is a `400`.
- It sits under `/posts` because the Reader already owns that path behind the site
  ([0337](./0337-the-site-is-its-own-app-in-front-of-the-reader.md)). A post segment always ends in
  `-` and eight hex characters, so no post can be at `/posts/live`.
- It reads what the post routes read: the post by its trunc's uid prefix, then `getSeed`, then the
  home rule (0132, 0135), and the home title by its own trunc, as the title's route does. A `path`
  here is a page there.
- `path` is the canonical one. The app uses it in place of its own guess: Runs stop going through
  `/posts/…`'s 301, and the editor prints the address the host serves.

### When the app asks

- Only for a post published in the last **30 minutes**: a run whose creation, queueing or claim by
  the worker is that recent, or a post whose last Publish is. Older pages are assumed up.
- At once, then after 2, 3, 5 and 8 seconds, then every 10 seconds, for **3 minutes** from the first
  answer.
- **At most four asks are out at once**, over the whole app; the rest wait in the order they came. A
  Re-publish starts a post every 30 seconds ([0322](./0322-live-feed-items-publish-before-re-published-ones.md)),
  so its tab can open on up to 60 recent rows. An ask with no answer in 20 seconds gives up its turn.
- A page confirmed up is remembered for the session, by the address the app built for it. A rename
  or a move to another title makes a new address, so it is asked about again.
- The editor knows the post's home. After a rename or a move, the host may still answer with the
  version before; the editor links that address, which works, and keeps asking until the host gives
  the new one.
- Three unreadable answers in a row, with no readable one before them, mean this host can't be
  asked. The app then links as 0182 did. A host that predates the probe, a host behind a login and a
  failed request all look the same to a browser on another origin.
- The app asks **before** the click. A browser blocks a new tab opened after an asynchronous wait,
  so asking on click would take a second click.

### What the author sees

| | Runs, right column | Re-publish, All posts | Editor, head fact |
| --- | --- | --- | --- |
| asking | ink spinner, *Waiting for the page…* in `--ink-3` | the same, under **Published** | the address as plain text, then the spinner and *Waiting for the page…* |
| up | *View page ↗*, fading in when it replaces Waiting ([0166](./0166-rows-make-room-then-fade-in.md)) | *Live on {publication}* and *View page ↗* | the address is the link; More gains View page |
| 3 minutes, still nothing | a quiet *Check again* | *Check again* | *The host hasn’t put the page up yet.* **Check again** |

In Re-publish, *Live on {publication}* waits with the link, since it says the page is up. An *Already
published* row has no time to judge by, so its page is assumed up.

The spinner is static under reduced motion ([0167](./0167-reduced-motion-means-nothing-moves.md)).
Nothing is a colour: waiting is a word, not a state (principle 12), and nothing here is blue
(principle 08). More, and the Preview guest's bar, offer View page only once the address is a link.
The editor's *Your page is live* note waits for the link too. The manage pages' fact is unchanged: a
publication, identity or portfolio page isn't announced the moment it is published.

### Post 404s are seconds, not minutes

Post routes (`/posts/{post}` and `/{pub}/{post}`) send `Cache-Control: public, s-maxage=10` on a
404, with no stale-while-revalidate. A reader who arrives early waits ten seconds, not twelve
minutes. Other 404s, a post's `/v/{version}` pages included, keep
`s-maxage=120, stale-while-revalidate=600`: the app links no version page before its post is up.

## Alternatives

- **Fetch the page itself.** Refused: opaque without CORS, and an early fetch is what caches the
  404.
- **Ask on click and open the tab when ready.** Refused: the browser blocks a window opened after
  the wait. Opening a blank tab first and filling it later puts a PermaPress loading screen on the
  reader's side of the line.
- **Link at once and let the host show a “publishing” page for unknown truncs.** Refused: the host
  can't tell a post still in flight from one that never existed, so it would say *publishing* about
  a typo forever.
- **Ask about every published row.** Refused: each answer reads EAS through Query. Thirty minutes
  covers the indexer lag with room to spare.
- **One ask for many posts.** Not now: with four at a time, the rows of one Re-publish batch are
  answered in seconds to a minute, and each answer keeps its own status.
- **Have the API return the path on the run.** Not instead of the probe: the API knows when it
  published, not when the host can read it.
- **`/api/page`.** Refused: `/api` isn't one of the Reader's paths in 0337, so the site in front
  could take it.

## Consequences

- `apps/reader/src/pages/posts/live.ts`, and `resolvePostLocation` in `apps/reader/src/lib/resolve.ts`,
  which shares `homeOf` with `resolveHostPost` and the trunc listing with `findBySegment`.
- `postNegativeCacheHeaders` in `cacheHeaders.ts`; both post routes use it for every 404, including
  the title lookup under `/{pub}/{post}`, since a new title can lag with its first post.
- App: `helpers/publicPageProbe.ts` (pacing, turns, answer parsing, session cache),
  `hooks/usePublicPage`, `components/Feed/RunPageLink` (its `PageLink` also draws Re-publish's rows),
  and `LiveFact`'s optional `page` with its waiting and late states, which only the post editor
  passes.
- **Cost.** An answer is one uid-prefix read and one `getSeed` for the post, and for a post in a
  title one more of each. On a warm local Reader against OP Sepolia, an answer took about 0.9 s for
  a host post and 2.6 s for a post in a title, against 1.3 s and 3.9 s for the pages themselves. An
  answer for a post the indexer hasn't listed stops after the first read, about 0.2 s. With answers
  that fast the app asks about 20 times per recent post before it says *Check again*.
- An environment whose host is behind a login, as staging's is, never gets a readable answer there:
  a recent post shows *Waiting for the page…* for about five seconds, then the link.
- This changes the Phase 1 headers. When 0049's keys land, a post pointer's 404 keeps these ten
  seconds, under a key that leads with the chain id (0156).
- `astro dev` shows `404.astro`'s two minutes on a post's 404. The built app keeps the route's own
  headers, and `check:reader-ssr`, which every Reader deploy must pass, now expects ten seconds on
  the post routes.
- Closes open question 28.

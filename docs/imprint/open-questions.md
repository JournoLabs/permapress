# Open questions

Everything the studies raised and did not settle, deduplicated and ordered by how many studies have
now asked for it. Several items appear in three or more of them; the repetition is the signal.

Resolving one means writing a [decision record](./decisions/) and deleting the entry here. **Nothing
leaves this file without a record.**

Closed in study 11: the wordmark ([0053](./decisions/0053-wordmark-is-type.md)) and the public
publication page ([0054](./decisions/0054-publication-page-is-a-live-index.md)). Closed in study 12:
the public identity page ([0062](./decisions/0062-identity-page-is-a-live-index.md)). Closed in
study 13: the public post list ([0069](./decisions/0069-public-post-list.md)), the author card
([0070](./decisions/0070-author-card-is-a-pointer.md)), and the article coda
([0071](./decisions/0071-more-from-is-three-cards.md)). Closed in review: the banner crop
([0072](./decisions/0072-banner-keeps-source-and-focal-point.md)); revoked host 404
([0081](./decisions/0081-revoked-is-host-404.md)); public reads via `@seedprotocol/query`
([0082](./decisions/0082-public-reads-via-query.md)); slug + trunc routes
([0083](./decisions/0083-slug-and-uid-trunc.md), [0084](./decisions/0084-identity-url-slug-trunc.md));
the editor as a blocking study ([0089](./decisions/0089-compose-elsewhere-rss-is-premium.md));
chrome-must-lose as an absolute ([0088](./decisions/0088-authoring-app-is-a-tool.md));
`--press` hex and the second reserved band ([0090](./decisions/0090-press-is-fuchsia.md)).
Closed in study 19: derive and assemble as row transforms
([0125](./decisions/0125-derive-assemble-are-transforms.md)); slug from title
([0126](./decisions/0126-slug-is-source-else-from-title.md)); assemble include-only
blocks ([0127](./decisions/0127-assemble-writes-named-blocks.md)).
Closed in study 20: When as a Mail-style sentence, the old question 17
([0140](./decisions/0140-when-is-a-mail-sentence.md), [0141](./decisions/0141-plan-would-skip-when.md)).
Closed in study 23: how a row leaves, the first bullet of question 25
([0168](./decisions/0168-rows-leave-in-reverse.md)).
Closed in review: network identity banners, the old question 14
([0186](./decisions/0186-a-banner-comes-from-the-seed.md)).
Closed in review: six accents as a ceiling, the old question 11
([0215](./decisions/0215-a-publication-picks-a-colour-family.md)).
Closed in review: whether an identity's colour hashes the uid or the name, the old question 36
([0216](./decisions/0216-colour-comes-from-the-uid.md)).
Closed in review: the Inclusion schema and how agreement travels, the old question 19, and the
author-side attestation for Leave, the old question 21
([0302](./decisions/0302-inclusion-and-staff-are-attestation-pairs.md)).
Closed in review: how long handles outlast Premium, the old question 48
([0303](./decisions/0303-a-handle-costs-ten-dollars-once.md)).
Closed in review: whether PermaPress draws platform marks, the old question 43
([0318](./decisions/0318-change-image-offers-platform-icons.md)).
Closed in review: whether an imported post's `rel=canonical` points at its source, the old question
42 ([0334](./decisions/0334-a-publication-names-its-posts-home.md)).
Closed in review: a 404 in the seconds after a Publish, the old question 28
([0290](./decisions/0290-view-page-waits-for-the-host.md)), and a stale slug must 301, the old
question 29 ([0289](./decisions/0289-a-stale-slug-301s.md)).

Numbers are never reused. [0072](./decisions/0072-banner-keeps-source-and-focal-point.md) closed an
older question 15 (the banner crop); today's 15 is a different question. The next free record number
is the one after the last row in [`decisions/README.md`](./decisions/README.md).

---

## Blocking — something already designed depends on these

### 4. The Follow attestation schema is unspecified

**Raised in study 12 §12.**

Follows will be EAS attestations, created from the public identity page if the visitor is logged in,
not premium. Study 12 wrote the surface contract
([0064](./decisions/0064-follow-is-an-attestation.md)) and not the schema. Fields, uniqueness (one
live Follow per sealer/subject pair), and whether unfollow is revoke or a new opposite attestation
are product questions. Unfollow-as-revoke is the default the study assumed.

The public identity page itself is drawn; see [0062](./decisions/0062-identity-page-is-a-live-index.md).

---

### 24. Who pays for the halves of Inclusion, Staff and claims, without a centralising service

**Raised in review (2026-09-30).** On a thirdweb-hosted chain (OP Sepolia, the default) every
attestation is gas-sponsored through thirdweb’s paymaster. Since the chain profiles landed, any
other chain runs unsponsored and its accounts must hold ETH (`packages/app/src/helpers/chain.ts`,
"Design: Permapress without a fixed chain"). That does not answer this question. Offers and asks from anyone would put spam on our bill. The aim:
non-premium users pay for their own offers and asks, premium users are covered, and leaving a
title (any revocation) is always free.

Since [0302](./decisions/0302-inclusion-and-staff-are-attestation-pairs.md), every Offer, Ask,
Accept and Agree, for posts and for masthead names, attests an Inclusion or Staff half, and
[0293](./decisions/0293-a-claim-answers-an-ask-attestation.md)’s claim Ask and Claim are
attestations too. Withdraw, Cancel, Remove and Leave are revocations. Until this is decided the claim
screens show the cost line any publish shows, and none says claiming is free ([0348](./decisions/0348-a-claim-is-answered-in-the-app-and-moves-no-entry.md)).

The working option is a thirdweb server verifier: an endpoint in `permapress-api` that decodes each
user operation and sponsors inclusion attestations only for premium accounts. It works, but it makes
our API a dependency of every sponsored publish, and it is a centralising service. **Prefer a
protocol-level answer worked out with the Seed Protocol developer**, possibly with contract changes:

- an EAS schema resolver that enforces the pairing rules (and possibly fees) on-chain. 0302 and 0293 register
  their schemas with the zero resolver, so a resolver means new schema UIDs;
- a verifying paymaster that reads an on-chain allowance or subscription registry. It has to work with
  EntryPoint v0.6, which our ManagedAccounts use;
- per-title gas allowances funded by the title.

Until then, decide nothing in the product that assumes who pays. The estimate beside the verb
([0129](./decisions/0129-estimate-is-a-fact-beside-publish.md)) already shows *you pay* or
*Covered*, whichever answer wins.

## Decisions with a deadline attached

### 20. What a reader is told when a title shows an older version

**Raised in review of study 21.** Under [0134](./decisions/0134-inclusion-pins-a-version.md) and
[0135](./decisions/0135-a-post-may-be-in-many-titles.md), the same post can show different text at
`/posts/…`, in The Ledger and in Salt Line. The record panel can list versions once the version list
exists (schema gaps). Whether the page itself says *A newer version exists*, and where, without
putting a band after the prose ([0094](./decisions/0094-record-is-asked-for.md)), is undecided.
Must be answered before the first Review update ships.

### 5. Dark mode — closed for the app; still open for public pages

**Raised in studies 05 §10, 06 §09, 07 §08, 10 §13. Closed for the SPA in study 16 §10.**

**App:** [0078](./decisions/0078-imprint-ships-light.md). The shipping product is light. Imprint is
specified against paper. Dark is not a live constraint on lists, forms, or chrome. The SPA's inert
`dark:` utilities were removed in one sweep (G20-05); don't add new ones.

**Public pages:** still open. Study 10's clock stands — a reader's phone in the evening is the
likely `prefers-color-scheme` request, and honouring it on a static article is cheap only after a
new contrast audit. That is a public-tier study, not a `.dark` class in the SPA. Target revisit:
**2026-12-01**.

### 6. Retraction

**Raised in study 08 §10.**

EAS revocation works in `@seedprotocol/publish` and is wired to no UI; attestations are already created
`revocable: true`. Deletion is settled ([0033](./decisions/0033-deletion-vocabulary.md)); the host
treats a revoked seed as 404 ([0081](./decisions/0081-revoked-is-host-404.md)). The author-facing
verb for that 404 is **Unpublish** ([0085](./decisions/0085-publish-unpublish.md)), and it is not
wired to any UI yet either: the host 404 exists (`apps/reader/src/lib/resolve.ts`), the verb does
not. What remains
open is *Retract* as a withdrawn document the host still shows — a correction, a colophon line —
and whether that surface is worth building.

### 8. Whether to publish a self-contained rendered page to Arweave

**Raised in study 10 §11, §07.**

Emitting a second output from the same templates — CSS inlined, font subset embedded, images pointing
at their own transactions, resolvable at `arweave.net/{txId}` or under an **ArNS** name. It is the only
thing that would let the colophon claim a permanent *page* rather than a permanent *record*; see
[0046](./decisions/0046-typesetting-not-in-the-record.md). A real feature with a real cost, to be
decided on its merits rather than assumed.

---

## Audit and verification

### 9. The contrast audit disagrees with itself

**Found while writing these records, not raised by any study.**

- `--pub-1` had two values across the studies and the older one fails AA. See
  [0040](./decisions/0040-pub-1-0d7e57.md).
- `--ink` and `--ink-2` carry different ratios in studies 05 and 07 for identical hex. Computed:
  18.51:1 and 6.12:1. Study 05 is right about `--ink-2`; both are off on `--ink`.

Neither error changes a decision, but **a documented audit that disagrees with itself is not an
audit.** Recheck all six publication accents and the full ink scale with a tool.

The shipped tokens (`packages/imprint/styles/tokens.css`) carry 0040's `--pub-1` and no contrast
claims, so the disagreement now lives only in the studies. The audit itself has not been run; no
contrast script exists.

### 10. The avatar lightness change wants checking against real names

**Raised in study 05 §10.**

Moving the generator to 40% ([0021](./decisions/README.md)) fixes the contrast floor but darkens every
avatar in the product, and a wheel of dark circles can read muddier than a wheel of bright ones.
Generate a hundred real display names at both values side by side before committing.

**Checked 2026-10-07, after 40% shipped (`identityColor` in `packages/imprint/src/accent.ts`): 40%
does not hold the floor 0021 says it holds.** White initials on `hsl(h 62% L)`, over the hues the
generator can produce (reserved bands skipped):

| L | lowest ratio | hues under 4.5:1 | hues under 3:1 | of 100 real names, under 4.5:1 |
| --- | --- | --- | --- | --- |
| 46% (old) | 1.98:1 | 171 (19–189) | 150 | 53 |
| 40% (shipped) | 2.61:1 | 158 (32–189) | 39 | 51 |
| 35% | 3.36:1 | 144 | 0 | — |
| 30% | 4.42:1 | 5 (59–63) | 0 | — |
| 28% | 4.96:1 | 0 | 0 | — |

Yellows and greens fail; at a fixed 62% saturation only about 28% clears 4.5:1 for every hue,
and that is very dark. So the real question is no longer "muddier or brighter": it is which fix.
Options are a much darker ground, ink initials on light hues, or a lightness that varies with hue.
Whichever is chosen supersedes 0021, so it needs its own record. The app's identity avatars use
dicebear identicons (`IdentityAvatar.tsx`), not this generator, so today the failures show on public
pages.

### 23. Revisit why the theme version is in a content-addressed render key

**Raised in review of [0136](./decisions/0136-render-key-includes-the-publication.md).** The render
key is now `hash(chain id + theme version + masthead version + post version uid)`
([0156](./decisions/0156-cache-keys-name-the-chain.md)). Chain id and the last two inputs are
fixed by attested records or config.
attested records. The theme version is a deploy of our own code. It is there only because the render
is cached as immutable, and a typesetting deploy must still reach old pages
([0049](./decisions/0049-pull-revalidation.md), [0046](./decisions/0046-typesetting-not-in-the-record.md)).
Before the public tier ships, revisit:

- **What “theme version” is, exactly.** A content hash of the built CSS, templates and compositor
  (itself content-addressed), or a release number someone has to remember to bump. A forgotten
  bump serves stale pages for a year.
- **Whether CSS belongs in the key at all.** If the HTML links a hashed stylesheet
  (`/imprint.{hash}.css`), a CSS-only deploy changes one immutable asset and no HTML. Only
  template and compositor changes would then need to roll the render key.
- **The cost of a deploy.** Every deploy that changes the key re-renders every post page lazily, on
  its next request. Measure it before the archive is large.
- **Whether “content-addressed” is the right claim.** The render is a function of records plus
  our renderer. The key addresses both, and the principles should say so plainly.

**Still ahead of the code.** `apps/reader` has no render key, theme version or hashed stylesheet yet.
Caching is Phase 1 stale-while-revalidate headers (`apps/reader/src/lib/cacheHeaders.ts`), not the
0049 KV stack. Answer this before that stack is built, not after.

---

## Motion

### 25. The rest of motion: sheets, dialogs, the toast, hover

**Raised in study 23 §07; left open by [0165](./decisions/0165-motion-tokens.md)–[0167](./decisions/0167-reduced-motion-means-nothing-moves.md).**
Rows arriving and leaving are tuned (exit closed by [0168](./decisions/0168-rows-leave-in-reverse.md)).
Still to decide, each in the study 23 tuner or its own click-through:

- **Sheets** slide in over 500 / 700 ms ([0096](./decisions/0096-host-footer-is-the-sitemap.md)),
  three times anything else. Try 320 ms with the enter curve before changing the record.
- **Dialogs and popovers** zoom from 95% (`tw-animate-css` defaults), which study 23 M5 excludes.
  They also still move under reduced motion (0167): the global rule in `packages/app/src/index.css`
  stops only spin and pulse.
- **The toast's entrance** isn't specified by [0159](./decisions/0159-a-toast-reports-what-you-just-did.md).
  Proposed: fade in on `--motion-fade`, no slide. Today it is sonner's default.
- **Hover colour** uses 200 and 300 ms with mixed curves; a `--motion-quick` token would settle it.

### 30. Reaching an author about a held item

**Raised in [0184](./decisions/0184-a-name-nobody-assigned-holds-its-item.md).** Hold is the default
for a name nobody assigned, and the item waits until the author assigns it. The only signal is the
nav count, which nobody sees unless they open the app. A daily writer on a shared feed could wait
days for a byline. There is no server session and no notifications centre
([0138](./decisions/0138-inclusion-at-scale.md) refused one). **Decide whether a held item may reach
the author outside the app (email on the pipeline, a webhook), and whether a hold should have a
deadline after which the 0184 sentence's fallback applies.** Items held because the site lost its
link back are answered by [0345](./decisions/0345-a-feed-publishes-only-while-its-site-links-back.md):
one email when the first is held.

### 31. An item with more than one author

**Raised in [0183](./decisions/0183-the-authors-lookup-lists-every-name.md).** `Post.authors` is a
list, but `byline_names` reads one string per item. A feed can name several people with repeated
`dc:creator` elements, or with one string such as *Mira Chen and Tomás Reyes*. Today the first form
keeps one name and the second is a single lookup row that can name only one identity. **Decide
whether repeated elements become several entries, whether a joined string is split (and on what),
and how a partly assigned item behaves under Hold.** Joined strings and partial holds are decided in
[0244](./decisions/0244-an-authors-entry-names-a-list-of-identities.md) and
[0245](./decisions/0245-split-then-lookup.md). Still open: repeated elements, which rss-parser
collapses to one `creator` today ("Asks for `@seedprotocol/mapping` (study 17 / feed map)").

### 32. Letting go of a held item

**Raised in [0184](./decisions/0184-a-name-nobody-assigned-holds-its-item.md).** A held run offers
only **Assign**. An author who doesn't want that item published at all, perhaps a guest post they'll
publish by hand, has no way to clear it except leaving it held for good. **Decide whether a held row
gains a second verb (a *Skip* that writes a skipped run, so the item never publishes), and where it
goes, since the right column holds one thing (principle 13).**

### 39. A claim covers every post the stand-in names

**Raised in [0247](./decisions/0247-a-stand-in-is-claimed-by-ask-and-agree.md).** A claim moves every
post that names the stand-in to the contributor's identity. A feed that printed *Jane Doe* for two
different people, or for a desk that Jane only sometimes wrote, gives the contributor a choice between
claiming posts they didn't write and claiming none. **Decide whether a claim can name a subset of
posts (by version, which makes it a per-post record), or whether the owner splits the stand-in first
and asks for each part.** The first version claims the whole stand-in ([0348](./decisions/0348-a-claim-is-answered-in-the-app-and-moves-no-entry.md)):
the claim page lists the posts before **Agree**, and either side can end the claim.

### 40. What to call a stand-in

**Raised in [0246](./decisions/0246-a-contributor-without-an-identity-gets-a-stand-in.md).**
*Stand-in* is a working name, used in the picker (**New stand-in**), the Identities page and the
Save confirm. Readers never see it: they see *byline kept by {publication}*. **Decide the
author-facing word before stand-ins ship.** It names a record the owner keeps for someone else, so
it shouldn't read as a placeholder the reader is meant to ignore, or as the contributor's own identity.

**Decided in [0348](./decisions/0348-a-claim-is-answered-in-the-app-and-moves-no-entry.md): authors see *kept byline*.** Code, schemas and the decision
records keep *stand-in*.

## Smaller, but decided by default if ignored

### 2b. Publication-page editing tools are unspecified — not blocking premium

**Raised in study 11 §09, §14.**

[0057](./decisions/0057-premium-restyles-this-page.md) is still the contract when that surface is
drawn. It is not what premium ships first. The first premium surface is the RSS → schema map
([0089](./decisions/0089-compose-elsewhere-rss-is-premium.md)). When theme tools are drawn, write
them against the table in study 11 §09, not against Ghost's theme editor or Substack's homepage
menu.

### 22. Offer spam on open titles

**Raised in review of study 21.** [0137](./decisions/0137-inclusion-verbs-and-runs.md) stops the same
piece being offered to the same title twice. It does not stop one person sending many pieces. A quiet
*Stop taking offers from {name}* in the Review guest is the likely shape. It is a host row, not a
record, and it must not become a public blocklist. Also still open: whether an owner can reorder staff
([0133](./decisions/0133-staff-is-asked.md)), and whether the nav counts in
[0138](./decisions/0138-inclusion-at-scale.md) pass principle 14.

### 12. Deleting an attested identity and deleting a live publication each need their own warning

**Raised in studies 02 §05 and 04 §09.** The shared trash copy covers posts. For an identity, the
attestation is permanent and the handle stays claimed, so the action removes your ability to sign with
the name while leaving the public record standing. For a publication, the address stops resolving for
anyone who bookmarked it while every sealed post inside it remains permanently reachable. Both
outcomes are specific and surprising and neither is covered by the generic sentence.

**Copy shipped, but it can't be recorded as written.** The *Move to trash* item now carries a
consequence line:

- publication and portfolio (`PublicationEditPage.tsx`, `PortfolioEditPage.tsx`): *This address
  stops resolving here. Its posts stay on the permanent record.*
- identity (`IdentityPage.tsx`): *Removes this name from this device. The public record stands.*

The publication line is not true. Move to trash adds the item to a local trash list
(`helpers/trash.ts`); nothing is revoked, so the public page keeps resolving. Since 0081 and 0085,
only **Unpublish** takes an address off the host, and Unpublish is not wired yet (question 6). The
premise above, from study 04, predates both. Two warnings are now needed:

- one for trash, which affects this device only;
- one for Unpublish, which takes the address off the host while the posts stay on the record.

The identity line is accurate for trash, but it does not say that the handle stays claimed.

### 13. Portable handle on Identity (ENS / domain)

**Raised in study 09 §10, study 12 §06, §12. Local slug closed by
[0084](./decisions/0084-identity-url-slug-trunc.md). The `/@` path taken by host handles
([0281](./decisions/0281-a-handle-is-a-short-address-the-account-holds.md)).**

The host URL is `/identities/{slug}-{trunc}`, and a Premium account may hold a host handle at
`/@{handle}`. What is still open is a **portable** handle: an ENS name or custom domain a person can
carry between products and nobody can counterfeit, which study 03 ranked as the cheapest honest
identifier and Bluesky shipped as a custom-domain handle. It now needs its own form, since `/@` is
host handles, and a rule for how the two meet when a person has both. Until it exists, do not draw a
handle under the name; host handles stay out of the head too (0281). **A resolution dependency and a schema/product cost, not a blocker.**

Two candidate answers, not decided:

**Host handles as ENS subnames.** permapress-api runs an offchain resolver (ENSIP-10, CCIP-read)
for a parent name such as `permapress.eth`, answering from the handles table: `kaxline.permapress.eth`
resolves to the holder's wallet, with `url` set to `permapress.xyz/@kaxline`. The table stays the
source of truth and nothing is sealed (0281). No-transfer
([0283](./decisions/0283-a-handle-is-never-given-to-another-account.md)), the year a retired handle
keeps resolving ([0284](./decisions/0284-a-retired-handle-keeps-its-page-for-a-year.md)) and the
superuser delete ([0306](./decisions/0306-a-superuser-can-delete-a-handle.md)) hold, because the host
controls the resolver. It costs no gas per handle. This makes host handles readable outside
PermaPress but not portable: they still end with the host. Onchain wrapped subnames with
`PARENT_CANNOT_CONTROL` and `CANNOT_TRANSFER` burned would outlive the host and still refuse
transfer, but would end 0284's retire and 0306's delete, so they need their own record.

**Names a person owns, at `/@{name}`.** 0283 allows only `a–z`, `0–9` and `-` in a host handle, so
a name with a dot can never collide with one: `/@kaxline.eth` and `/@kaxline.com` can share the `/@`
path without a new prefix. It is checked both ways: the name resolves to the wallet behind the
identity (ENS `addr`, or a DNS TXT record for a domain), and the identity or the wallet's ENS
primary name names it back. The identity is attested by the managed account while a name usually
points at the person's own wallet, so the check needs that link. ENS is read from mainnet (or an L2
through CCIP-read), a resolution dependency separate from the attesting chain. A verified pointer
fits [0049](./decisions/0049-pull-revalidation.md) like the slug-trunc pointer. ArNS names have
no dot form, so they would need a notation such as `/@ar:kaxline` and a change to 0283's shape.

Either way, what is still to decide is whether a name the person owns, checked both ways, may be
drawn under the name in the head where 0281 keeps host handles out, and whether it may be seal
blue (principle 08).

### 15. Assemble as Auto-map default

**Raised in study 19 §12. Closed for v1 by
[0125](./decisions/0125-derive-assemble-are-transforms.md) / [0127](./decisions/0127-assemble-writes-named-blocks.md):**
Auto-map does not default html to assemble.

What remains open is the heuristic that would make it safe: assemble when the chosen
html source looks like a body fragment, leave extracts as html. A leading `<h1>`
matching title is a start, not a finish. Until that rule exists, authors turn
assemble on.

### 16. Byline chips are a later increment of one block

**Raised in study 19 §07. Closed for v1 by
[0127](./decisions/0127-assemble-writes-named-blocks.md):** the product writes
`Name · 12 March 2026`. No octagon. No “Published.”

What remains open is a chip field scoped to the byline block — insert from mapped
properties, not a free expression. A general HTML textarea with `{title}` is still
refused.

### 18. Paymaster balance and Donate

**Raised in study 22 §11. Parked 2026-12-28.** No community wallet exists and none is being built,
so the cost panel names no payer
([0353](./decisions/0353-covered-does-not-say-who-pays.md)) and shows neither a balance nor Donate.

This reopens if a shared wallet that pays for publishing is built and covers the accounts PermaPress
publishes from. Both stay refused until the product can observe the number and perform the transfer
(principles 14 and 15). A wallet that releases donations in fixed amounts has two numbers, what it
holds and what it can spend now, and the panel would need both. When they ship they live in this
panel, not a new slot. The address becomes a checkable link (principle 08), not a hover `0x`. Write a
record before drawing either.

### 26. A share link for an unpublished post

**Raised in [0179](./decisions/0179-post-preview-is-a-guest.md).** Preview is local to the author.
Ghost's answer, a host URL that renders a draft for anyone who has the link, needs a host endpoint
and an unlisted, unauthenticated render of words that are not published. That is the first
PermaPress page that is neither a record nor the app. **Decide whether authors need to send a draft
to an editor before Publish, and if so, whether the link expires, and what it says about itself.**

### 27. A link-card view in Preview

**Raised in [0179](./decisions/0179-post-preview-is-a-guest.md).** Ghost and Substack preview the
social card next to the page. Preview has one view, because the host's Open Graph image and
description are not decided and a single tab would be a heading (principle 07). **Decide the post's
Open Graph image (feature, generated, or none) first; a Card view follows from that.**

### 33. First-run copy that depends on facts nobody has confirmed

**Raised in review of the onboarding click-through ([0191](./decisions/0191-first-run-is-a-start-modal.md)–[0195](./decisions/0195-publish-signed-out-opens-sign-in.md)).**
Why sign-in names Seed Protocol is answered by [0297](./decisions/0297-sign-in-names-seed.md).

- **Is publishing covered during the beta?** If so, card 3 and the publish note should say
  *Covered* ([0130](./decisions/0130-covered-still-names-the-dollars.md)) instead of *a few cents*.
- **Custody.** The copy avoids saying PermaPress never holds the author’s key. Say it only once
  someone has confirmed it for the thirdweb in-app wallet.
- **Per device or per account.** Start and note state is per device. There is no server profile.

### 34. May readers open a portfolio's saved copies?

**Raised in review of the portfolio proposal ([0199](./decisions/0199-every-clip-keeps-a-dated-copy.md)).**

A legal question, not a design one: may the author's public page show the full text of an article
another outlet published? Until someone with standing answers, readers see *Copy saved {date}* and
only the author can open the copy. The options:

- **Public.** Strongest against link rot; the most exposure.
- **Author only, with a public fact that a copy exists** (shipping first).
- **Public only for work the author marks as theirs to republish** (rights reverted, own site,
  freelance terms that allow it).

Images, PDFs and audio the author uploads are not part of the question.

### 35. Byline search: v1 or premium, once or following

**Raised in review of the portfolio click-through ([0197](./decisions/0197-portfolio-work-is-added-from-one-field.md)).
Closed for v1 by [0207](./decisions/0207-byline-search-is-not-in-v1.md):** byline search does not
ship in v1, once or following.

What remains open is following a byline. Authory follows a byline and imports new pieces as they
appear, which is close to the feed map, the first premium surface
([0089](./decisions/0089-compose-elsewhere-rss-is-premium.md), principle 55). It sits there as a
premium idea; whether it ships, and in which tier, is undecided.


### 37. What does the author see when sync brings a newer published value they've edited over?

**Raised by the Seed SDK release after 0.7.7 (not yet out), which records these conflicts.**

When sync brings a newer published value for a property the author has edited locally and not yet
published, the SDK keeps the local edit as the value and records a conflict (`property.conflict`,
`item.conflicts()`): the base, remote and local values and the remote attestation's uid. The
author settles it by keeping the edit or taking the synced value; a new edit also clears it. The
usual cause is the same author publishing from another device. Undecided: whether the edit form
says so at all, where (the field, the Publish slot, Activity), and whether Publish waits until it's
settled. Until then a conflict is invisible to the author.


### 38. How an author publishes an item already in the feed

**Raised in review of the built feature, 2026-10-24. Deferred to the redesign of the Auto-publish
edit screen.**

[0176](./decisions/0176-earlier-items-are-published-by-hand.md) answers it with *Already in the
feed* after Runs and a Review step: each item opens the Run test preview for that item, with
**Publish** and its estimate. Review exists because a per-row Publish would put many `--press`
fills on one screen and a permanent write one mis-click away, and because the saved map may not
fit an older item. It is a second screen for something an author may do often, and pricing it
(0129) means creating the Post when Review opens, since an item's files are only sized once
downloaded.

The redesign will change the page this sits on, so the flow is reconsidered there, with 0176's
reasons as the constraints. A first version, with everything in 0176 except the estimate, plus
*Open as draft* and *Open page*, was built in both repos but never walked end to end or merged. Its
branches were deleted on 2026-12-27, so building this starts again. Until this is answered, 0149's
*to publish a missed item, the author publishes it by hand* has only Bring-in (0080) behind it.

### 41. May readers open a screenshot of the page a post came from?

**Raised in review of [0256](./decisions/0256-the-original-page-is-the-authors-citation.md).** The
archive work will take a screenshot at publish. For an author's own site that is the author's page;
a mapped feed can point anywhere. This is question 34's legal question at a different size. Until
someone with standing answers, the panel shows no screenshot to readers.

### 44. Encrypted posts: what the author marks private, and what a reader is shown

**Raised in review of [0274](./decisions/0274-the-host-never-decrypts.md).** `@seedprotocol/encryption`
encrypts the properties a schema marks `private`. The study has to decide which of Post's properties
PermaPress marks private (the body and images at least; the title is the hard case, since a title
that is public says what the post is about), who can be a recipient and how an author names one,
and what the host does with an encrypted post: a page of its public properties with a decrypting
island, or a 404 like a revoked post. It must also say which element is the post page's one
session-aware element (principle 28) when it decrypts. 0274's constraints bind every answer. Blocked
on the SDK's key grants, its `envelope` attestation and Query reporting encryption. Since 2026-11-07
the last two belong to the SDK's private publishing work, which took both of
"Change requests: what PermaPress's licence picker needs from `@seedprotocol/licensing`"'s ask 11 requirements: Query reports a
Version's envelope from EAS alone, and decryption ships as a small subpath with no SDK runtime.

### 45. Licences on publications and identities

**Raised in review of [0270](./decisions/0270-a-licence-is-chosen-by-answering-four-questions.md).**
A publication's mark and banner, and an identity's photo and bio, are works too. The licence field
could apply to them as it does to posts, using the same offer. Nobody has asked yet; return to it
when someone wants to reuse a mark or a profile.

### 46. Should a settings-only Publish move a portfolio's *Updated* date?

**Raised in review of [0278](./decisions/0278-a-portfolio-chooses-its-dates-and-earlier-versions.md).**
Changing *Earlier versions* or *Dates under the name* is a Publish, so today it moves *Updated*
under the name, though the work didn't change. The record does say the portfolio was published
then. The other reading is the newest Publish that changed anything but those two settings. Return
to it if an author asks why hiding a date made the page look newer.

### 47. What replaces the seal beside a name?

**Raised in review of [0280](./decisions/0280-the-seal-leaves-the-name-on-public-pages.md).**
Public pages print no seal glyph: not beside a name, and since
[0317](./decisions/0317-a-portfolio-opens-its-history-from-the-head.md) not in the record panel's
heading either. The authoring app still does. A seed mark was explored as the replacement: a kernel, a seed in its pod, a sprout, a striped
sunflower seed and a seed head. None read well at 15px. The seed head with one seed leaving held at
20px and up. Decide whether a replacement returns to public pages at all (in a colophon line rather
than beside the name, say), whether it replaces the seal in the app, and what becomes of `--seal`
and its reserved hue band if it does.

### 49. Handles in plan bundles

**Raised by [0282](./decisions/0282-handles-come-with-premium.md); narrowed by
[0303](./decisions/0303-a-handle-costs-ten-dollars-once.md).**

Higher plans are to include more than one handle claim. The Handles tab's *{used} of {included}*
already takes any number. Downgrades need no rule, since a claimed handle is held for good. Open: the
plans and their claim counts.

### 50. Revisit the licence-offer race

**Accepted for now by [0300](./decisions/0300-a-publish-can-lose-a-licence-race.md); raised by the
SDK's answer in "Reply to the SDK on `@seedprotocol/licensing`".**

A Publish attests a licence offer only when the licence in force differs from the post's (0287), and
it reads that licence through the EAS indexer, which lists attestations late. If another Seed client
signed by the same wallet attests a different offer seconds before a run reads, the run skips its
own offer and the other licence governs the text it seals, for good if that licence is more open.
0300 accepts this, attests no correcting offer, and has the inspector say so once the indexer
catches up. Window rules and correcting offers can't fix it; 0300 says why.

Revisit when any of these happens:

- **The SDK answers "The licence-offer race: can the SDK close it, and would Seed's users weigh in?"**, or
  Seed's users propose an approach there. A chain read that tops up the indexer, or an executor that
  refuses a batch whose licence changed, would shrink or close the window.
- **The inspector's notice is seen** in staging or production.
- **Before the licence field's flag gains `production`.**

The first option to reconsider is an offer on every Publish, the only one that closes the race
without SDK work, at one attestation per Publish.

### 51. Should the licence field follow another client's change?

**Raised in review of [0300](./decisions/0300-a-publish-can-lose-a-licence-race.md).**

Under 0287 the post's own choice wins: when another Seed client changes a post's licence, Details
shows it, and the next PermaPress Publish attests the post's licence again for what it seals. That
reverts a deliberate change made elsewhere, which may be the newer intent. The other reading is
that a licence change seen on the network updates the post's choice, as an edit would. Open: which,
and whether the author is asked. The click-through draws 0287's reading (*Post: Changed elsewhere*).

### 52. Should an Auto-published archive print its feature image by reference?

**Raised by [0292](./decisions/0292-feature-is-a-property-reference.md).**

A Post's archive prints its feature image as `seed:property/featureImage`, which Seed resolves at
Publish to the image's own Arweave upload. The Auto-publish archive still prints the feed's URL
(`derive_assemble.py` in permapress-api, `feedMapDeriveAssemble.ts` for the sample), so a sealed
record depends on a file the publisher can move or delete, against principle 25. The run already
maps the image onto `Post.featureImage`, an Image property it uploads, so the placeholder looks
usable there too. Open: whether to switch to it, and what the archive prints when that upload fails
or the feed's image is gone by the time the run reads it.

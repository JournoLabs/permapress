# Schema and read-path gaps

Fields the design needs that the data model doesn't have, and reads the renderer needs that no read
path provides. This is the file that turns the design work into sequenced engineering: **several
decisions already accepted cannot ship until something here does.**

Distinct from [`open-questions.md`](./open-questions.md), which holds things nobody has decided. These
are decided; they're just not possible yet.

---

## Closed for the public web tier (do not re-open)

| Gap | Closed by |
| --- | --- |
| `slug` on Publication, Post, Identity | Schema + [0083](./decisions/0083-slug-and-uid-trunc.md), [0084](./decisions/0084-identity-url-slug-trunc.md) |
| Head version uid + revocation, server-readable | [0082](./decisions/0082-public-reads-via-query.md) (`SeedRecord.versionUid`; revoked → `null` / [0081](./decisions/0081-revoked-is-host-404.md)) |
| Identity head from EAS | [0082](./decisions/0082-public-reads-via-query.md) `getSeed` |
| Bare directory / listing infrastructure | [0082](./decisions/0082-public-reads-via-query.md) `queryBySchema` — **filters below remain** |
| `accent` on Publication, Identity and Portfolio | [0087](./decisions/0087-accent-derived-from-seed-uid.md), [0216](./decisions/0216-colour-comes-from-the-uid.md) — derived from the seed uid by default; [0215](./decisions/0215-a-publication-picks-a-colour-family.md), 0216 — schema v5, optional text holding a family name or `uid`. Absent or unknown draws the default |
| `coverImage` on network identities | [0186](./decisions/0186-a-banner-comes-from-the-seed.md) — the banner comes from the seed, not the feed |
| `bannerStyle` on Identity, Publication and Portfolio | Schema v4, optional text next to `coverImage`; [0203](./decisions/0203-an-empty-banner-is-drawn-from-the-seed.md), [0204](./decisions/0204-banner-styles-differ-by-kind.md), [0212](./decisions/0212-portfolio-banner-styles.md). No schema enum: absent, unknown or another kind's value renders `tint` |
| `coverFocal` on Identity, Publication and Portfolio | Schema v8, optional text `x y scale` next to `coverImage`; [0072](./decisions/0072-banner-keeps-source-and-focal-point.md), [0279](./decisions/0279-cover-focal-is-sealed-text.md). Absent or unreadable is the centre at 1 |
| `canonicalHome` on Publication | Schema v9, optional text; [0334](./decisions/0334-a-publication-names-its-posts-home.md). `source` makes each post's `importUrl` its canonical; absent or anything else keeps the PermaPress page |

---

## Still blocking display or the record panel

### The version list

**Needed by** [0094](./decisions/0094-record-is-asked-for.md) (was [0045](./decisions/0045-the-colophon.md)) · **Raised in** study 10 §12

`@seedprotocol/query` returns the latest `versionUid` on `SeedRecord`. The record panel’s earlier-versions
rows and every historical `/v/{uid}` index still need the full version list (dates, prior uids).

**The read path exists now; the host doesn't use it.** Query `0.7.13` (pinned by `apps/reader`) takes
`getSeed(uid, { include: 'changelog', changelog: { granularity: 'property' } })`, which returns one
entry per property attestation with `at`, `versionUid`, `property`, `attestationUid`,
`previousValue` and `nextValue`. The default `'version'` granularity misses `patch` Publishes, so
[0253](./decisions/0253-a-history-row-is-a-publish.md) uses `'property'`. `siteGetSeed` in
`apps/reader/src/lib/query.ts` doesn't ask for it, `RecordPanel` prints only the head `versionUid`,
and there is no `/v/` route. Closed by 0252, 0253 and 0257 once they ship.

### Clearing an image

**Needed by** [0203](./decisions/0203-an-empty-banner-is-drawn-from-the-seed.md) (*removing the
photograph brings the sealed style back*) · **Handoff** "Change request: a way to clear a property, starting with Image"

**Seed side closed in 0.7.9.** `property.clear()` removes a property's value, and Publish then
attests the EAS type's empty value (a zero `bytes32` for Image) in `patch` and `new_version` mode;
`setValue(null)` and `setValue('')` on an Image clear it too. 0.7.11, the version PermaPress pins,
includes both. **Closed in PermaPress too.** Remove on the manage head (the banner photo, the logo,
the portrait) and in `FormFieldImage` (a portfolio item's image, a post's feature image) calls
`clear()` without `retract`, so the next Publish attests the zero `bytes32` and the public head
draws the sealed style or the initial again.

### An ENS / portable handle on Identity

**Raised in** study 09 §10, study 12 §06 · **Local slug closed by**
[0084](./decisions/0084-identity-url-slug-trunc.md)

See [`open-questions.md`](./open-questions.md) #13. Host URL no longer blocks on this.

### Image credits

**Raised in** study 10

Figure captions and credit lines have no field. A published photograph with no attributable credit is
a problem specific to a product about provenance.

### `wordCount` on Post

**Needed by** [0069](./decisions/0069-public-post-list.md) (a card's reading time, without the body) ·
**Decided in** [0243](./decisions/0243-a-post-seals-its-word-count.md)

A card's *N min read* is counted from the body, so `/posts`, a title's archive and a byline's posts
load every post's `html` from Arweave (148 archives, about 14 MB, on permapress.xyz). 0243 adds
a `number` property, `wordCount`, sealed by the authoring app's `assemblePostArchive` and by
`permapress-api`'s feed-publish sidecar in the same Publish as the `html`. Lists then read
`postHeads()` and hydrate nothing; a card whose post has no count prints no reading time, and no
post is re-published to add one. No Seed SDK change: `Number` attests as a decimal string since
SDK 0.7.5. Not blocking display.

---

## Behaviour the model can't currently express

### Portfolio links

**Needed by** [0197](./decisions/0197-portfolio-work-is-added-from-one-field.md)–[0202](./decisions/0202-an-item-opens-in-one-sheet.md) · **Raised in** Portfolio Phase 1

`Portfolio` exists in `seedSchema.json` (head fields + `links` → Link) and the app can create and
edit the shell. The public page is a stub at `/portfolios/{slug}-{trunc}`. The layout and links
manage are now decided; the model can't hold them. `Link` is `url` and `text`.

| Model | Property | Type | For |
| --- | --- | --- | --- |
| Link | `url`, `title`, `note` | text | `text` splits into the fetched title and the author's note |
| | `kind` | text | `page` · `image` · `video` · `audio` · `document` · `post` (0198) |
| | `outlet`, `role`, `datePublished` | text | The facts line. Role is the author's, never fetched |
| | `image` | image | The saved `og:image` or poster frame (principle 25) |
| | `file` | file | A dropped photo, PDF or audio file; also the copy of a dead page |
| | `html`, `savedAt` | html, text | The saved copy and when it was taken (0199) |
| | `duration`, `width`, `height` | text | Facts for video and audio; image shape for Gallery |
| Section **new** | `name`, `view`, `order`, `links` | text, text, text, list → Link | `view`: `list` · `grid` · `gallery`. `order`: `date` · `manual` (0200) |
| Portfolio | `sections`, `featured` | list → Section, list → Link | Replace the flat `links`, which nothing has published to yet |

A PermaPress post joins a section as a clip of kind `post`, holding a relation to the Post and the
version uid it pins ([0205](./decisions/0205-portfolio-models.md), which supersedes this gap's earlier
Inclusion sentence). The final models are `PortfolioSection` and `PortfolioClip`; the full property
list is in "Spec: Portfolio — sections, clips and saved copies".

**Unverified:** manual order needs Seed list relations to keep their order. If they don't, that is an
ask to the SDK developer, not a workaround here.

### `hasBeenPublished`, at the point the menu renders

**Needed by** [0033](./decisions/0033-deletion-vocabulary.md)

Two destructive labels are state-derived: the same menu position reads *Delete draft* or *Remove from
this device* depending on whether the item has ever been published, because the consequence genuinely
differs. **Getting this wrong is worse than the single wrong label the product has today, because it
would be confidently wrong.**

**Trash reads it; list menus don't need to.** `usePublishPendingDiff` exposes
`isPublishedDisplay` from Seed's `getSeedPublishState`. Trash offers *Delete draft* or *Remove from
this device* from it ([0234](./decisions/0234-trash-deletes-a-draft-and-removes-a-record.md)). List
rows say *Move to trash*, which 0033 keeps for every item.

### `_markedForDeletion` doesn't survive a sync

**Raised in** study 08 §01

Not a missing field — a broken one. *Delete permanently* sets `_markedForDeletion: 1` on the local
row, but the app syncs from EAS when a wallet connects, **so an item deleted this way can come back on
its own.** Any deletion vocabulary is fiction until this is settled.

**Narrower than first written; not yet confirmed fixed.** Seed's `deleteItem` only sets the flag,
and its EAS sync (`saveEasSeedsToDb`) skips rows that already exist, so a plain resync on the same
device keeps the flag. The item comes back wherever the local row is gone: a new device, cleared
storage, or Seed's `removeLocalCopiesForAddresses` purge (`236098a`, not called by PermaPress
today). The flag is local, so there is nothing on EAS for another device to honour. Reproduce
before writing deletion copy that depends on it.

### Inclusion, and what `Post.publication` now means

**Needed by** [0132](./decisions/0132-inclusion-needs-both-sides.md)–[0136](./decisions/0136-render-key-includes-the-publication.md)
(study 21), [0302](./decisions/0302-inclusion-and-staff-are-attestation-pairs.md)

There are no Inclusion or Staff schemas
([0302](./decisions/0302-inclusion-and-staff-are-attestation-pairs.md)). Each is one schema both
sides attest, revocable, with the zero resolver:

| schema | fields | attested by |
| --- | --- | --- |
| Inclusion | `bytes32 publication`, `bytes32 post`, `bytes32 version` | the post’s attester (version zero) and the publication’s attester (the version they read) |
| Staff | `bytes32 publication`, `bytes32 identity` | the identity’s attester and the publication’s attester |

The second half references the first by `refUID`; a later owner half (*Accept this version*)
references the author half. A Staff person half always references an owner half, and a stand-in
has no Staff. Only the newest half on each side counts. Every half sets `recipient` to the attester
of the other side’s seed, so reads can find offers and asks without decoding data; readers don’t
trust it. Revoking a superseded owner half ends the Inclusion (rule 3), so the app never offers it
as tidying up. Hosts need to read live pairs, and unanswered first halves for the owner’s and the
author’s waiting lists:
"Request: Inclusion and Staff schemas, and reads for their pairs". The SDK
agreed to build them (2026-11-23); the schema strings are `bytes32 publication,bytes32 post,bytes32
version` and `bytes32 publication,bytes32 identity`, registered once PermaPress answers.

Until those reads exist, the host honours only the owner’s own posts (same wallet attested both
seeds, relation names the title) and ignores a stranger’s `publication` pointer. The public host
enforces this (`publicationRelationKind` / `homePublication` in `@permapress/imprint`): a stranger’s
pointer, or one whose attester can’t be read, is a `claim`, and the post is served at `/posts/…`.
The public head still prints every name in `Publication.staff` (`publicationPeople` in
`listings.ts`), agreed or not.

`Post.publication` stays a single Relation and now means **home**: only a title the author owns.
It is not a list of memberships. `Publication.staff` stays the owner’s head order; a name in it
prints only with a live Staff pair.

Host rows, not records: answered (post, title) pairs, *not now* notes, and the *taking
submissions* flag.

Who pays for each half is open question 24.

### Stand-ins and claims

**Needed by** [0246](./decisions/0246-a-contributor-without-an-identity-gets-a-stand-in.md),
[0247](./decisions/0247-a-stand-in-is-claimed-by-ask-and-agree.md),
[0293](./decisions/0293-a-claim-answers-an-ask-attestation.md)

`Identity.keptFor`, an optional Relation to Publication, is in schema v10: set when the stand-in is
made and never changed. It counts only when the same attester made both seeds (0132's rule).

Seed 0.8.5 has the Ask and Claim schemas, and reads and writes them
([0293](./decisions/0293-a-claim-answers-an-ask-attestation.md)). The Ask is attested by the
stand-in's attester, refUID the stand-in, with `address key`. The Claim is attested by the
contributor, refUID the Ask (or the stand-in, when the stand-in's attester claims for their own
identity), with `bytes32 identity` and `bytes key_signature`. Both are revocable. Hosts read the live
Claim by stand-in uid with `getClaims` and by identity uid with `claimsByIdentity`. Neither takes a
time, so a version pinned in another title prints today's claim.

There are no host rows: **Not now** is noted nowhere
([0348](./decisions/0348-a-claim-is-answered-in-the-app-and-moves-no-entry.md)).

Who pays the Ask and the Claim is open question 24, as for Inclusion and Staff.

### Per-publication RSS

**Needed by** study 10 §11, study 11 §13

The public tier promises a feed per publication. Today's feeds are network-wide, and `apps/reader` has
no feed route. The public mastheads draw no RSS control; do not add one until this exists.

### Listing filters on top of `queryBySchema`

**Needed by** [0054](./decisions/0054-publication-page-is-a-live-index.md),
[0061](./decisions/0061-public-publication-list.md),
[0062](./decisions/0062-identity-page-is-a-live-index.md),
[0066](./decisions/0066-public-identity-list.md),
[0069](./decisions/0069-public-post-list.md),
[0071](./decisions/0071-more-from-is-three-cards.md) (as amended by [0094](./decisions/0094-record-is-asked-for.md))

Infrastructure is [0082](./decisions/0082-public-reads-via-query.md). Still needed as query helpers or
honest site-side filters:

- sealed posts with a live Inclusion in this publication, plus the owner’s own posts whose `publication` relation names it (archive; [0132](./decisions/0132-inclusion-needs-both-sides.md))
- sealed posts naming this identity as author
- directories: omit empty titles / bylines; sort by **latest child seal**, not seed `timeCreated`
- revoked seeds omitted ([0081](./decisions/0081-revoked-is-host-404.md)) — **done in query**:
  remote reads exclude revoked attestations by default

Prefer extending `@seedprotocol/query` over filtering a huge `queryBySchema` page in `apps/reader`.
`QueryBySchemaOptions` filters by `attesters` and `uidPrefix`, not by a relation such as `publication`.

**Phase 1 (site-side):** `packages/imprint/src/listings.ts` reads a title's archive by its wallet, with
no cap, and keeps the posts in it. Identity pages filter the newest 500 posts by author, and the
directories build rows sorted by latest child seal from the same 500. Until Inclusion exists the
archive is the owner’s own posts only. Replace with query helpers when available.

### Publication seed uid → account claim

**Needed by** [0055](./decisions/0055-claim-fails-open.md) · **Raised in** study 11 §04, §13

Custom layout is a privilege we can only grant to a publication PermaPress can name as a
subscriber's. Billing today is a wallet's Stripe status (`fetchBillingStatus`). It does not know
about publications.

Needs: `publicationSeedUid → { known, premium, theme? }`, fail-open. Without this row, every
publication is the default, which is correct behaviour and also means premium cannot ship.

### Theme overlay store

**Needed by** [0057](./decisions/0057-premium-restyles-this-page.md) · **Raised in** study 11 §09, §13

CSS, layout choice, and uploaded type, keyed by publication seed uid, held by PermaPress, not
written to the seed and not written to Arweave. A lapsed subscription returns the page to Imprint
without sealing a new version. Does not exist. Not what premium ships first
([0089](./decisions/0089-compose-elsewhere-rss-is-premium.md)); do not design it ahead of the feed
map.

### RSS feed map (premium)

**Needed by** [0089](./decisions/0089-compose-elsewhere-rss-is-premium.md) · **UI** [0109](./decisions/0109-feed-map-is-a-paper-tool.md), [0110](./decisions/0110-feed-map-publication-is-a-name.md), [0111](./decisions/0111-feed-map-pairing-is-chromatic.md), [0112](./decisions/0112-feed-map-pair-is-the-outline.md), [0113](./decisions/0113-feed-map-resolve-is-a-source.md) (study 17)

Premium’s first surface: a publication may have many RSS pipelines. Each pipeline maps XML
fields onto the Post schema so a new item becomes a sealed post
([0128](./decisions/0128-pipeline-id-is-django.md)). `Publication.slug` / the address field is the
public path on the host ([0075](./decisions/0075-address-is-public-path.md)), not a feed URL. The
page is drawn. A name-only publication is created on that page; Save / Turn on publish it there
([0122](./decisions/0122-feed-map-publishes-the-title.md)).

Needs, held by PermaPress unless a later record says otherwise, keyed by **Django pipeline id**
(publication seed uid is a field on the row — ingest placement, not the map’s identity):

- feed URL
- field map (RSS XML path → Post property, plus `FieldMapping.resolve: 'extract' | 'file'`
  on the origin source id from [0114](./decisions/0114-feed-map-resolve-is-field-mapping-resolve.md);
  legacy `resolve:{rssSourceId}:job` sourceIds normalize on read; host-owned
  `resolve: 'derive' | 'assemble'` with optional `derive` / `assemble` objects from
  [0125](./decisions/0125-derive-assemble-are-transforms.md) — Seed may adopt)
- enough state to know which items have already started a run
- a server resolve endpoint for the sample item (class + extract HTML or media proxy) — **shipped**
  (`POST /api/auto-publish/resolve`)
- the same resolve on each pipeline item (not the SPA) — **shipped** (`apply_resolve_mappings`);
  derive / assemble must call the same host helper before Turn on seals those bytes
  ([0126](./decisions/0126-slug-is-source-else-from-title.md),
  [0127](./decisions/0127-assemble-writes-named-blocks.md)) — **shipped** (`permapress-api`
  `3c24c88`, `auto_publish/derive_assemble.py`); an item missing a required field is held, and
  `POST …/runs/:runId/retry` tries it again
- wallet pipeline list — **shipped** (`GET /api/auto-publish/pipelines`); SPA list at `/auto-publish`, saved map
  at `/auto-publish/:pipelineId`, unsaved at `/auto-publish/new` and `/auto-publish/draft/:draftId` ([0128](./decisions/0128-pipeline-id-is-django.md))
- `publishWhen` — Mail-style all/any If sentences on the pipeline row, not inside
  `mappingDocument` ([0140](./decisions/0140-when-is-a-mail-sentence.md)). Ingest skips
  before `item_key`. A miss writes no run.
- the chain — **shipped**: pipelines and grants are scoped to a chain id, and staging and
  production grants sit side by side ([0173](./decisions/0173-auto-publish-grants-are-per-environment.md))

`Post.audio` / `Post.video` and the matching map targets are shipped (see below).
`featureImage` and `html` already existed. Assemble treats `summary` as the only dek
([0127](./decisions/0127-assemble-writes-named-blocks.md)). A feed with both a short
`description` and a longer `itunes:summary` that should both live in the archive is a
schema gap — not a fourth block on the stack.

Not written to Arweave. A lapsed subscription must stop new automatic seals without claiming
already-sealed posts are gone ([0085](./decisions/0085-publish-unpublish.md)). Whether the feed
URL is *also* sealed on the publication record is undecided; the map itself is operational
config, like the theme overlay.

### Kind and language on Post

**Needed by** [0265](./decisions/0265-the-host-head-carries-linked-data-from-the-record.md) · **Raised in** the *Record options* report

The host head can't name a post's kind (`NewsArticle`, `OpinionNewsArticle`, `ScholarlyArticle`)
or its language, and `<html lang>` is `en` on every page. Post needs `genre` (a schema.org type
name) and `inLanguage` (a BCP 47 tag), with defaults on Publication copied onto the Post at
Publish. Add both in one schema version, in the app and in `feed-publish`. While bags still list
every defined property, adding them changes a rebuilt bag's hash
("Reply to the SDK on archive Phase 2", item 2).

Licence left this entry on 2026-11-06. It is not a property: it is a `licenseOffer` attestation
beside the Seed ([0272](./decisions/0272-a-licence-is-an-offer-attested-with-the-version.md)). What
the read path needs for it is in "Change requests: what PermaPress's licence picker needs from `@seedprotocol/licensing`".

### A publication's default licence

**Needed by** [0271](./decisions/0271-the-publication-holds-the-default-licence.md)

The default is the one licence value that lives on a model, because Auto-publish reads it when no
author is present. Publication needs a `defaultLicense` holding an SPDX id, empty meaning All rights
reserved. It is copied, never inherited at read time: the post's offer is the fact. The SDK
accepted this property on 2026-11-07, holding an SPDX id and not a URL. Publish gets the
`termsHash` from the catalogue ([0287](./decisions/0287-a-licence-offer-governs-from-its-content-time.md)).

### `audio` and `video` on Post

**Needed by** [0113](./decisions/0113-feed-map-resolve-is-a-source.md) · **Shipped**

`Post.audio` and `Post.video` are `file` properties on the Post model
([`packages/app/seedSchema.json`](../../packages/app/seedSchema.json)). The feed map draws those
targets and injects matching `file` sources the same day. Fetch-and-store (data URL in the
pipeline bag), not a remote URL — that remains `importUrl`.

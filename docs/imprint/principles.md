# Imprint principles

The rules. If a screen violates one of these it is not an Imprint screen, whatever colours it uses.
They bind the authoring app and every page that shows someone's records. Marketing pages are not
Imprint screens and none of these bind them (53).

Each rule links to the decision record that settled it and names the study that argued it. **This file
is the source of truth.** Where a study disagrees with this file, this file wins and the study is stale.

Harvested from the law statements across studies 01–19 plus study 05 §09's rule list, then
deduplicated. Two laws were the same rule stated twice in different documents — *"state a fact when
there's nothing to do"* appears in both studies 04 and 05, and the blue rule in both 05 and 10.

---

## Structure and layout

**01 — Media may change a row's height. It may never change where the text starts or how wide the text
runs.**
Applies to documents as well as rows: an article with a feature image and one without are the same page
until 400px down. The compositor owns that opening; leading title / dek / feature twins inside `html`
are dropped when typesetting the public host or reader
([0093](./decisions/0093-compositor-owns-the-head.md)). Ingest and extract do not strip them from the
stored field ([0119](./decisions/0119-html-is-archival-at-ingest.md)).
`S01 §03, S10 §05` · [`0002`](./decisions/0002-locked-slot-true-fallback.md),
[`0043`](./decisions/README.md),
[`0093`](./decisions/0093-compositor-owns-the-head.md),
[`0119`](./decisions/0119-html-is-archival-at-ingest.md)

**02 — The slot is always present and always the same size. When there's no photograph it shows a
different true thing, never a fabricated one.**
At 40px that true thing is the publication mark or two initials. At banner size it is the owner's
accent, drawn in a style the owner seals (principle 18).
`S01 §02, S09 §02; review` · [`0002`](./decisions/0002-locked-slot-true-fallback.md),
[`0203`](./decisions/0203-an-empty-banner-is-drawn-from-the-seed.md)

**03 — Circles sign, squares contain.**
Identities are circles. Publications and media are squares at a radius of 1:4 of their size. The shape
carries the meaning, so it is never a prop you pass.
`S02 §01, S05 §05` · [`0004`](./decisions/README.md)

**04 — Radius carries meaning, not taste.**
Pills are pressed. Circles sign. Squares contain. 16px is media. Zero is structure.
`S05 §05` · [`0020`](./decisions/README.md)

**05 — Chrome is the frame, not the picture. On a published page it earns one hairline and no
colour. In the authoring app it may carry a tool treatment.**
No dark rail, no shadows on structure, no full-width accent rail. If two hairlines are within 4px of
each other, one of them is wrong. Wash, `--press`, and a publication accent on the current workspace
context are legal in the SPA; they are not legal on a page that holds someone's journalism.
`S06 §01, §03; review` · [`0023`](./decisions/README.md), [`0024`](./decisions/README.md),
[`0088`](./decisions/0088-authoring-app-is-a-tool.md)

**06 — The reading surface is the one surface in a publishing product you may never tint. If a page
holds someone's journalism, it is paper.**
Through the last sentence. The host footer is chrome (one hairline), not a tinted band. The record,
when asked for, is a paper panel — not a wash after the prose.
`S06 §06, S10 §07; review` · [`0026`](./decisions/README.md),
[`0094`](./decisions/0094-record-is-asked-for.md)

**07 — A tab strip with one real tab in it is a heading with extra clicks.**
Sections on a page are a label with a rule through it. A published page never tabs. An authoring
surface may tab between two or more real lists ([0201](./decisions/0201-manage-shows-one-section-at-a-time.md)): portfolio
manage and Settings ([0286](./decisions/0286-settings-shows-one-section-at-a-time.md)).
`S09 §06` · [`0038`](./decisions/README.md),
[`0286`](./decisions/0286-settings-shows-one-section-at-a-time.md)

---

## Colour

**08 — Blue means exactly one thing: there is a record of this and you can check it yourself. Nothing
else may be blue.**
Not links — *including links in running prose*. Not primary buttons. Not selection. Not draft state.
Not focus. A focused draft is not a record.
`S05 §03, S10 §06; review` · [`0008`](./decisions/0008-seal-blue-0f6fde.md),
[`0044`](./decisions/README.md),
[`0100`](./decisions/0100-focus-is-ink-not-seal.md),
[`0155`](./decisions/0155-no-explorer-no-seal-link.md) (no explorer, no link)

**09 — Reserved hue bands: 190–225 for the seal, 275–310 for `--press`. Nothing else may enter
either band.**
The publication palette skips both; generated avatar hues wrap around them rather than clamping to
the edges. Without this rule a title mark or a name-derived avatar lands next to the seal or the
verb in a muted version of the same colour and the signal stops working.
**These are CSS/HSL hue angles, not OKLCH** — `--seal` is 212.2 in HSL and 256.8 in OKLCH, so an
audit run in the wrong space will clear a colour that collides and flag the seal itself
([0103](./decisions/0103-record-colour-is-the-seal.md)).
`S04 §02; review` · [`0011`](./decisions/0011-reserve-hue-band.md),
[`0090`](./decisions/0090-press-is-fuchsia.md),
[`0103`](./decisions/0103-record-colour-is-the-seal.md)

**10 — Red means no copy of this exists anywhere else.**
In a product about permanence that is rarer than you'd think, which is exactly why it works. And it
never travels alone: the verb carries the meaning, the dialog states the consequence, and colour is
never the only marker.
`S08 §03, §04` · [`0032`](./decisions/0032-danger-b3261e.md),
[`0034`](./decisions/README.md)

**11 — Ink tokens are named by weight and only ever colour text. Surface tokens are named by what they
are and never colour text.**
If you need a token that does both, you've found a component that should be using two.
`S05 §02` · [`0017`](./decisions/README.md)

**12 — There is no publish green, no warning yellow and no link colour.**
No state in the product is a warning. Prose links stay ink. Primary actions in the authoring app may
use `--press`; they may not use `--seal`, `#00BA7C`, or a warning yellow. A screen carries at most
one `--press` fill — the page’s verb. Persistent chrome (Connect) is ink and hairline. Add a
success-green or a warning-yellow state language and you are no longer using this theme. The one
exception is status indicators (a connection dot, a sync or publish icon): they use `--ok` and
`--fail`, and still carry their state in words
([0240](./decisions/0240-status-has-its-own-green-and-red.md)).
`S01 §01, S05 §08; review` · [`0001`](./decisions/README.md),
[`0088`](./decisions/0088-authoring-app-is-a-tool.md),
[`0092`](./decisions/0092-connect-is-chrome-not-press.md)

**51 — Imprint is specified against paper. Dark is a future study, not a constraint on this one.**
The shipping app is light. Contrast is audited against `#FFFFFF` only. A dark theme, when it happens,
inverts the whole surface at once against a new audit — it is not a filter, and it is not a live
worry while drawing lists and forms. The initializing screen is paper with the tool
([0107](./decisions/0107-initializing-is-paper.md)).
`S16 §10` · [`0078`](./decisions/0078-imprint-ships-light.md),
[`0107`](./decisions/0107-initializing-is-paper.md)

---

## Honesty

**13 — State a fact when there's nothing to do. Offer the action when there is. Never render a label
whose only content is a problem.**
The right-hand column of a row is a fact *or* a button, never a badge and a button.
`S04 §05, S05 §07` · [`0013`](./decisions/README.md)

**14 — Never display a number the product cannot observe.**
Local counts are observable and permitted, but a count earns its place only if it changes what you'd
do. Reading time is computed from the body, so it is legal.
`S05 §09, S10 §08` · [`0047`](./decisions/README.md)

**15 — Never offer an action the product cannot perform.**
A control that can't work is worse than an absent one, because the reader blames the writer. This is
what rules out email capture and paywalls on a published page.
`S10 §08` · [`0047`](./decisions/README.md)

**16 — Attestation isn't a workflow state. It's a property of the name, so it belongs against the
name.**
An attestation is not an approval — it's a record, and the whole point is that you don't have to trust
anyone about it. Which is why the mark is a seal and not a check. This holds in the authoring app. Every
name a public page prints is attested, so there the seal is not printed beside it and the record
panel carries the attestation.
`S02 §02, S03 §02` · [`0005`](./decisions/README.md),
[`0006`](./decisions/0006-seal-not-check.md),
[`0280`](./decisions/0280-the-seal-leaves-the-name-on-public-pages.md) (public pages)

**17 — Never draw the seal below 15px, and never in any colour but `--seal`.**
An octagon at 12px loses its facets and rounds toward the check mark the shape exists to avoid.
`S03 §04` · [`0009`](./decisions/README.md)

**18 — A banner is the largest thing on the page. When there is no photograph, draw it only from what
the page already prints.**
The owner's accent, the mark's initial, the seed uid. Never a wallet address, never a picture the
record doesn't contain. A wash that reads as a failed load is not neutral either.
`S09 §01; review` · [`0203`](./decisions/0203-an-empty-banner-is-drawn-from-the-seed.md)
(supersedes [`0036`](./decisions/README.md))

**19 — Publish and Unpublish are the author-facing verbs. Sealed is the internal name for an
attested version.**
Unpublish takes the page off the host and out of Seed clients by default. It does not claim the
bytes are gone. The confirm states the asterisk once. *Move to trash*, *Delete draft*, and
*Remove from this device* still name those other actions.
`S08 §01, §02; review` · [`0033`](./decisions/0033-deletion-vocabulary.md),
[`0085`](./decisions/0085-publish-unpublish.md),
[`0160`](./decisions/0160-sealed-leaves-the-copy.md)

**20 — Undo beats confirm.**
A confirmation dialog is for the one action that cannot be walked back. Everything else gets a toast
with an undo.
`S08 §05; review` · [`0035`](./decisions/README.md),
[`0137`](./decisions/0137-inclusion-verbs-and-runs.md),
[`0158`](./decisions/0158-delete-auto-publish-is-a-delayed-commit.md),
[`0159`](./decisions/0159-a-toast-reports-what-you-just-did.md) (the toast)

**21 — Everything on an identity is public the moment you attest it.**
There is no private half, and no reason for editing to happen on a second page. Edits made since the
last Publish are not public yet, and Preview shows them as a stranger will get them
([0188](./decisions/0188-manage-pages-offer-preview.md)).
`S09 §07` · [`0039`](./decisions/README.md), [`0188`](./decisions/0188-manage-pages-offer-preview.md)

**41 — The product does not choose what a banner shows.**
The source is kept. A focal point is persisted. The author adjusts the photograph in the live slot.
A centre crop the author cannot touch is the product deciding the largest thing on the page. The
banner is edited on the head itself ([0214](./decisions/0214-manage-draws-the-public-head.md)). Without
a photograph, a record's colour is its uid's or a family its owner picks, and the uid sets the shade
([0215](./decisions/0215-a-publication-picks-a-colour-family.md),
[0216](./decisions/0216-colour-comes-from-the-uid.md)). A name is never hashed for colour.
`Review` · [`0072`](./decisions/0072-banner-keeps-source-and-focal-point.md),
[`0279`](./decisions/0279-cover-focal-is-sealed-text.md),
[`0214`](./decisions/0214-manage-draws-the-public-head.md),
[`0215`](./decisions/0215-a-publication-picks-a-colour-family.md)

**42 — The page is the form. A second layout for editing is a second page, and the two will drift.**
Extends 21 to publication manage. `/edit` routes for those surfaces go. On manage the head is the
reader's head, drawn from the fields, and the banner and the mark are edited on it
([0214](./decisions/0214-manage-draws-the-public-head.md)). Preview is not a second layout. It is the
host's page, read-only, in 0179's guest ([0188](./decisions/0188-manage-pages-offer-preview.md)).
Portfolio manage keeps one exception: under the head the page is the work, and the portfolio's text
fields are a Details guest ([0208](./decisions/0208-portfolio-details-is-a-guest.md)).
`S14 §02` · [`0073`](./decisions/0073-page-is-the-form.md), [`0188`](./decisions/0188-manage-pages-offer-preview.md),
[`0208`](./decisions/0208-portfolio-details-is-a-guest.md), [`0214`](./decisions/0214-manage-draws-the-public-head.md)

**43 — An editable value is a hairline on `--field`, not a well. Focus thickens the line to `--ink`.
There is no Save control on a record field.**
`S14 §05; review` · [`0074`](./decisions/0074-editable-hairline-not-well.md),
[`0099`](./decisions/0099-field-hairline-is-field.md),
[`0100`](./decisions/0100-focus-is-ink-not-seal.md)

**44 — The address field writes the path the public page will live at. It is not a website, and it
is not a uid the author has to type.**
`S14 §09` · [`0075`](./decisions/0075-address-is-public-path.md)

**89 — A handle is an address the account holds. It is never the record.**
`permapress.xyz/@{handle}` opens one of the account's own pages. It is never sealed, never the
canonical address, never printed in the public head and never blue. It is never given to another
account. Only a Django superuser can delete one, for a row that shouldn't exist.
`Review` · [`0281`](./decisions/0281-a-handle-is-a-short-address-the-account-holds.md),
[`0283`](./decisions/0283-a-handle-is-never-given-to-another-account.md),
[`0306`](./decisions/0306-a-superuser-can-delete-a-handle.md)

**45 — Publish is the only commit of a snapshot the author is sealing by hand.**
It is a pill in the head action slot — `--press`. It starts
the process; it is not the process. A mapped feed's commit is the pipeline, not a button per item.
`S14 §12; review` · [`0076`](./decisions/0076-publish-is-the-only-commit.md),
[`0088`](./decisions/0088-authoring-app-is-a-tool.md),
[`0089`](./decisions/0089-compose-elsewhere-rss-is-premium.md)

**46 — Publish starts a run of a snapshot. The run occupies the slot Publish just left. Three steps:
Preparing, Uploading, Attesting. History is Runs — not mixed with EAS sync Activity.**
Edits after the press are the next record. Where the page can't go on until the run ends, as on
the feed map, the confirm that started it stays open and shows the run and its result; Hide hands
it to the slot ([0242](./decisions/0242-a-confirm-the-page-waits-on-shows-its-run.md)). More is a 32px overflow that opens a menu, never a
panel; Runs is asked for by name ([0097](./decisions/0097-more-opens-a-menu.md)). On the post
editor the canvas is the document; Details is a second named guest
([0098](./decisions/0098-post-details-is-a-guest.md)). Preview is a third: the public page at
Desktop, Tablet and Phone widths, with no seal and no Published dateline
([0179](./decisions/0179-post-preview-is-a-guest.md)). Once there is a page, *View page ↗* opens it:
the address in the editor's head fact, an item in More, the right column of a Published run. Ink,
and never drawn when there is no page ([0182](./decisions/0182-view-page-goes-to-the-live-page.md)).
A recent page is offered once the host serves it, after *Waiting for the page…*
([0290](./decisions/0290-view-page-waits-for-the-host.md)).
`S15; review` · [`0077`](./decisions/0077-publish-starts-a-run.md), [`0242`](./decisions/0242-a-confirm-the-page-waits-on-shows-its-run.md), [`0179`](./decisions/0179-post-preview-is-a-guest.md),
[`0182`](./decisions/0182-view-page-goes-to-the-live-page.md),
[`0290`](./decisions/0290-view-page-waits-for-the-host.md),
[`0097`](./decisions/0097-more-opens-a-menu.md),
[`0098`](./decisions/0098-post-details-is-a-guest.md)

**47 — An empty workspace list is the list with nothing in it. It states a fact, then offers the
actions of unequal weight the page actually has.**
It is never a row of equal cards, and never a dashed island at media radius. Structure is radius zero.
`S16 §03, §12` · [`0079`](./decisions/0079-empty-posts-list.md),
[`0164`](./decisions/0164-loading-never-replaces-content.md) (empty only once nothing is arriving; loading never replaces rows)

**48 — Ingest is the product. Write is a cleanup path. They are never three equal cards.**
On an empty posts list, bring-in and the feed map outrank *New post*. Composing from scratch is not
the centre. Empty-list anatomy is still 47: a fact, then unequal actions, no chooser cards.
`S16 §02, §03; review` · [`0079`](./decisions/0079-empty-posts-list.md),
[`0089`](./decisions/0089-compose-elsewhere-rss-is-premium.md)

**49 — Bring-in is one flow with two sources. The URL field is the form. A local HTML file is a
sentence under it.**
Ghost zips, Word documents and PDFs are not offered. A source the machine cannot read is omitted
until it can, never drawn as a working control in the meantime.
`S16 §05` · [`0080`](./decisions/0080-bring-in-is-one-flow.md)

**50 — Import starts a run of a fetch. Fetching, Extracting, Creating. The product is a local draft.
Nothing is sealed.**
The run occupies the slot Import just left. Interrupted is a fact on the form page, not a warning
dialog. Success opens the editor; there is no “looks good?” step.
`S16 §06, §07` · [`0080`](./decisions/0080-bring-in-is-one-flow.md)

**54 — PermaPress does not compete on text editing.**
Premium users compose elsewhere. The host republishes from a mapped RSS feed. The in-app editor is
a cleanup surface for one-shot import and may be retired. There is no editor study.
`Review` · [`0089`](./decisions/0089-compose-elsewhere-rss-is-premium.md)

**55 — The first premium surface is a feed map, not a theme editor and not a composing editor.**
The author maps RSS XML to the Post schema. Saving the map commits it paused; Turn on starts
publish runs for new items. Run test applies the map without sealing. Each item is still a
snapshot.
`Review` · [`0089`](./decisions/0089-compose-elsewhere-rss-is-premium.md),
[`0118`](./decisions/0118-save-test-turn-on.md)

**56 — FieldMapper is the machine. Restyle it. Do not replace it with a host grid.**
Property-keyed rows (`layout="rows"`), Auto-map, inspector. The host paints paper; a dark
island is not a tool treatment. Addressed fields stay on the form measure. The mapper may
run to 56rem. Chrome around the machine (sample field, Preview, Save / Run test / Turn on)
is also restyle, not a new study ([0120](./decisions/0120-feed-map-chrome-after-wells.md),
[0139](./decisions/0139-feed-map-is-a-sequence.md)).
Two-pane click-pair is retired for this surface ([0121](./decisions/0121-feed-map-is-property-rows.md)).
`S17 §01, §03, §05; review` · [`0109`](./decisions/0109-feed-map-is-a-paper-tool.md),
[`0120`](./decisions/0120-feed-map-chrome-after-wells.md),
[`0121`](./decisions/0121-feed-map-is-property-rows.md)

**57 — A publication created from the feed map is a name on that page. The author does not leave.**
Inline hairline, not a modal and not a route to manage. Drafts appear. Draft records this
pipeline needs — the publication and any identities the map binds — are published on that
page, at Save or Turn on, after one confirm that lists them ([0122](./decisions/0122-feed-map-publishes-the-title.md)).
`S17 §04` · [`0110`](./decisions/0110-feed-map-publication-is-a-name.md),
[`0118`](./decisions/0118-save-test-turn-on.md),
[`0122`](./decisions/0122-feed-map-publishes-the-title.md)

**58 — Rows are form sentences, not chromatic wells. Type is a word, not a hue.**
Selects use a hairline on `--field`; focus is `--ink`. State is spoken as facts in
`--ink-3` via `data-state` / `data-resolve` / `data-required`. No `--map-*` pair outlines
on this surface (those solved crossed SVG). Turn on is the page’s one `--press`, with
white type. Wires-era chromatic wells remain documented in 0111 / 0112 but do not paint
the shipping map ([0121](./decisions/0121-feed-map-is-property-rows.md)).
`S17 §05, §06; review` · [`0121`](./decisions/0121-feed-map-is-property-rows.md),
[`0118`](./decisions/0118-save-test-turn-on.md)

**59 — A URL on the feed map is resolved, then mapped. The preview is that result.**
HTML URLs map as extract → `html`. Image / audio / video files map as file onto the
matching property. An embed page is not a video file. Probe on the server after Load
sample (for the chosen sample item). Persist intent as `FieldMapping.resolve` on the
origin source ([0114](./decisions/0114-feed-map-resolve-is-field-mapping-resolve.md)).
The authoring control is the per-row transform select, not a derived well you click.
Extract, file, from title, and assemble are words in that select
([0125](./decisions/0125-derive-assemble-are-transforms.md)). Host enrich of resolved
wells continues for Preview outside FieldMapper.
`S17 review; S19` · [`0113`](./decisions/0113-feed-map-resolve-is-a-source.md),
[`0114`](./decisions/0114-feed-map-resolve-is-field-mapping-resolve.md),
[`0116`](./decisions/0116-resolved-wells-name-origin-and-preview.md),
[`0121`](./decisions/0121-feed-map-is-property-rows.md),
[`0125`](./decisions/0125-derive-assemble-are-transforms.md)

**60 — The sample is a specimen of the map, not a sealed record.**
Show the bytes we would store: Page typesets that `html` fragment in Imprint chrome; HTML is the
same string as mono source. Do not invent a public-compositor head from other mapped fields
([0119](./decisions/0119-html-is-archival-at-ingest.md)). The sample item is chosen from the feed,
not only the latest. The chooser is a labeled hairline (title only); *n of N* is a fact
([0120](./decisions/0120-feed-map-chrome-after-wells.md)).
`S18 §01, §03` · [`0115`](./decisions/0115-sample-preview-is-a-guest.md),
[`0117`](./decisions/0117-sample-is-a-chosen-item.md),
[`0119`](./decisions/0119-html-is-archival-at-ingest.md),
[`0120`](./decisions/0120-feed-map-chrome-after-wells.md)

**61 — Run test says what would happen to each item, beside the post.**
In the Publish step it lists up to five feed items, each *Would publish*, *Would hold*, *Would
skip* or *Would fail*, with the reason and an action that opens the setting behind it. Every
answer is the server's dry run of the saved settings; the browser never composes one. The post
stays on the right, with Post, HTML and Feed item as its views. No answer is green or blue, and
there is no count of attestations until Seed exposes the publish graph
([0342](./decisions/0342-run-test-answers-beside-the-preview.md),
[0236](./decisions/0236-plan-prints-no-count.md)). The older layout and Re-publish's tests open a
full-viewport guest instead, with Plan, Page, HTML and Sample as its views
([0123](./decisions/0123-run-test-is-a-plan-guest.md)); its Plan omits the lists for *Would skip*
([0141](./decisions/0141-plan-would-skip-when.md)) and *Would hold*
([0232](./decisions/0232-plan-would-hold.md)). Per-well extract Preview stays Page and HTML and
defaults to HTML.
`S18 §03, §05; review` · [`0115`](./decisions/0115-sample-preview-is-a-guest.md),
[`0116`](./decisions/0116-resolved-wells-name-origin-and-preview.md),
[`0119`](./decisions/0119-html-is-archival-at-ingest.md),
[`0123`](./decisions/0123-run-test-is-a-plan-guest.md),
[`0124`](./decisions/0124-plan-is-a-publish-preview.md),
[`0141`](./decisions/0141-plan-would-skip-when.md),
[`0232`](./decisions/0232-plan-would-hold.md),
[`0236`](./decisions/0236-plan-prints-no-count.md),
[`0342`](./decisions/0342-run-test-answers-beside-the-preview.md)

**62 — A sample may not wear the seal, say Published, or open a record panel.**
The dateline is Sample plus reading time. If images still point at the publisher, the
tool bar states that fact.
`S18 §04, §08` · [`0115`](./decisions/0115-sample-preview-is-a-guest.md)

**63 — Each resolving extract or file offers Preview of itself.**
Preview is the word **Preview** (12.5px, `--ink-3`) — not a pill. Shipping target is on
the resolving row; until a per-row accessory exists, a host strip under the mapper is the
stopgap ([0120](./decisions/0120-feed-map-chrome-after-wells.md),
[0121](./decisions/0121-feed-map-is-property-rows.md)). There is no bottom Preview page when
multiple extracts exist; mapped-specimen preview is deferred. Preview file stays a
disclosure. Run test does not seal; it opens the plan guest
([0123](./decisions/0123-run-test-is-a-plan-guest.md)). Save / Run test / Turn on are the
Map commit row, not a fifth section.
`S18 §07; review` · [`0116`](./decisions/0116-resolved-wells-name-origin-and-preview.md),
[`0118`](./decisions/0118-save-test-turn-on.md),
[`0120`](./decisions/0120-feed-map-chrome-after-wells.md),
[`0121`](./decisions/0121-feed-map-is-property-rows.md),
[`0123`](./decisions/0123-run-test-is-a-plan-guest.md)

**64 — Derive writes a property from another property. Assemble writes stored `html`
from properties already mapped. Both are transforms on a FieldMapper row.**
Neither is a language, a second mapper, a guest, or a route. No general
`derive from…` picker in v1. Shipping labels stay copy / extract / file / lookup;
new words are from title and assemble.
`S19 §03, §13` · [`0125`](./decisions/0125-derive-assemble-are-transforms.md)

**65 — A mapped source overwrites a derive. An empty source does not. The row says
which.**
Slug is the only derive v1 ships: from title, using the host `slugify`. Auto-map
writes a derive-only edge when the feed has no slug-shaped field.
`S19 §04, §13` · [`0126`](./decisions/0126-slug-is-source-else-from-title.md)

**66 — The author includes named blocks. The product writes the tags.**
Phase 1 order is fixed: headline, dek, byline, feature, body. Body cannot be off.
Feature starts off. Empty turned-on blocks omit the tag and say so. A byline
template with chips is a later increment of one block, not a general HTML editor.
`S19 §05–§07, §13` · [`0127`](./decisions/0127-assemble-writes-named-blocks.md)

**67 — Preview of an assembled row is the document we would store. The public
compositor still owns the host head.**
Assemble writes the 0119 object. Headline appears because the block is on, not
because we guessed. 0093 still drops a leading twin on the host only. Page sets
that head as the public page sets it; the bytes stay plain. The archive is an h-entry;
the body is its `e-content`, and the editor edits only that.
`S19 §05, §10, §13` · [`0119`](./decisions/0119-html-is-archival-at-ingest.md),
[`0127`](./decisions/0127-assemble-writes-named-blocks.md),
[`0154`](./decisions/0154-page-sets-the-archival-head.md),
[`0174`](./decisions/0174-html-is-an-h-entry.md),
[`0177`](./decisions/0177-the-archive-is-written-by-the-spec.md),
[`0178`](./decisions/0178-the-editor-edits-the-body.md),
[`0292`](./decisions/0292-feature-is-a-property-reference.md)

**68 — The estimate is a fact about this snapshot. It lives with Publish. When
Publish leaves, it leaves.**
The headline is what they pay, not the network total. The dollars are the
control; when they pay nothing for a quote that costs something, the control
is Covered, and nothing names who pays. Two decimals at `$0.01` and above;
below a cent, enough extra digits to make a non-zero amount visible. The
panel is paper and always names the dollars. Hide lives in More. Stillness is specification, not a
setting. A pipeline does not get a forecast. Each run keeps the number that
was true when it started. Free is a claim about the medium.
`S22` · [`0129`](./decisions/0129-estimate-is-a-fact-beside-publish.md),
[`0130`](./decisions/0130-covered-still-names-the-dollars.md),
[`0131`](./decisions/0131-sub-cent-uses-enough-decimals.md),
[`0353`](./decisions/0353-covered-does-not-say-who-pays.md)

**69 — The feed map is a sequence. Feed, then When, then Publication, then Map.**
Load sample does not need a title. When is omitted until a sample exists.
Publication and Map are omitted until they can work. Empty Runs is omitted on a
first visit with no pipeline. Save / Run test / Turn on stay Map’s commit row.
`S20` · [`0139`](./decisions/0139-feed-map-is-a-sequence.md),
[`0118`](./decisions/0118-save-test-turn-on.md)

**70 — When is a Mail-style sentence. Skip before item_key.**
Publish when all or any of these are true: If {source field} {comparison}
{value}. Then publish. Otherwise do not. Default is all items. The predicate
lives on the pipeline, not in the map document. A miss writes no run.
`S20 §11` · [`0140`](./decisions/0140-when-is-a-mail-sentence.md),
[`0128`](./decisions/0128-pipeline-id-is-django.md)

**78 — Turning on never publishes what is already in the feed. The author may, by hand, one
item at a time or several under one confirm.**
*Already in the feed* lists items with no run. Review opens the plan guest with Publish; the
saved map applies, When does not, the wallet signs. The result is a *by hand* run, so
Auto-publish never publishes that item again. Older than the feed’s window is Bring-in. A
Re-publish is the one way posts already there publish in bulk, and only through its signed approval.
A feed publishes only while its site links back to the author’s PermaPress page; a lost link holds
items and leaves the feed on.
`Review` · [`0149`](./decisions/0149-off-means-missed.md),
[`0176`](./decisions/0176-earlier-items-are-published-by-hand.md),
[`0320`](./decisions/0320-a-re-publish-publishes-only-posts-the-author-signed-for.md),
[`0332`](./decisions/0332-the-feeds-closing-fact-points-to-re-publish.md),
[`0345`](./decisions/0345-a-feed-publishes-only-while-its-site-links-back.md)

**79 — A byline is a person the author chose. A name nobody chose waits.**
The authors lookup lists every name the feed holds, one row per name; a resemblance is a suggestion,
never an assignment. A name with no entry holds its item by default. Publishing it as a house
identity or with the name only is a choice the author makes once, in a sentence on the pipeline.
Assigning a name is not a map edit and never pauses Auto-publish. On the post editor, Publish asks
who wrote a post that names nobody; no byline is a quiet path behind a confirm
([0249](./decisions/0249-publish-asks-who-wrote-a-post.md)).
`Review` · [`0183`](./decisions/0183-the-authors-lookup-lists-every-name.md),
[`0184`](./decisions/0184-a-name-nobody-assigned-holds-its-item.md),
[`0185`](./decisions/0185-assigning-a-name-is-not-a-map-edit.md),
[`0249`](./decisions/0249-publish-asks-who-wrote-a-post.md)

**80 — First run explains consequences where they happen. It never tours the chrome.**
Start is a modal opened once: three cards, one question, the minimum path. Two notes follow the
author to the two moments that matter, the first Publish and the first live page. A step is done when
the product can see that it is, and done is a fact, never a check.
`Review` · [`0191`](./decisions/0191-first-run-is-a-start-modal.md),
[`0192`](./decisions/0192-a-step-is-done-when-it-is.md),
[`0193`](./decisions/0193-how-it-works-is-three-cards.md),
[`0194`](./decisions/0194-first-time-notes-pin-to-a-consequence.md)

**81 — A clip is the author's link plus a dated copy we keep. The kind is detected, never chosen.**
Work comes in through one field per section. Every card has one anatomy; the kind fills the slot.
No other company's player runs on the page. The author names the sections and picks each one's view;
readers move between sections, never restyle them.
`Review` · [`0197`](./decisions/0197-portfolio-work-is-added-from-one-field.md),
[`0198`](./decisions/0198-one-card-anatomy-for-every-kind.md),
[`0199`](./decisions/0199-every-clip-keeps-a-dated-copy.md),
[`0200`](./decisions/0200-a-portfolio-is-named-sections.md),
[`0210`](./decisions/0210-a-page-you-visit-is-a-site.md)

**82 — An authoring screen shows one thing at a time: one section behind tabs, one item in the sheet.**
Rows state facts; their controls open in the sheet. A field that adds work folds away once there is
work. Publish is the screen's one `--press` fill and stays in view. The sheet holds one item or
the screen's Details, never both.
`Review` · [`0201`](./decisions/0201-manage-shows-one-section-at-a-time.md),
[`0202`](./decisions/0202-an-item-opens-in-one-sheet.md),
[`0208`](./decisions/0208-portfolio-details-is-a-guest.md)

---

## The record, and the published page

**22 — The record is what the app produces: a signed attestation and a blob of content-addressed
bytes. The page is a view of that record.**
It is the only view most people will ever see, and it has to keep working when the app is closed, the
SPA is rewritten and the company is gone.
`S10 §01` · [`0049`](./decisions/0049-pull-revalidation.md)

**23 — ~~The dateline is not a field an author typed. It's the attestation timestamp — the one date on
the page that nobody, including us, can edit.~~**
**Superseded by [`0108`](./decisions/0108-date-published-is-author-dateline.md).** The byline uses
`datePublished` when set; the record panel names both Published and Sealed. *Sealed* remains the
internal word for the attested version, not the byline.
`S10 §07; review` · [`0045`](./decisions/0045-the-colophon.md),
[`0085`](./decisions/0085-publish-unpublish.md),
[`0094`](./decisions/0094-record-is-asked-for.md),
[`0108`](./decisions/0108-date-published-is-author-dateline.md)

**24 — The words are permanent. This setting of them isn't.**
A colophon that implies otherwise is the one lie a colophon may never tell. The renderer names itself.
Stripping a leading head that restates schema fields is the same class of decision — typesetting, not
a rewrite of the sealed bytes ([0093](./decisions/0093-compositor-owns-the-head.md)).
`S10 §07` · [`0046`](./decisions/0046-typesetting-not-in-the-record.md),
[`0093`](./decisions/0093-compositor-owns-the-head.md)

**25 — A permanent record may not depend on a file it doesn't own.**
If the page is on Arweave, the typeface has to be too. No published page fetches anything from a
third-party CDN, ever.
`S07 §05, S10 §10` · [`0029`](./decisions/0029-geist-over-inter.md)

**26 — A version as of a time can't change. The URL pointing at it can.**
A `patch` Publish attests onto the same version uid, so a uid alone is not fixed text; a pin and a
render key name the version and a time. Those are two different caching problems and conflating
them is how you serve a stale record for a month. Render keys are content-addressed; only the
slug-to-head pointer is ever revalidated.
`S10 §11` · [`0049`](./decisions/0049-pull-revalidation.md) ·
`Review` · [`0211`](./decisions/0211-a-pin-is-a-version-and-a-time.md)

**27 — Push invalidation is a latency optimisation. Pull revalidation is the correctness guarantee.**
A renderer for an open network needs both and may only trust the second. A publish hook cannot know
about a version sealed by another client.
`S10 §11` · [`0049`](./decisions/0049-pull-revalidation.md)

**28 — A published page has exactly one session-aware element.**
Everything else is the same bytes for everybody, which is what makes it cacheable forever. PermaPress
has no server session — identity is a connected wallet — so that element is a client island, never a
server island.
`S10 §02, §11` · [`0041`](./decisions/README.md),
[`0049`](./decisions/0049-pull-revalidation.md)

**32 — The publication page is a live index of sealed records. It may never be cached as if it were
one of them.**
The publication record has a head. The list under it moves. Those are two cache entries.
`S11 §01, §11` · [`0054`](./decisions/0054-publication-page-is-a-live-index.md)

**33 — Detection of a premium publication fails open to the default layout.**
A page that cannot be typeset because billing is down has forgotten what it is. The lookup decides
which typesetting, never whether to typeset.
`S11 §04` · [`0055`](./decisions/0055-claim-fails-open.md)

**34 — Premium may restyle the publication page. It may not restyle the record, and it may not add
an action the product cannot perform.**
The refusal list is a rule, not a default. A lapsed subscription returns the page to Imprint without
sealing a new version.
`S11 §09` · [`0057`](./decisions/0057-premium-restyles-this-page.md)

**35 — A directory of publications is not a publication.**
Empty sealed titles are omitted: a directory of pages a stranger can read, not a directory of
addresses. The wordmark owns this masthead; see 37 for the general rule.
`S11 §13` · [`0061`](./decisions/0061-public-publication-list.md),
[`0063`](./decisions/0063-wordmark-owns-host-pages.md)

**36 — The public identity page is a live index of sealed posts this name has signed. It may never
be cached as if it were one of them.**
The identity record has a head. The list under it moves. Those are two cache entries.
`S12 §01, §09` · [`0062`](./decisions/0062-identity-page-is-a-live-index.md)

**37 — An identity is a person on the host. The wordmark owns the masthead; the person owns the
head.**
A title owns the masthead of its documents, not of its own index. Post pages keep the title in the
bar. The publication index is the same split as an identity: wordmark in the bar, title in the head.
`S12 §04; review` · [`0063`](./decisions/0063-wordmark-owns-host-pages.md),
[`0095`](./decisions/0095-public-masthead.md)

**38 — Follow is an attestation. It lives in the head action slot, in ink. It is never blue, never
a score, and never a privilege.**
A Follow that cannot follow is not drawn. Follower counts stay off the profile even once they are
observable. Unfollow is an honest verb.
`S12 §07` · [`0064`](./decisions/0064-follow-is-an-attestation.md)

**39 — A directory of identities is not an identity. Empty attested names are omitted: a directory
of bylines a stranger can read.**
Circles and squares do not share a list.
`S12 §10` · [`0066`](./decisions/0066-public-identity-list.md)

**40 — A directory of posts is not a publication. Cards, not rows. The three host directories do
not mix.**
A post is a document a stranger came to read. Compressing it to a scan target throws away the
summary and the photograph. Casper Classic is refused: media may not decide which records look
real. Drafts are omitted. Revoked seeds are omitted ([0081](./decisions/0081-revoked-is-host-404.md)).
A host gateway may name the three doors and show a specimen of each; it may not interleave them
([0102](./decisions/0102-host-gateway-is-a-map.md)).
`S13 §07; review` · [`0069`](./decisions/0069-public-post-list.md),
[`0102`](./decisions/0102-host-gateway-is-a-map.md)

**51 — A revoked seed is absent from the host (404), not rendered as a withdrawn document.**
Directories omit it. This is a host response, not a claim the network never held the record. The
author verb for that act is *Unpublish*.
`Review` · [`0081`](./decisions/0081-revoked-is-host-404.md),
[`0085`](./decisions/0085-publish-unpublish.md)

**52 — Seed JSON is assembled by `@seedprotocol/query`. The page is typeset by the host.**
Item and collection caches are not the HTML cache. Render keys stay content-addressed and name
every input that decides the bytes:
`hash(chain id + theme version + masthead version@time | host + post version@time)`. Theme version
is the Imprint typesetting build, not a premium theme (0057). Masthead version is the attested
version of the title in the path, or `host`. Each *version@time* is a version uid and a time: a
pin's time under a title, else the newest attestation on that head version. Chain id leads every
cache key, pointer and 404 included: a fork shares its parent’s uids. Only the slug-trunc pointer is
revalidated ([0136](./decisions/0136-render-key-includes-the-publication.md),
[0156](./decisions/0156-cache-keys-name-the-chain.md),
[0211](./decisions/0211-a-pin-is-a-version-and-a-time.md)).
`Review` · [`0082`](./decisions/0082-public-reads-via-query.md),
[`0083`](./decisions/0083-slug-and-uid-trunc.md),
[`0049`](./decisions/0049-pull-revalidation.md),
[`0136`](./decisions/0136-render-key-includes-the-publication.md),
[`0156`](./decisions/0156-cache-keys-name-the-chain.md),
[`0211`](./decisions/0211-a-pin-is-a-version-and-a-time.md)

**53 — Marketing has its own design. Imprint does not bind it.**
A page whose job is to describe or sell PermaPress (today the homepage) picks its own colours,
links, focus, type and layout, and may experiment without a record. Feeling like the same company
is the aim, not a rule. Accessibility still applies, and copy uses the product's verbs and claims
only what the product does. Embedded product components render as the product renders them.
`Review` · [`0311`](./decisions/0311-marketing-has-its-own-design.md),
[`0085`](./decisions/0085-publish-unpublish.md)

**71 — A post is in a title only when both have said so.**
The author and the title each attest their half of an Inclusion: an offer and its accept, or an ask
and its agreement. Either side ends it by revoking its own half. A post’s `publication` pointer is a
claim, not membership; honest clients honour it only when the same wallet attested both seeds.
`S21 §01–§05; review` · [`0132`](./decisions/0132-inclusion-needs-both-sides.md),
[`0302`](./decisions/0302-inclusion-and-staff-are-attestation-pairs.md)

**72 — A name is printed on a masthead only after its person agrees.**
Asked, then agreed, then printed at the title’s next Publish. Being named is not a permission and
does not put anyone’s posts in the title.
`S21 §01, §06; review` · [`0133`](./decisions/0133-staff-is-asked.md),
[`0302`](./decisions/0302-inclusion-and-staff-are-attestation-pairs.md)

**73 — A title shows the version its owner read.**
A newer version goes in only by *Review update* and *Accept this version*. The owner’s own posts
follow the head.
`Review` · [`0134`](./decisions/0134-inclusion-pins-a-version.md)

**74 — A post may be in many titles. The path picks the masthead; the author’s home is the canonical.**
The home is the author’s own title, else `/posts/…`, and never moves because another title included
or removed the piece. A title can name its author's own site as the original (0361). Exclusivity is a
promise the product cannot keep, so it is not offered. The record panel lists each live Inclusion as a
checkable record.
`Review` · [`0135`](./decisions/0135-a-post-may-be-in-many-titles.md),
[`0101`](./decisions/0101-host-posts-have-a-path.md),
[`0361`](./decisions/0361-a-title-names-its-own-site-as-the-original.md)

**75 — Revoking an Inclusion is a run behind an Undo window. A title’s answer is remembered.**
Remove and Leave wait out a four-second Undo before anything is sent. Runs name only steps that
happen: Inclusion is Preparing → Attesting. A title that declined, removed or was left by a post is
not offered that post again.
`S21 §02, §04, §07; review` · [`0137`](./decisions/0137-inclusion-verbs-and-runs.md)

**76 — A list keeps one shape from none to a hundred. Counts are for what waits on you.**
Rows at every size. Fold in place with *Show all*; Find appears past 12; waiting rows sit above the
fold. A nav item, row or section label may count only things waiting on you, in `--ink-3`.
`Review` · [`0138`](./decisions/0138-inclusion-at-scale.md)

**84 — The record panel is one timeline. Proofs sit under the row they prove.**
A short head, then what happened to the post, newest first. A row stays collapsed until asked for.
Attestations are `--seal`; stored bytes and the original page are ink.
`Review` · [`0252`](./decisions/0252-the-record-panel-is-one-timeline.md),
[`0256`](./decisions/0256-the-original-page-is-the-authors-citation.md)

**85 — A history row is a Publish, named by its date.**
A `patch` keeps the version uid, so rows are never one per uid and never numbered. A reader on an
older version is told so above the title.
`Review` · [`0253`](./decisions/0253-a-history-row-is-a-publish.md)

**86 — A diff is ink.**
Signs, strikethrough and a grey band, on paper, on its own page. Git's colours are refused by
principles 10 and 12.
`Review` · [`0254`](./decisions/0254-a-diff-is-ink.md)

**87 — A licence is a fact of a version. It takes effect at Publish and never reaches back.**
The author answers what others may do; the answers name the licence. A publication's default is
copied at Publish, and a published version keeps the licence it had. Readers find it in the record,
never after the prose.
`Review` · [`0270`](./decisions/0270-a-licence-is-chosen-by-answering-four-questions.md),
[`0271`](./decisions/0271-the-publication-holds-the-default-licence.md),
[`0272`](./decisions/0272-a-licence-is-an-offer-attested-with-the-version.md),
[`0273`](./decisions/0273-a-licence-is-read-in-the-record-panel.md)

**88 — The host never decrypts.**
An encrypted post's server-rendered page holds only what is public. A reader who can't decrypt is
told so in one fact and offered nothing.
`Review` · [`0274`](./decisions/0274-the-host-never-decrypts.md)

---

**77 — Motion shows where a change came from, while the author is looking, and then gets out of the
way.**
A row that arrives makes room, then fades in; several move once, then appear in reading order. A row that leaves fades out, then closes its gap. Movement
eases in and out; opacity eases in. Nothing bounces, flashes or scales, first load is still, and under
reduced motion nothing moves. Durations and curves are tokens.
`S23 §02–§06; review` · [`0165`](./decisions/0165-motion-tokens.md),
[`0166`](./decisions/0166-rows-make-room-then-fade-in.md),
[`0167`](./decisions/0167-reduced-motion-means-nothing-moves.md),
[`0168`](./decisions/0168-rows-leave-in-reverse.md) (leaving)

**83 — Nothing moves because something finished loading.**
A slot whose size is known is drawn from the first render, empty until its content arrives. A check
that hasn't finished is not an answer, so nothing is printed or offered on its behalf. Heads align to
the top, so a line added under the name never moves it. Content whose size isn't known waits behind a
status line; skeletons are refused.
`Review` · [`0164`](./decisions/0164-loading-never-replaces-content.md),
[`0213`](./decisions/0213-nothing-moves-because-something-loaded.md)

## Process

**29 — A token is not a value you like. It's a decision you've made once, so that the next person
doesn't get to make it again by accident.**
`S05 §01` · this file

**30 — A publication row is an address. Every field in it should answer a question a stranger's
arrival would raise.**
`S04 §04` · [`0014`](./decisions/README.md)

**31 — A publication can have a permanent record on the network and still be a blank page to everyone
who visits it.**
Sealed and live are not the same thing, and the gap between them has to be visible.
`S04 §06` · [`0014`](./decisions/README.md)

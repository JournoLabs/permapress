# Imprint

Imprint is the PermaPress design system. It was argued out across twenty-three component studies —
self-contained HTML documents in [`prototype/`](../../prototype/) — and this directory is where the
conclusions live so that nobody has to re-read 300kB of argument to find out what was decided.

## The four artifacts, and why they're separate

| File | Contains | Lifespan |
| --- | --- | --- |
| [`principles.md`](./principles.md) | The numbered rules. The source of truth. | Long-lived, rarely edited |
| [`decisions/`](./decisions/) | One record per decision, with alternatives and status | Append-only; never rewritten |
| [`open-questions.md`](./open-questions.md) | Everything still undecided, deduplicated, with an owner | Shrinks over time |
| [`schema-gaps.md`](./schema-gaps.md) | Fields the design needs that `seedSchema.json` lacks | Shrinks over time |

The separation is the point. The studies are arguments and are excellent at that; they are useless as
a lookup surface. There are 40 law statements spread across thirteen files, six separate "Open items"
sections, and at least three decisions amended in place. That is the same failure mode study 05 was
written to fix for tokens, recurring one level up.

Rules that must be obeyed at forty call sites belong on one page. Reasoning that must survive a change
of mind belongs in append-only records. A plan belongs downstream of both.

**The plan is an output, not an input.** Do not maintain it by hand alongside the other files.

## The studies

| # | Study | File | Status |
| --- | --- | --- | --- |
| 01 | The post list item | `permapress-imprint-post-list.html` | Argued, decided |
| 02 | The identities list | `permapress-imprint-identities.html` | Argued, decided |
| 03 | The attestation mark | `permapress-imprint-attestation-mark.html` | Argued, decided |
| 04 | The publications list | `permapress-imprint-publications.html` | Argued, decided |
| 05 | Tokens | `permapress-imprint-tokens.html` | **Canonical for values** |
| 06 | The app chrome | `permapress-imprint-chrome.html` | Argued, decided |
| 07 | Getting it into the app | `permapress-imprint-handoff.html` | Argued; superseded in part |
| 08 | Deletion, and the red | `permapress-imprint-deletion.html` | Argued, decided |
| 09 | The identity page | `permapress-imprint-identity-page.html` | Argued, decided |
| 10 | The public post page | `permapress-imprint-post-page.html` | Argued, decided |
| 11 | The public publication page | `permapress-imprint-publication-page.html` | Argued, decided |
| 12 | The public identity page | `permapress-imprint-identity-public.html` | Argued, decided |
| 13 | The public post, on the host | `permapress-imprint-posts-public.html` | Argued, decided |
| 14 | The form | `permapress-imprint-forms.html` | Harvested |
| 15 | The run | `permapress-imprint-publish.html` | Harvested |
| 16 | The empty posts list | `permapress-imprint-empty-posts.html` | Harvested |
| 17 | The feed map | `permapress-imprint-feed-map.html` | Harvested |
| 18 | The sample page | `permapress-imprint-sample-page.html` | Harvested |
| 19 | Derive, and the assembled archive | `permapress-imprint-derive-assemble.html` | Harvested |
| 20 | The feed map as a sequence | `permapress-imprint-feed-map-sequence.html` | Harvested ([0139](./decisions/0139-feed-map-is-a-sequence.md)–[0141](./decisions/0141-plan-would-skip-when.md)). Click-through: `permapress-imprint-feed-map-sequence-app.html` |
| 21 | Inclusion | `permapress-imprint-inclusion.html` | Harvested ([0132](./decisions/0132-inclusion-needs-both-sides.md)–[0138](./decisions/0138-inclusion-at-scale.md); principles 71–76). The study page predates the review; the decisions win where they disagree. Click-throughs: `permapress-imprint-inclusion-app.html`, `permapress-imprint-inclusion-consent-app.html`, `permapress-imprint-inclusion-scale-app.html` |
| 22 | The cost | `permapress-imprint-cost.html` | Harvested · addendum §11 |
| 23 | Motion | `permapress-imprint-motion.html` | Harvested ([0165](./decisions/0165-motion-tokens.md)–[0167](./decisions/0167-reduced-motion-means-nothing-moves.md); principle 77). §07 left in open question 25 |
| — | Deleting auto-publish | `permapress-imprint-auto-publish-delete-app.html` | Click-through only, no study page. Harvested ([0158](./decisions/0158-delete-auto-publish-is-a-delayed-commit.md), [0159](./decisions/0159-a-toast-reports-what-you-just-did.md)) |
| — | Loading states | `permapress-imprint-loading-states-app.html` | Click-through only, no study page. Before / After for each case. Harvested ([0164](./decisions/0164-loading-never-replaces-content.md)) |
| — | Empty banners | `permapress-imprint-empty-banners.html` | Comparison page, no study sections. Harvested ([0203](./decisions/0203-an-empty-banner-is-drawn-from-the-seed.md)); its five styles are superseded. Generative styles: `permapress-imprint-empty-banners-generative.html`, harvested ([0204](./decisions/0204-banner-styles-differ-by-kind.md)). Variations and set-aside approaches: `permapress-imprint-empty-banners-sketches.html`. Click-through: `permapress-imprint-empty-banners-app.html` (the picker in the band, assuming `bannerStyle` can be sealed). Portfolio styles: `permapress-imprint-empty-banners-portfolio.html`, harvested ([0212](./decisions/0212-portfolio-banner-styles.md)) |
| — | First run (onboarding) | `permapress-imprint-onboarding-app.html` | Click-through only, no study page. Harvested ([0191](./decisions/0191-first-run-is-a-start-modal.md)–[0195](./decisions/0195-publish-signed-out-opens-sign-in.md)): the modal and the cards were chosen. Page, List, slides and tour stay as the alternatives. The page’s own record numbers predate the review; the records win |
| — | The head on manage | `permapress-imprint-manage-head-app.html` | Click-through only, no study page. Publication, identity and portfolio manage with the reader's head, the band and mark tools, the publication Colour row, and a toggle for when Seed can seal `coverFocal` and clear an image. Harvested ([0214](./decisions/0214-manage-draws-the-public-head.md), [0215](./decisions/0215-a-publication-picks-a-colour-family.md)) |
| — | Preserved copy | `permapress-imprint-preserved-copy-app.html` | Click-through only, no study page. [0264](./decisions/0264-a-preserved-copy-sits-beside-the-record.md), panel and app wording under review. Check this copy on a Publish row, every check result, and the author side by hand and by Auto-publish |
| — | Linked data in the host head | `permapress-imprint-linked-data-app.html` | Click-through only, no study page. [0265](./decisions/0265-the-host-head-carries-linked-data-from-the-record.md). Where the post page's JSON-LD and Signposting show up: the page, a search result, a citation, a link preview, the source and the response headers |
| — | Licence | `permapress-imprint-licence-app.html` | Click-through only, no study page. [0270](./decisions/0270-a-licence-is-chosen-by-answering-four-questions.md)–[0274](./decisions/0274-the-host-never-decrypts.md). The four-question field on a publication's Record section and in post Details, the run inspector and estimate, the record panel's Licence row, and an encrypted post as a stranger reads it. Deed sentences are stand-ins until the SDK renders them ("Change requests: what PermaPress's licence picker needs from `@seedprotocol/licensing`") |
| — | Portfolio scroll and record | `permapress-imprint-portfolio-scroll.html` | Click-through only, no study page. The public portfolio's paced section scroll and Top, its record panel, and the two Details settings. Harvested ([0276](./decisions/0276-section-links-travel-and-top-sits-in-the-row.md)–[0278](./decisions/0278-a-portfolio-chooses-its-dates-and-earlier-versions.md)) |
| — | The editor | *not written* | **Deferred — not a study.** [0089](./decisions/0089-compose-elsewhere-rss-is-premium.md) |
| — | Publication page editing tools | *not written* | Briefed by study 11 §09; **not first premium.** [0089](./decisions/0089-compose-elsewhere-rss-is-premium.md) |

Study 07 currently doubles as an implementation plan — it carries the shadcn mapping, a five-step
order and a risk list. Once a sequenced plan exists, study 07 should be read as what it
actually is: *the argument for that sequence*, not the sequence itself.

## How to use this when writing code

1. Read [`principles.md`](./principles.md). It is short on purpose.
2. If you're about to pick a value, check [`decisions/`](./decisions/) — the value probably has a
   record, and possibly a superseded predecessor you'd otherwise re-introduce.
3. If a principle blocks you, that is a decision to make and record, not a decision to route around.
   Add a new record; supersede the old one. Never edit an accepted record in place.

## Known drift, found while harvesting

Three disagreements between studies, surfaced by writing this down. All three are why this directory
exists.

**All three are settled in shipped code** (`packages/imprint/styles/tokens.css`,
`components/imprint/State.tsx`); the studies keep the old values, as studies do. The tag word is now
*Published* ([0160](./decisions/0160-sealed-leaves-the-copy.md)). The audit itself is still open
question 9.

- **`--pub-1` has two values.** Study 09 uses `#0D7E57`; studies 04–08 and 10 use `#0F8A5F`. The
  older value measures **4.36:1** for white text and therefore fails the 4.5:1 floor that study 05's
  own table claims it passes (4.6:1). Study 09's value measures 5.07:1. See
  [`0040`](./decisions/0040-pub-1-0d7e57.md).
- **`--ink` and `--ink-2` carry different contrast claims.** Study 05 says 18.8:1 and 6.1:1; study 07
  says 18.1:1 and 7.2:1, for identical hex. Computed: **18.51:1** and **6.12:1**. Study 05 is right
  about `--ink-2`; both are slightly off on `--ink`. Neither number changes a decision, but a
  documented audit that disagrees with itself is not an audit.
- **The `Sealed` tag label has two colours.** Study 01 sets it to `--seal`; studies 05 and 09 set it
  to `--ink`. Study 05 gives the reason — `--seal` on `--seal-soft` is only 4.25:1 — so study 01 is
  stale. See [`0018`](./decisions/README.md).

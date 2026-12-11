# 0292 — The archive prints the feature image by reference to its own upload

- **Status** — Accepted
- **Date** — 2026-11-08
- **Argued in** — no study — decided in review (Seed SDK change requests: splice, not
  re-serialize; `seed:property/` placeholders), first drafted 2026-10-08 against the local SDK link
- **Supersedes** — [0178](./0178-the-editor-edits-the-body.md) §3 *“Feature stays off for the
  editor's archive”*; [0177](./0177-the-archive-is-written-by-the-spec.md)'s Consequences note
  that the SDK's `data:` rewrite drops a `pre`'s leading newline
- **Extends** — [0174](./0174-html-is-an-h-entry.md), [0177](./0177-the-archive-is-written-by-the-spec.md),
  [0178](./0178-the-editor-edits-the-body.md), [0127](./0127-assemble-writes-named-blocks.md)

## Context

0178 left the feature image out of a Post's archive. The image is uploaded as its own property,
and its Arweave URL doesn't exist until the Publish that would have to print it. Embedding it as a
`data:` URI uploads the photograph twice.

Since 0.8.1, Seed does two things for us. Both are exported from
`@seedprotocol/sdk` and tested here against the installed package.

- **Html is not re-serialized when it is rewritten.** `replaceDataUrisInParsedHtml` and
  `replaceSeedPropertyRefsInHtml` splice the attribute value; every other byte stays as the app
  wrote it. That removes 0177's one exception: a `pre` / `textarea` / `listing` keeps its leading
  newline.
- **`seed:property/<name>`** (`SEED_PROPERTY_REF_PREFIX`), as the whole value of a `src`, `href`
  or `poster`, becomes the Arweave URL of the same item's `<name>` upload in this Publish, or of
  the transaction that property was already published with. The URL is the public gateway's raw
  URL, or `ar://{tx}` under `htmlArweaveRefs: 'ar'`. The property must be an Image, File or Json
  property with a value; anything else fails the Publish before upload
  (`HtmlSeedPropertyRefError`). After a Publish, the local html holds the URL, not the placeholder.

## Decision

**A Post with a feature image prints it in the archive's head:**
`<figure><img class="u-featured" src="…" alt=""></figure>`, as 0127's feature block. The `src` is
chosen whenever the head is built (editor save, rebuild before Publish):

| Case | `src` |
| --- | --- |
| No feature image | no feature block; a placeholder would fail the Publish |
| The archive already has an Arweave URL there, and the image is not edited since it was published | that URL, unchanged |
| Otherwise: never published, edited since, or a publisher's URL from a feed | `seed:property/featureImage` |

- *Edited* is the SDK's `getEditedProperties()`: the current value is a local edit, not the
  published one. A never-published Post's image counts as edited.
- *An Arweave URL* is any link `arweaveTxFromMedia` reads a transaction from: a gateway URL, a
  read gateway's `/raw/{tx}` a reader rehosted it to, or `ar://{tx}`.
- The editor doesn't ask: it keeps whatever Arweave URL is there, or writes the placeholder. The
  rebuild before Publish decides with the edited check.
- Keeping the URL is what stops an unchanged image from making `html` read as changed and being
  uploaded again with every Publish.
- A publisher's URL is replaced, not kept: a permanent record may not depend on a file it doesn't
  own (principle 25). The feed's own Auto-publish archive (0127, `feedMapDeriveAssemble.ts` and
  feed-ingest) still prints the feed's URL. That path doesn't upload the image as a property
  first; it's a separate decision.

## Alternatives

- **Always write the placeholder.** Simplest, and the SDK resolves it to the same transaction
  when the image is unchanged. Refused: the local html then differs from the published one on
  every Publish, so `html` is uploaded again each time for identical bytes.
- **`data:` URI and let the SDK materialize it.** Refused (0178): the photograph is uploaded twice.
- **Leave feature off.** Refused: the archive is meant to stand alone with its images (0119), and
  now it can.

## Consequences

- A Post's sealed archive shows its feature image, from its own Arweave upload.
- Changing the feature image in Details makes the next Publish upload the image and the html.
  Changing only the title uploads the html but not the image.
- `test:archive-document` runs our archives through the SDK's own `replaceDataUrisInParsedHtml`
  and `replaceSeedPropertyRefsInHtml`, and expects them byte for byte apart from the swapped
  value, `pre` newlines included. `test:post-archive` pins the table above.
- If a Publish ever skips the rebuild, the local html keeps the URL; that's still correct while the
  image is unchanged.

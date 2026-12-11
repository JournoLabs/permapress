# 0268 — *Add work* keeps the lines it didn't add, each with why, and takes a host without `https://`

- **Status** — Accepted
- **Date** — 2026-11-02
- **Argued in** — no study — decided in review
- **Supersedes** — 0197's *one sentence under the section says which and why*, and *closes after Add*
  when a line wasn't added
- **Extends** — [0197](./0197-portfolio-work-is-added-from-one-field.md)

## Context

Under 0197, Add put the links it could into the section, emptied the field, closed it if anything
was added, and wrote one 12.5px `ink-2` sentence under the section head: *Not added: one line isn't
a link.* In review the sentence went unnoticed. It counted lines without naming them, so with five
pasted and two refused the author couldn't tell which two, and the field holding them was already
gone.

Authors also paste `harborledger.example/2025/06/tidewater-pensions` the way a browser's address
bar shows it. Only lines starting `www.` got a scheme; the rest were refused as not a link.

## Decision

**A line with no scheme whose host checks out gets `https://`.** The host is everything before the
first `/`, `?` or `#`. It checks out when it is dot-separated labels of letters, digits and inner
hyphens, ending in a TLD of two or more letters (or `xn--` punycode), with an optional port.
`localhost`, an email address, a line with spaces and a numeric TLD don't. Nothing is fetched to
check the host; a host that doesn't answer becomes a row whose fetch fact says so (0197).

**After Add, every line not added stays in the field, and the field stays open.** Under the field,
in 13px semibold ink: *Added 3 links. These 2 lines weren't added.* (or *This line wasn't added.*
when nothing was). Under that, each kept line in the field's monospace, then its reason in `ink-2`:

| reason | fact |
| --- | --- |
| already in the portfolio | *Already in this portfolio.* |
| the same link earlier in the paste | *Pasted twice. The first one was added.* |
| not a link or host | *Not a link or a web address.* |
| over `PORTFOLIO_URL_MAX` | *Longer than 255 characters.* |

A line's reason disappears once that line is edited or deleted. Focus returns to the field. The field
closes after Add only when every line was added; Cancel closes it and drops the lines.

No warning colour (principle 12): the message is ink, placed against the field, and the field is
`aria-invalid` with the list as its description.

The sentence under the section stays for dropped files (*Not added: one file is over 1 MB…*).

## Alternatives

- **Marks inside the field beside each bad line.** A `<textarea>` can't mark one line; an overlay
  that tracks wrapping and scrolling is a text editor (0089). The list under the field names the same
  lines.
- **Keep only the lines the author can fix, and drop duplicates.** Refused: the field and the list
  would disagree about what wasn't added. A duplicate is one keystroke to delete.
- **Check the host with a DNS lookup.** The browser has no DNS API; a DNS-over-HTTPS request per line
  sends every pasted host to a third party before the author presses anything. The fetch after Add
  already reports a host that doesn't answer.
- **Red text.** Refused by principle 12.

## Consequences

- `parseAddWork` returns `skipped`, every line not added in order with its reason.
  `skippedSentence` is gone; `skippedHeading` and `skipReasonFact` replace it.
- A file name with a letters-only extension, such as `notes.txt`, reads as a host and becomes a row.
  Its fetch fails and the row says so; the author removes it.

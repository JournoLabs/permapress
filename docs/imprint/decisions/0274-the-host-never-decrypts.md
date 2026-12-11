# 0274 — The host never decrypts. An encrypted post shows what is public and one fact

- **Status** — Accepted as constraints; the encrypted-post study is open question 44
- **Date** — 2026-11-06
- **Argued in** — no study — decided in review alongside the licence picker
- **Supersedes** — —
- **Extends** — [0094](./0094-record-is-asked-for.md), [0272](./0272-a-licence-is-an-offer-attested-with-the-version.md);
  principles 10, 15, 28

## Context

`@seedprotocol/encryption` encrypts the properties a schema marks `private`, per Version, for a set
of recipients. Each recipient is an encryption identity on a device, unlocked by a passkey, a
wallet signature or a recovery phrase. Readers decrypt in their own client. Key grants,
subscription keys and the `envelope` attestation are planned and not built, so nothing can be
drawn against them yet. The licence work touches the same pages, and should not decide anything
the encrypted-post study will need.

## Decision

**These hold for every design of encrypted posts:**

- **The host never decrypts and never holds a key.** A server-rendered page contains only public
  properties. Decryption happens in the reader's browser, inside the page's one session-aware
  element (principle 28).
- **The author is told what stays public where they choose to encrypt.** Under the encryption plan
  these stay public whatever the author does: the uploader, the attester, the times, a size class,
  the number of versions, and every property not marked `private`. The authoring line states it,
  for example *The title, summary and authors stay public. The words and images are encrypted for
  the people you choose.*
- **A reader who can't decrypt sees the public properties and one fact:** *Encrypted. Only the
  people the author chose can read it.* There is no Unlock, Request access or Subscribe control
  for a reader the product can't let in (principle 15).
- **Encryption is not red.** A recovery wrap is always present, so "no copy of this exists
  anywhere else" (principle 10) is never true of an encrypted post.
- **The licence offer stays public** and governs whoever can read the post. Paid grants that also
  unlock content are L1 and belong to the encrypted-post study.
- **The record panel works on an encrypted post.** Attestations, times and Arweave transactions are
  public; the transactions are ciphertext.

## Alternatives

- **Draw the encrypted-post flows now.** Rejected in review: the recipient model, key grants and
  the envelope attestation they depend on aren't built.
- **An encrypted post is a host 404, like a revoked one.** Left to the study. It hides the post from
  its own recipients on the host.

## Consequences

- Open question 44 holds what the study must answer.
- The handoff asks the SDK for Query to report that a version is encrypted, and for a decrypt
  entry point small enough for a page island (ask 11).

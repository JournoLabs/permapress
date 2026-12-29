# 0349 — An author may publish with a wallet they hold, and pays the gas themselves

- **Status** — Proposed
- **Date** — 2026-12-28
- **Argued in** — no study — decided in review
- **Supersedes** — if accepted, [0297](./0297-sign-in-names-seed.md)'s pill label and modal titles where
  the wallet path is on. 0297's explanation of the code email stands, and moves beside the Seed
  account choices.
- **Extends** — [0195](./0195-publish-signed-out-opens-sign-in.md), [0291](./0291-a-feature-can-ship-dark-per-environment.md)

## Context

Every author signs in through Thirdweb today. Thirdweb holds the key that administers their
publishing account, sponsors the gas and relays the transaction. The records are the author's, but
publishing another one depends on two companies: Thirdweb, and PermaPress for the uploads. A product
about not depending on a host should offer a way to publish that doesn't depend on its own.

The account contract already allows it. A ManagedAccount accepts a publish sent straight from its
admin's wallet, as an ordinary transaction.

## Decision

**An author may sign in with a wallet they hold. That wallet administers their ManagedAccount, sends
each publish to it directly and pays the gas. Signing in with a Seed account stays, through Thirdweb,
with no date for removing it.**

1. **The ManagedAccount is still the publisher.** It attests every record, whichever way the author
   signed in. Public pages, caches and Seed clients see no difference.
2. **Both ways are in one app.** The chooser lists *Your wallet* first, then *or with a Seed account*.
   Wallets are the ones the browser reports (EIP-6963), by name, without logos. The pill reads
   *Sign in*, and 0297's ⓘ sits beside *Seed account*, whose email code is the one that comes from
   Seed Protocol.
3. **Nothing on the wallet path calls Thirdweb.** Its code loads only when an author picks a Seed
   account.
4. **The author pays the gas, and sees it first.** The estimate names the amount as theirs. If the
   wallet holds too little, the Publish step says how much is needed before anything is uploaded. An
   author with a Seed account is still never asked for ETH.
5. **Uploads are signed by a key kept in the browser**, so that each image doesn't ask the wallet. That
   key can sign uploads and nothing else.
6. **What the path can't do isn't shown.** Auto-publish, Re-publish and the features that rely on them
   are absent for these authors, not disabled.
7. **A standalone build** is the same code with Thirdweb and the PermaPress API switched off. It
   uploads through ArDrive Turbo and reads from public services. Premium, handles and the features
   that need the API aren't in it.
8. **It ships dark**, behind `independent-wallet`, on in staging before production. The flag isn't
   tester-only in the sense of [0305](./0305-a-flag-can-be-on-for-testers-only.md): that list is read
   after sign-in, and this changes sign-in. The standalone build has the path without the flag.

### What the author is told

| When | Words |
| --- | --- |
| Under *Your wallet* in the chooser | *Signed up by email before? Your wallet opens a separate, empty account.* |
| Once, after the first wallet sign-in | *Your wallet is the only key to this account. If you lose it, PermaPress can't get the account back.* |
| Publish, when the wallet holds too little | *Publishing costs about {amount} ETH in network fees, and this wallet holds {balance}.* |

## Alternatives

- **Remove Thirdweb now.** Rejected until there is more feedback from authors on the wallet path.
  Email sign-in with covered gas is how someone without a wallet starts.
- **The wallet attests to EAS itself, with no ManagedAccount.** Rejected: a new item takes three
  transactions, and one author would have two attester addresses.
- **EIP-7702 on the author's wallet.** Rejected: browser wallets don't sign arbitrary 7702
  authorizations for a page.
- **Thirdweb's wallet login.** Rejected: the author's wallet signs one message, and Thirdweb still
  holds the key that publishes. It looks like holding your own key and isn't.
- **Sponsor gas for wallet authors.** Rejected for this path: it needs a bundler and a paymaster, which
  brings back the dependency it exists to remove.
- **A separate app for independent publishing.** Rejected: two apps drift. One code base with parts
  switched off keeps the editor and the record format the same.

## Consequences

- An author can publish after PermaPress and Thirdweb are gone, as long as the chain, an indexer, an
  Arweave upload service and a copy of the standalone build remain.
- **Two accounts for one person.** An email author who switches to their wallet starts from nothing,
  and the two accounts can't be joined yet. Adding a wallet to an existing account needs its own
  record.
- **Unpublish asks the wallet once per schema** until Seed revokes them in one transaction: ten times
  for a first post with a byline, a publication and an image. Publishing, or editing, asks once. The
  first publish also asks once to create the account.
- **A tab closed right after the wallet confirms** can lose the transaction's hash. The app has to look
  for the transaction on the chain before it offers to send again, or the author publishes twice.
- **No recovery.** Support can't help an author who loses the wallet.
- In the hosted app, a wallet author's uploads still go through the PermaPress gateway until the
  storage payer can be chosen per author. The app doesn't call that path independent of PermaPress.
- Turbo carries small files free, up to a limit per file and in total. The standalone build refuses a
  file over the limit before uploading, and says what the limit is.
- While publishing is on OP Sepolia, wallet authors need test ETH from a faucet. Their feedback will
  include that chore, which wouldn't exist on a main network.
- Thirdweb imports move behind one module, and a lint rule and a build check keep them there. Seed's
  publish package also names Thirdweb in code it loads on demand, so the standalone build has to leave
  that out itself until Seed does.
- Shipping past staging waits for a Seed release with a sender that calls the ManagedAccount from its
  admin.
- Every change to sign-in or publishing is tested on two paths for as long as both exist.
- Custody in open question 33 has an answer for wallet authors: they hold the key. For Seed accounts,
  the copy still doesn't say who does.

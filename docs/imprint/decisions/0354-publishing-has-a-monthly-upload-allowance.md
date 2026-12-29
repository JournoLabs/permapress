# 0354 — Publishing on the web has an upload allowance, counted in bytes over 30 days

- **Status** — Proposed
- **Date** — 2026-12-28
- **Argued in** — no study — decided in review
- **Supersedes** — —

## Context

PermaPress pays to store what authors publish from the web app. Storage is permanent, so each upload
is a cost that never comes back, and connecting a wallet costs nothing. For the app to be open to
anyone, what one account can upload has to have a limit, and so does what all of them can.

## Decision

A web Publish uploads against an allowance:

| | Without Premium | Premium |
| --- | --- | --- |
| Uploads in any 30 days | 25 MiB | 1 GiB |
| Least one upload counts for | 256 KiB | 256 KiB |
| All such accounts together, any 24 hours | 250 MiB | no shared limit |
| Uploads an hour from one address | 60 | 60 |

- **It counts bytes, not Publishes.** One Publish may upload several times (the post, a new identity, a
  new publication), so a count would run out in a way the author can't predict. 256 KiB is the least a
  bundle is charged for.
- **An upload stops counting 30 days after it was made.** There is no monthly reset.
- **An upload that may have been stored counts.** One the gateway refused doesn't. One that timed out, or
  whose tab was closed, does.
- **What uploads nothing is outside it.** Unpublish, and a Publish that changes only short fields, are
  never counted or blocked.
- **Auto-publish isn't counted.** It needs Premium. The desktop app is outside this record.
- **A Publish asks before it spends anything.** The app signs in to PermaPress if it has to, which is one
  signature, and asks for a pass for the size it is about to upload.

What the author reads:

| Where | Words |
| --- | --- |
| Over their own allowance | *This publish needs 12 MB and you have 4 MB left. More frees up on 14 January. Nothing was uploaded.* |
| Larger than the whole allowance | *This publish needs 30 MB and you have 25 MB left. One account can publish 25 MB in 30 days. Nothing was uploaded.* |
| The shared limit is used up | *Publishing without Premium is full for today. Try again tomorrow. Nothing was uploaded.* |
| Not signed in | *Sign in to publish. Nothing was uploaded.* |
| The API can't be asked | *We couldn’t check your publishing allowance, so nothing was uploaded. Try again.* |
| The upload itself is refused, 402 | *This publish is larger than what is left of your publishing allowance.* |
| The upload itself is refused, 429 | *There have been too many uploads for now. Try again in an hour.* |
| The upload itself is refused, 401 | *This publish was started too long ago to finish. Publish again.* |
| Settings, Premium | *You have used 8.2 MB of the 25 MB you can publish in 30 days.* |

The Settings line is a sentence, not a meter ([0192](./0192-a-step-is-done-when-it-is.md)),
and draws nothing when it can't be read.

## Alternatives

- **A number of Publishes.** Refused: see above. It also prices a page of text like a page of photographs.
- **Only a limit per account.** Refused: wallets cost nothing to make, so it can't bound the bill.
- **Premium to Publish at all.** Refused: trying the app would then stop before the part that makes it
  different.
- **The author pays for storage.** Not decided here. It needs a wallet with funds before the first
  Publish.

## Consequences

- Somebody can use up the shared limit on purpose, and accounts without Premium then wait.
- The first Publish in a browser may ask for a signature it didn't before.
- The upload API's answer reaches the app as a status alone, so its reasons are told apart by status.
- A run started before the allowance and retried after has no pass, and says to Publish again.

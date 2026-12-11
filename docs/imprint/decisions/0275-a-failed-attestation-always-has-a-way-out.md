# 0275 — A run that stops while attesting always has a way out; the open attempt decides which

- **Status** — Proposed
- **Date** — 2026-11-06
- **Argued in** — no study — decided in review
- **Supersedes** — —

## Context

Seed 0.8.1 sends every error during attestation to a state that waits for Retry. Nothing moves a
run from there to `failure`. The app hid Stop in that state, because stopping leaves the seed's
attestation attempt open, and the chip went on saying *Attesting*. Retry rarely helps: a preflight
refusal or a revert fails the same way every time. The one way out was deleting the run in
Activity, which stops it and leaves the attempt open. The next Publish was then refused
(*An earlier publish of this may still be landing*), and no run remained whose Retry could settle
the attempt. The seed could not be published again.

Seed records an attempt before every send and closes it when the error proves what happened
(`notSent`, `reverted`). An attempt left open is one whose transaction may still land.

## Decision

**Whether a run may end is decided by the seed's open attempt; whether Retry is offered is decided
by the error.**

| Open attempt | Error | Offered |
| --- | --- | --- |
| yes, or still being read | any | **Retry** |
| no | repeats on Retry | **Dismiss** |
| no | any other | **Retry**, **Dismiss** |
| outcome unknown (`attestationOutcomeUnknown`) | — | **Retry**, **Send again** |

- *Repeats on Retry* is Seed's `isRepeatingAttestationError` (0.8.2) plus the list in
  `helpers/attestationFailure.ts`, which a run restored from the database needs because it keeps
  only its code: `PUBLISH_PREFLIGHT_FAILED`, `MULTI_PUBLISH_NOT_ROUTED`, `PUBLISH_TOO_LARGE`,
  `USEROP_REVERTED`, `USEROP_FAILED_NO_REASON`, `MANAGED_ACCOUNT_NOT_DEPLOYED`,
  `EXECUTOR_MODULE_NOT_INSTALLED`, `AUTOMATION_UNSUPPORTED_ACCOUNT`, `EIP7702_MODULAR_NOT_UPGRADED`,
  `EAS_SCHEMAS_NOT_REGISTERED`, `UPLOAD_CHANGED_DURING_PUBLISH`, a transaction revert, a chain
  config error and a nonce key error.
- **Dismiss** ends the run as failed, keeping its error (`giveUpPublish`), after reading the attempts
  once more. Publish then starts over from the upload.
- **Send again** is Seed's `resolveAttestationAttempt({ resend: true })`. The inspector says that if
  the earlier transaction landed, the version is attested twice.
- While a run waits for the author, the chip says *Couldn’t attest* and has no Stop.
- Activity's Delete is disabled on a run that waits for Retry.
- When Publish is refused for an open attempt and the seed has no run in progress, the notice reads
  *Your last publish of this didn’t finish, and we can’t tell whether it went through. Click
  **Publish anyway** to start over. If the last one did go through, this version will be published
  twice.* **Publish anyway** has Seed settle the attempt from the chain (`settleAttestationAttempt`):
  a landed transaction is recorded and a reverted one closed. Only an attempt the chain can't settle
  is marked `abandoned`, as Send again does for a run that still exists. It then repeats the Publish
  the author pressed. The notice is ink, not red, and names the
  button: authors read a refusal with no named action as a dead end. An earlier label, *Give it
  up*, assumed the author pictured something being held; they don't.
- A failed clear of removed fields (`retractionFailureRecoverable`) keeps Retry alone: the version
  is already published, and Dismiss would mark the run canceled.

## Alternatives

- **Retry only, as before.** Leaves runs that can never finish.
- **Fail every attestation error.** Ending a run with an open attempt lets the next Publish attest
  the same version twice if the first transaction lands.
- **Fail only errors on a list, offer nothing else.** An unrecognised error with no open attempt
  would wait for Retry forever. Offering both costs one button.

## Consequences

- Through Seed 0.8.1, Dismiss went through `stopPublish`, which marks the run `interrupted` and
  clears its error, and Publish anyway abandoned the attempt without reading the chain. Seed 0.8.2
  added `giveUpPublish` and `settleAttestationAttempt`
  ("Change request: let a publish that fails while attesting end, and settle an attempt without a run").
- Send again can attest a version twice, and so can Publish anyway when the chain can't settle the
  attempt. Both say so before the author presses them.
- Edited sections and clips published first by a portfolio (0205) still get the old refusal
  without Publish anyway.

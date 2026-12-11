# 0305 — A flag can be on for testers only. Testers are wallets added by hand in Django Admin

- **Status** — Accepted
- **Date** — 2026-11-24
- **Argued in** — no study — decided in review
- **Supersedes** — —
- **Extends** — [0291](./0291-a-feature-can-ship-dark-per-environment.md) (flags per environment)

## Context

[0291](./0291-a-feature-can-ship-dark-per-environment.md) turns a feature on per environment. In
production that means everyone or no one. Handles ([0281](./0281-a-handle-is-a-short-address-the-account-holds.md),
[0303](./0303-a-handle-costs-ten-dollars-once.md)) need a check that staging can't give: the live
Stripe price and webhook, production's settings and its database, on one account before every
account. Later features will need the same.

An account is a wallet. The API knows the caller from the SIWE JWT, whose `sub` is the sign-in
wallet (the admin EOA, "Spec: Handles — short @ addresses for an account's pages").
Django's `User` is staff only. The web learns what the API serves from `/api/version`, which is
public and doesn't know who is asking.

## Decision

**A flag may list environments where it is on only for testers. A tester is a wallet that staff add
in Django Admin and tick features for. `features.json` still decides where a feature can be on at
all; an Admin row only matters in an environment the flag already lists under `testers`.**

### The file

```json
{ "handles": { "on": ["development", "preview", "staging"], "testers": ["production"], "api": ["handles"], "decision": "0281" } }
```

- `testers` is optional and takes the same environment names as `on`, `development` and `staging`
  included. An environment may not be in both.
- A web flag with `testers` needs an API flag of the same name with the same `testers` list, since
  only the API knows the testers. In the web's list, `preview` is allowed only if it is also in `on`:
  the API has no preview environment.
- Moving an environment from `testers` to `on` is how a feature opens to everyone there. It is a
  commit on `staging`, promoted, as 0291 says.

### Testers

- permapress-api gains a **Tester** model: `wallet_address` (unique, stored lowercase, `0x` and 40
  hex characters), `label` (free text, for staff), `features` (the flag names ticked) and
  `created_at`.
- Django Admin lists testers by label and wallet with their features, and edits each with one
  checkbox per flag that has a `testers` list in this deployment's `features.json`. Names no longer in
  the file are ignored when read and dropped on the next save.
- Staging and production hold separate testers, as their databases do
  ([0173](./0173-auto-publish-grants-are-per-environment.md)).
- The wallet is the one the tester signs in with, the JWT's `sub`, not their publishing account.
- Nothing records who saw a feature or when. A tester row holds a wallet and what staff type in the
  label; nothing else about the tester is stored.

### The API

- `feature_on(name, wallet=None)`: true where the environment is in `on`; where it is in `testers`,
  true only for a `wallet` that has a Tester row with `name` ticked. The wallet is lowercased before
  the lookup. With no wallet, a tester-only flag is off. A second function, `feature_served(name)`,
  is true where the environment is in `on` or `testers`, for code that serves anyone once the feature
  exists here.
- A view behind a tester-only flag checks in this order: flag not served here, 404; no token or a
  bad one, 401 as today, so the web can ask the wallet to sign in again; a valid token for a wallet
  that isn't a tester for the flag, 404.
- Background work passes the wallet that owns it (a run's owner for `preserved-copy`), or treats a
  tester-only flag as off.
- `/api/version` lists a capability where `feature_served` is true, with any other condition it
  already has (`handles.buy` still needs the Stripe price): the deployment can serve it, to someone.
- **`GET /api/auth/features`** (JWT) answers `{"features": [...]}`: the flags whose `testers` list
  holds this environment and whose Tester row for the caller ticks them. Flags on for everyone aren't
  listed; the web already knows those. It sends `Cache-Control: no-store`. It lives under
  `/api/auth/`, which the web already proxies.
- Removing a tester never undoes what they did. A handle a tester claimed or bought stays theirs and
  keeps opening its page (0303); only their access to the feature's views goes.

### The web

- `featureOn(name)` keeps reading the flag alone and stays false where the build's environment is in
  `testers`. Code outside React behind a tester-only flag stays off.
- `useFeature(name)` is true where the environment is in `on` (with `api` met, as today), or where it
  is in `testers`, the wallet is signed in, `api` is met and `/api/auth/features` lists the name.
  It reads that list once per billing JWT and drops it when the token goes. Signed out, a
  tester-only feature is off, wherever it is drawn (Settings, page heads).
- Signing in is unchanged: a tester signs in under Settings › Premium, which every account sees
  where billing is configured, and the tester-only surfaces appear. Nothing prompts a signature on connect.
- A tester removed in Admin loses the API at once and the web on the next sign-in or reload.

### Handles while tester-only

`GET /api/handles/{handle}/resolve` checks `feature_served` and answers for any handle that exists,
as where the flag is on. Only testers can claim, so the only `/@{handle}` pages that open are theirs,
and a tester can check the public page signed out. Every other handles view, and the handle purchase
in `/api/billing/checkout`, is per wallet as above. The Stripe webhook takes no JWT and isn't gated
per wallet: a handle checkout session can only have been opened by a tester, and its metadata names
the wallet.

## Alternatives

- **Admin switches flags outright,** with on and off per environment in the database. Production
  would change outside git and `promote`, which 0291 rejected, and one wrong tick opens a feature to
  everyone.
- **One wallet list per flag, no Tester model.** The same address is typed again for every feature,
  and rows outlive their flag unless someone removes them.
- **django-waffle or another flag library.** They hang users, groups and percentages off Django's
  `User`, which here is staff only. Waffle's percentage mode also sets cookies.
- **Groups and percentage rollouts** ("the next 15% of accounts"). Not needed for internal testing,
  and judging a rollout would mean recording who saw what. Revisit only with a decision on what may be
  recorded.
- **A tester list in `features.json`.** Wallet addresses would sit in a public repo's history, and
  adding a tester would need a promote.

## Consequences

- **API:** the Tester model and its Admin, `feature_on(name, wallet)` and `feature_served(name)`, the
  `testers` key read from `features.json`, `GET /api/auth/features`, and `capabilities()` using
  `feature_served`. Each view behind a flag passes the caller's wallet. For handles, the one flag gate
  in `HandlesView.initial` splits in two: `feature_served` for resolve, the per-wallet check after
  authentication for the rest.
- **Web:** `testers` in `features.json` and `featureFileProblems`, `useFeature` reading
  `/api/auth/features`, and `test:features` checking that `on` and `testers` don't overlap.
- **A tester needs their sign-in address.** The Accounts tab must show it with a way to copy it. If it
  shows only the publishing account, that is part of this work.
- **First use:** handles get `"testers": ["production"]` in both repos, the API first, then the web,
  each promoted. Once checked, `production` moves from `testers` to `on`, and the next change removes
  the flag (0291).
- **The cross-repo rule is by hand.** No check compares the two `features.json` files. A web flag whose
  API entry lacks `testers` stays off for everyone there, which is safe.
- `apps/site` still reads no flags. A public page behind a tester-only flag has no wallet to check, so
  it follows its API, as `/@{handle}` does.

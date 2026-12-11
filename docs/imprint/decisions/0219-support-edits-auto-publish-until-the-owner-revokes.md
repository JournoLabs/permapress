# 0219 — Support edits and turns on Auto-publish in the owner's page, until the owner revokes it

- **Status** — Accepted; *Support access ships after Update* **superseded by
  [0224](./0224-support-access-ships-first-for-feeds-that-are-off.md)** (a first release for feeds that
  are off); the off notice's last paragraph **superseded by
  [0225](./0225-the-support-notice-names-disconnect-automation.md)** (names Disconnect automation); *only the owner
  changes support access* **superseded by
  [0241](./0241-a-superuser-may-turn-on-support-access-with-the-owners-agreement.md)** (a superuser,
  with the owner's agreement and a reason); the **Turn on** row **extended by
  [0250](./0250-try-again-is-turn-ons-trust.md)** (Try again and Release)
- **Date** — 2026-10-24
- **Argued in** — no study — decided in review; click-through
  `prototype/permapress-imprint-support-access-app.html`
- **Supersedes** — —

## Context

Org customers and early partners want PermaPress to set up or change their Auto-publish for them.
Some are hands off: they want it running and do not want to open the feed map.

The only route today is the Django admin's `FeedPipeline` change form, which shows
`mapping_document` and `publish_when` as raw JSON. None of the checks the page and the API make
run there: `validate_mapping_document`, the normalization 0150 compares against, the Turn on
baseline (0149). A hand edit can store a map the feed map would refuse, and nothing records who
made it.

Opening the feed map as the customer does not work either. A pipeline belongs to one wallet
(`FeedPipeline.wallet_address`, checked against the billing JWT's `sub` in `_owned_pipeline`), and
the page is bound to the connected wallet in three places:

- the publication and identity pickers read the local Seed store with `addressFilter: 'owned'`, so
  they are empty in anyone else's browser;
- Save publishes draft publications and identities (0150), so from a staff browser they would be
  attested by the wrong wallet, publicly, on OP Sepolia;
- the Auto-publish grant is enrolled by the owner's wallet: `enrollPublishAutomation` adds a
  session key to their account and attests a PublishAuthorization (0173).

Minting a billing JWT for the customer's wallet would also open their billing endpoints and leave
no record of who acted.

The click-through found one more: saving a map edit pauses a running Auto-publish until Run test
and Turn on (0153). Support asked to fix one field would leave the feed off, or need permission
to turn it back on.

## Decision

**Support works in the owner's feed map page, with access the owner can see and revoke.** One page
for both, so the support view can't drift from what the author sees.

### What support access is

Support access is a permission the owner holds over PermaPress support, per wallet and per
environment. It has a switch and two narrower permissions under it:

| permission | lets support |
| --- | --- |
| **Support access** | open the owner's existing Auto-publish; change the map, When and the unassigned-author rule; Run test; **Update** one that is on; Save one that is off; change the feed while off; Turn off |
| **Create Auto-publish** | create a new Auto-publish, off, for a publication the owner already has |
| **Turn on** | turn an Auto-publish on from off, when the owner's grant is active |

The two narrower permissions do nothing while **Support access** is off. Each is stored on its own,
so turning **Support access** back on restores them as the owner left them.

Support access never covers: enrolling or revoking the Auto-publish grant, creating or publishing
publications and identities, deleting an Auto-publish (0158), or billing. Those sign with the
owner's wallet or remove the owner's work.

Support access works only while the owner's Premium is active, as every Auto-publish endpoint
does today. When Premium ends, every Auto-publish is turned off
([0222](./0222-premium-ending-turns-auto-publish-off.md)); staff restore Premium in Stripe or the
Django admin before support can work on it again.

### Editing an Auto-publish that is on

**Support edits a running Auto-publish as a draft, and Update keeps it on.** This is the live draft
and **Update** planned as 0146 in "Spec: Auto-publish — test it before it runs"
Phase 3, for owners and support alike: while on, edits stay a draft, the live version keeps
running, and Update writes the tested draft without turning anything off.

- Update keeps an Auto-publish on, so it needs **Support access**, not **Turn on**.
- **Turn on** covers only off → on. That is where the baseline is taken (0149) and where new items
  start publishing under the owner's name for the first time.
- **Support access ships after Update.** On today's Save, every support edit to a running feed
  would turn it off. Update in turn needs Run test to test a draft rather than the saved map
  (Phase 2 of the same handoff).

### On at purchase

- **All three are on when a wallet's Premium subscription first becomes active.** Hands-off owners
  are the reason this exists, and they are the owners least likely to open settings.
- **Checkout says so.** The Premium section, beside **Subscribe**: *Premium includes setup help:
  PermaPress support can change and turn on your Auto-publish. You can limit or turn this off in
  Settings at any time.*
- **A purchase never overrides the owner.** Support access is created once, at the first active
  subscription. Renewing, lapsing or subscribing again leaves it as the owner set it. An owner who
  turned it off and subscribes again still has it off.
- **Wallets subscribed before this ships get it off,** with the notice below and the switch to turn
  it on. They bought Premium before it included this.

### The notice in Settings

It sits in the Premium section, under the subscription status, whenever the wallet is or has been
Premium. The switches are [0220](./0220-a-switch-is-a-setting-that-takes-effect.md)'s.

> **PermaPress support can work on your Auto-publish**
> Support can change a feed's map and When, run tests and turn Auto-publish off. We email you
> when support changes something. Support can't create publications or identities, delete an
> Auto-publish or see your billing.
>
> **Support access** — Support can change and test your Auto-publish.
> **Create Auto-publish** — Support can set up an Auto-publish for a publication you already
> have. It starts off.
> **Turn on** — Support can turn an Auto-publish on. It then publishes new items under your name.

With **Support access** off, the two under it are drawn disabled and the notice ends:

> Support access is off. PermaPress support can't change your Auto-publish, and can't turn this
> back on. Only you can.
>
> Anything already on keeps running. To stop PermaPress publishing for you, turn off Auto-publish.
> That removes its key from your account.

When support hears from an owner who has turned it off, the answer is that the change is theirs to
make, and that this is on purpose: if PermaPress could step back in whenever it liked, the owner's
control over their publications would be a courtesy, not a fact.

### Support mode on the page

Staff open it from **Open in app** on the admin's pipeline page. A line above the page names the
owner: *Editing for {name or address}. Changes are recorded.* Pickers read the owner's publications
and identities through `@seedprotocol/query`. Draft records can't be created; the page says *The
owner creates publications and identities.* Verbs the owner has withheld are not drawn.

Every support change is recorded with the staff user, the time and what changed. The owner sees it
on the pipeline page (*Changed by PermaPress support · {date}*) and by email
([0221](./0221-notifications-are-settings-and-email.md)). A switch turned off takes effect on
support's next request. A support write refused because access was turned off leaves the page
read-only with the unsaved edit still on screen.

## Alternatives

- **Edit the raw JSON in the Django admin.** Today's route. Refused: it bypasses every check the
  page makes and records nothing.
- **Impersonate the owner** with a billing JWT for their wallet. Refused: the page signs records
  with the connected wallet, the token opens billing, and nothing records who acted.
- **A separate staff editor in the admin.** Refused: a second UI over the same map drifts from the
  page authors use.
- **Off until the owner grants it.** Proposed first. Refused: hands-off owners would never find the
  setting, and they are who this is for. Saying so at checkout and in Settings is the consent.
- **One scope setting (edit and test, or everything).** Refused: creating and turning on are
  separate trusts, and an owner may give one without the other.
- **Turn it on for existing subscribers too.** Refused: they bought Premium without being told.
- **A support Save never pauses.** Refused: a running feed would run a map nobody tested, under a
  rule that holds for support and not for the owner.
- **A one-time permission to turn back on what support paused.** Refused: Turn on re-reads the
  baseline, so items that arrived during the pause are missed (0149), and the owner would hold a
  permission they never see. Update removes the pause for everyone.

## Consequences

- **Say only what turning support access off guarantees.** It is a rule the PermaPress server
  enforces. The server still holds the Auto-publish session key while Auto-publish is on; the
  guarantee an owner can check is turning Auto-publish off, which revokes that key and its
  PublishAuthorization on chain. The copy says each of these and claims no more.
- Turning Auto-publish off today swallows a failed on-chain `revokePublishAutomation` and still
  marks the grant revoked locally (`FeedMapPage.tsx`). The last paragraph of the notice is only
  true once that failure is shown to the owner instead of passed over.
- Grants expire after 90 days (`DEFAULT_GRANT_DAYS`), and re-enrolling needs the owner's wallet.
  A hands-off owner will be asked to sign again each time, and **Turn on** does nothing for support
  until they do. Unresolved here.
- Support access waits on 0146 (live draft and Update) and on Run test of a draft. Neither is
  built.
- `FeedPipeline` gains an editor check beside ownership. When orgs exist, members become more
  editors, with support as one role; this record does not define orgs.
- Server and app work: "Plan: Support access to Auto-publish".

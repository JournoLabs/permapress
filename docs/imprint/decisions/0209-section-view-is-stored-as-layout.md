# 0209 — A section's view is stored as `PortfolioSection.layout`

- **Status** — Accepted
- **Date** — 2026-10-17
- **Argued in** — no study — Portfolio checks step 2 on the twin ("Spec: Portfolio — sections, clips and saved copies"); decided in review
- **Supersedes** — the `view` property of `PortfolioSection` in [0205](./0205-portfolio-models.md)'s schema change
- **Extends** — [0200](./0200-a-portfolio-is-named-sections.md), [0205](./0205-portfolio-models.md)

## Context

0205 stored 0200's section view (list, grid or gallery) in a Text property named `view`. Publish
fails on any section that has one:

> Failed to encode property view: invalid function fragment (argument="obj", value="func(string view)")

The Seed SDK encodes each property with EAS's `SchemaEncoder`, which parses the schema as an ethers 6
function fragment. ethers reserves `view` as a state-mutability keyword, so `string view` can't be
parsed as a parameter. Checked against eas-sdk 2.10.0 and ethers 6.17.0: `string view` throws and
`string sectionView` encodes. No other property in `seedSchema.json` is an ethers keyword.

## Decision

**The property is `layout`.** `PortfolioSection` holds `name`, `layout`, `order` and `clips`; `layout`
is `list`, `grid` or `gallery`, as 0200 decided for the view. The property gets a new id
(`91bd38ad5f`) and the schema file goes to `version` 3.

The stored name is the only change. The concept is still the section's view: `PortfolioView`,
`viewLabel`, the parsed section's `view` field and the manage copy keep 0200's word, and the code that
reads a record maps `layout` to it (`portfolioSectionFields`).

A property name must not be an ethers ABI keyword: `constructor error event fallback function
receive struct calldata memory storage payable indexed tuple returns constant external internal
private public pure view override`.

## Alternatives

- **`sectionView`.** Encodes, but repeats the model name in a property, which no other property does.
- **Renaming the concept to layout throughout.** Refused: 0200 and the UI say view, and only the
  attested name is constrained.
- **Waiting for the SDK to escape names.** Every schema already attested names its fields as written,
  so escaping would change other apps' schemas; and Publish is broken until then.

## Consequences

- `packages/app/seedSchema.json` and `permapress-api` `services/feed-publish/seedSchema.json` change
  together and stay identical.
- Sections created on a device before this keep their value under `view`, which no longer loads.
  They show as List until the author picks a view again. A section with a `view` value can't publish,
  so no attested section has one.
- The SDK should reject a reserved property name when it loads a schema, not at Publish
  ("Change request: reject property names that ethers reserves, when the schema loads").

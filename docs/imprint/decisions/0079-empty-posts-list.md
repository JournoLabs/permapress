# 0079 — The empty posts list is a fact, then two unequal actions

- **Status** — Accepted
- **Date** — 2026-09-03
- **Argued in** — study 16 §02–§04, §08, §12
- **Supersedes** — —

## Context

The shipped empty Posts page is three equal cards (URL, device, start from scratch). The device
card has no handler. The header still holds a filled Import, and Create is hidden so writing is a
peer of a migrator. The page asks a method question before it has named the object.

## Decision

An empty workspace list is **the list with nothing in it**. It states a fact, then offers the
actions of unequal weight the page actually has.

- Copy names the object and the consequence: *No posts yet.* A post is a draft on this device
  until you seal it. Sealing writes a permanent record.
- **New post** is the ink pill. **Bring one in** is the quiet pill. No icons, no cards, no dashed
  island at media radius. Structure is radius zero; the list hairline stays.
- On empty, the head action slot is vacant so the empty owns the first decision. On a populated
  list: quiet *Import*, ink *New post* — never the other way around.
- Drop *Create and manage your posts*, *Start from scratch*, and the gray connect well. Logged-out
  is a strip: *Connect an account to download posts you’ve already sealed.*

## Alternatives

Three chooser cards — refused (equal weight, one fiction, icons as meaning).
Study 04's dashed island — refused for this list (16px is media; two unequal actions do not centre).
Import-first empty (the page is the URL field) — refused; the product is a press.

## Consequences

- `PostCreateNewSelect` is replaced by the empty copy plus two pills.
- Header Import demotes from filled primary to a quiet pill on populated lists only.
- *Bring one in* goes to the import surface in [0080](./0080-bring-in-is-one-flow.md).
- The editor is unchanged; New post still creates a local draft and opens it.

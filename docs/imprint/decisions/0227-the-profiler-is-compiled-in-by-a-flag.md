# 0227 — The profiler is compiled in only by a build-time flag

- **Status** — Accepted
- **Date** — 2026-10-26
- **Argued in** — no study — decided in review
- **Supersedes** — —

## Context

The portfolio profiler is `helpers/perfProfile.ts` (about 700 lines), `components/Dev/PerfHud.tsx`,
`usePerfTrace` and about 81 call sites in 12 files: the portfolio data layer, the publish handler,
the pending diff and Add work. It ships in every production build. It is off there:
`perfEnabled` outside dev is `perfGrantedOutsideDev()`, which is hard-coded `false`, and
`test:perf-gate` asserts that. But `perfEnabled` is a runtime value, so the bundler keeps the
module, the HUD and every call site, and the main chunk carries `__ppPerf`,
`permapress.perf.session` and `permapress.perf.hudOpen`.

Two pieces of production work exist only for the profiler:

- `PortfolioEditPage` calls `useEasSyncInProgress()` and `useClipSlotMode()` only as arguments to
  `usePerfTrace`, which returns at once when profiling is off. The page subscribes to Seed's EAS
  sync process rows and re-renders on every row change, for a value nothing reads.
- The clip-slot experiment (`1c0ae10`, `a809425`, 2026-10-18). Production always draws clips with
  `SeedImage`; `PortfolioClipRow`'s `img` and `none` branches and `PlainClipImage` never run there.
  With profiling on and nothing stored, the slot defaults to `img`, so a profile taken with default
  settings measures an image path production doesn't use.

## Decision

**The profiler is in a build only when `import.meta.env.DEV` is true or `VITE_PERF_PROFILE=1` is
set at build time.** The condition is a compile-time constant at every call site, so a production
build drops the module, `PerfHud`, `usePerfTrace` and the calls.

- A build with the flag behaves as a dev build does today: off until switched on with `?perf=1` or
  the stored switch. A staging build opts in by setting the one variable.
- `perfGrantedOutsideDev()` goes; the flag replaces it.
- `test:perf-gate` builds production without the flag and fails if the output contains the
  profiler (its storage keys, `__ppPerf`, the HUD).
- Production work done only for the profiler goes: `PortfolioEditPage`'s
  `useEasSyncInProgress()` and `useClipSlotMode()` subscriptions, and the clip-slot experiment.
  Clips draw with `SeedImage` in every build, so a profile measures the shipped path.

## Alternatives

- **Delete the profiler.** Refused: it measured the portfolio's Seed call costs, and
  "Report: Image property values churn after a write, and local writes take seconds" still has Publish
  steps open (`creatingAttestations`, `checking`). Re-adding spans later repeats that work.
- **Keep the runtime gate.** Refused: the code ships, and a production page pays for a
  subscription that feeds an unread trace.
- **Dev builds only.** Refused: turning it on for staging later should take one build variable, not
  a code change.

## Consequences

- Call sites must reach the profiler through the compile-time condition; a direct import that
  bypasses it puts the module back in production, and `test:perf-gate` catches that.
- The clip-slot result is not recorded beyond this: `SeedImage` stays, and `PlainClipImage` is in
  git history if a later profile wants it.
- `VITE_PERF_PROFILE` is new. It is declared in `vite-env.d.ts`; no committed env file or workflow
  sets it.

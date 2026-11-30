# Spike: @a2ui/web_core (0.16.1) on React Native

The code is not kept here; the commands below ran in the spike. `cases.json` and `CASES.md` are its eval cases.

Question: can lumen use web_core for A2UI v1.0 processing and write only the React Native views?
Answer: yes on iOS simulator (Expo 58.1, RN 0.88.1, Hermes, Release build). No package patch or polyfill was needed.

Passed (measured)

- Root entry `@a2ui/web_core` loads on Hermes; 4 components render.
- Typing updates the data model; only the bound Text and the TextField re-render (root/fixed/button stayed at 2).
- Button emits a v1.0 `action` with the input value once typing settled. One send pressed while typed text was still arriving carried a partial value ("tarox"); cause inferred, not isolated.
- updateDataModel / updateComponents / added child notify the binder (Node only).

Found

- `./v1_0` and `./catalogs/basic/v1` pull in Lit. Metro bundles `./v1_0`; whether it starts on Hermes was not run. Use the root entry.
- The Lit-free entries do not export the v1.0 common schemas; Catalog.fromJson with a JSON Schema catalog works instead.
- Every node rendered twice on mount (cause not looked into).
- Default validation accepts unknown types, missing children, cycles, no root. STRICT_VALIDATION rejects all of them, and still accepts the valid updates (`STRICT=1 node t2.mjs`).

Not tried: Android, a physical device, kana-kanji conversion, lists/templates, checks, functions, many nodes, Haiku output.

Run: `bun install`, `node t.mjs`, `node t2.mjs`, `bun x expo run:ios`. Spends nothing; reaches npm and CocoaPods for installs only.

## Haiku 5.5 A2UI output (eval/, run 2026-11-30)

Question: does claude-haiku-5-5 emit valid, usable A2UI from a 7-component catalog? 24 synthetic cases x 2 efforts x 2 reps, up to 2 repairs.
Run: `node eval/selftest.mjs` (free), `node eval/run.mjs` (estimate, free), `node eval/run.mjs --go` (calls the Claude API; stops starting new cases at $1).

Result (96 runs, $0.039; plus 96 free failures before a key was set)

- Strict-valid on first try: low 39/40, medium 40/40. After repair 40/40 each.
- UI / no-UI decision: 48/48 each. Task checks: low 40/40, medium 39/40; the one miss is the grader's (12/3 vs 12月3日).
- Time to a finished valid screen: p50 2.4s low, 2.7s medium; p90 4.0s; max 5.9s.
- Not scored, seen by reading the show and action outputs: invented task due dates or status; one wrong weekday (12/20 shown as Saturday); Markdown ** inside Text; some replies in English.
  Limits: cases are synthetic, single turn, 7 components, no real tools or context, look not judged.

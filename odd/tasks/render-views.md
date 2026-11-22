# Render split: per-mechanic views in GameScene, widgets in Hud

Objective: behavior-preserving refactor so a new mechanic (lymphocytes, etc.) is a new view file, not more cases in GameScene. No visible change for the player.
Branch: refactor/render-views (from feat/difficulty-modes at 6f947bc). Delivery: ask-on-risk. Runner: `pnpm typecheck && pnpm test` (Vitest) plus browser smoke checks (no render tests exist).

## Specs

- S1. User (2026-11-22): "checar la arquitectura, pq ya hay archivos muy largos y me preocupa cuando vayamos metiendo más mecánicas, como los linfocitos, etc." / "sí, ve haciendo el refactor".
- S2. GameScene: each mechanic's rendering and event reactions live in a view module under `src/game/views/` implementing `onEvent(event)` / `draw(now)`; input handling moves to its own controller; GameScene only builds the views and dispatches events and frames. Mirrors `sim/systems/`.
- S3. Hud: split into widgets under `src/ui/hud/`, keeping Hud's public API unchanged (facade), so GameScene does not change for it.
- S4. No behavior change: same visuals, same input, same tutorial gating. Existing tests stay green; no test weakened.

## Tasks

- [x] T1 (S2, S4) GameScene views and input controller. Route: delegated (Opus), parallel with T2. GameScene 1372 -> 337 lines; 10 views; commit b191614.
- [x] T2 (S3, S4) Hud widgets. Route: delegated (Sonnet), parallel with T1. Hud 916 -> 200 lines; commit 051ee9f.
- [x] T3 (S4) seam check: full suite, browser smoke of levels 1-1..1-8 against the baseline build, independent verifier (Risk item 6: no test covers render). Route: inline + verifier.
- [x] T4 CLAUDE.md section 8 architecture note. Route: inline.

## Log

- L1 (2026-11-22, user): "sí, ve haciendo el refactor, ya jugué algunos normales y los veo bn, igual mañana lo jugarán más personas"
- L2: baseline build of 6f947bc kept at scratchpad/baseline-dist for comparison. GameScene 1372 lines (handleEvents 174, render 139), Hud 916.
- L3: seam check after both units and merging main (62a4077): typecheck clean, 714/714 tests. Independent verifier launched (Risk item 6).
- L4: independent verifier (baseline 6f947bc vs HEAD, code review + headless probes of 1-1..1-8, restart, pause, release, complement, tutorial gating): S2, S3, S4 pass, no blockers. Advisories: `ctx.hud` is null until the Hud is built (a view must not use it in its constructor); pnpm in a symlinked copy rewrote node_modules/.modules.yaml (reinstalled from lockfile).

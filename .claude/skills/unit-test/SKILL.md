---
name: unit-test
description: >
  Design and add unit tests for TypeScript code that holds logic (branches,
  calculations, conversions, validation, state transitions, including display
  branches and state of hono/jsx components). Lists cases in a table that meets
  C1 (branch coverage) + C2 (condition coverage), writes Vite+ tests, and reports.
  Use when: the user asks to add or design unit tests, says "ユニットテスト書いて" /
  "テスト追加して" / "分岐網羅して", or new logic in packages/diagram-core or
  apps/web/src has no tests. Not for MCP contract tests or editor operation flows.
---

# Unit Test

## Test Layers in This Repo

| Layer | Checks | Where |
| --- | --- | --- |
| Unit (this skill) | Correctness of logic: C1 + C2 | `packages/diagram-core/test/`, `apps/web/test/` (pure modules), `apps/web/test/client/` (components) |
| MCP contract | Adapter seams via `app.request`: tool list, input schema, result / error shape | `apps/web/test/mcp.test.ts` |
| Editor DOM | The user can finish the main operations (add, undo, label edit, delete, edit URL, tabs, theme, JSON save) on happy-dom | `apps/web/test/client/editor.test.ts` |

Do not check the same thing in more than one layer. Example: each branch of a validate rule is a core unit test; `mcp.test.ts` only checks that the issue reaches the client in the right shape.

## Scope

- In: exported functions and modules with logic, e.g. core `validate` rules, `migrate` / `normalize`, edit-url encode / decode, drawio / mermaid export, render geometry, catalog search; web `src/client` helpers (`actions.ts`, `state.ts`, `util.ts`, ...), `src/mcp` (`errors.ts`, tool handlers); display branches and state of hono/jsx components.
- Out: pass-through code, config (`vite.config.ts`, `wrangler.jsonc`, `tsconfig*.json`), data files (`icons.json`, `examples/*.json`; the existing "every example passes validate" test already covers them).
- Render: assert computed results (node boxes, edge paths), not SVG string snapshots (docs/spec.md "テストと評価").

## Procedure

1. Read the target and list every branch and condition in this table. Count these as branches too:
   - `if` / `else if` / `else`, ternary, every `switch` case including `default` and fall-through
   - early `return` / `throw`, `try` / `catch` (both the throwing and the normal path)
   - short-circuit `&&` / `||`, `??`, `?.`, `??=` / `||=` / `&&=`
   - default parameters and destructuring defaults
   - narrowing: `typeof`, `Array.isArray`, `in`, `instanceof`, discriminated unions (`switch (node.type)`)
   - conditions inside callbacks (`filter` / `find` / `some` / `every` / sort comparators)

   | # | Branch (file:line) | Condition | Input that makes it true | Input that makes it false | Test name |
   | --- | --- | --- | --- | --- | --- |

   Share the table and the test files you will touch with the user before writing tests (AGENTS.md).

2. Pick the smallest set of cases that covers both every branch outcome (C1) and every condition outcome (C2). Check both: C2 can pass while C1 does not. For `a || b`, the cases (true, false) and (false, true) cover C2 but never take the false branch; add (false, false).
3. Add boundary and invalid-input cases: `unknown` input (`null`, arrays, wrong types, broken JSON strings), empty arrays, 0 / negative / exactly-at-threshold numbers, missing optional fields.
4. Replace I/O, time, and randomness so tests pass with no network and no wrangler. Use `vi` from `vite-plus/test`:
   - time / timers (`Date`, `setTimeout`, debounce, toast): `vi.useFakeTimers()`, `vi.setSystemTime()`, `vi.advanceTimersByTime()`
   - randomness (`uid` in `actions.ts`): `vi.spyOn(Math, 'random')`
   - `fetch`: `vi.stubGlobal('fetch', vi.fn(...))`
   - `localStorage`: provided by happy-dom; `localStorage.clear()` in `beforeEach`
   - Restore in `afterEach`: `vi.useRealTimers()`, `vi.restoreAllMocks()`, `vi.unstubAllGlobals()`
5. Write the tests following the repo's conventions:
   - Import from `vite-plus/test`, not `vitest`.
   - File name: `<package>/test/<module>.test.ts`. The root `vite.config.ts` only includes `packages/*/test/**/*.test.ts` and `apps/*/test/**/*.test.ts`, so `.test.tsx` does not run. If JSX seems necessary, ask before changing `test.include`.
   - Browser-side code: put the test under `apps/web/test/client/` with `// @vitest-environment happy-dom` on the first line. happy-dom does not compute layout; do not assert sizes or positions from the DOM (test them in core geometry instead).
   - Core tests must not need DOM, Node, or Workers APIs (core is built with `lib: ES2023`, `types: []`).
   - Import through public entries: `../src/index` in core, `@arch-diagram/diagram-core` from apps.
   - Build diagrams with the helpers in `packages/diagram-core/test/fixtures/build.ts` (`icon`, `text`, `frame`, `edge`, `file`, `okPair`). Add a helper there instead of repeating object literals.
   - Prefer table-driven tests (`it.each`, or a `[name, input, expected][]` array as in `validate.test.ts`).
   - Write `describe` / `it` names and comments in **Japanese**, as in the existing tests (`describe('validate: ルート', ...)`, `it('最小の正しい図は ok', ...)`). Use the same names in the table's "Test name" column.
6. Run the new tests with `pnpm exec vp test run <test file>`, then run `vp check` (lint, format check, typecheck) and `vp test run` (all tests) separately. Fix formatting with `pnpm fix`.
7. Measure branch coverage with `@vitest/coverage-v8` (a root devDependency; Vite+ does not bundle it). Keep it pinned to the Vitest version bundled with Vite+ (`5.1.2` now); when Vite+ updates Vitest, ask the user to update it.
   - Run: `pnpm exec vp test run <test files> --coverage.enabled --coverage.provider=v8 --coverage.reporter=text --coverage.include='<src dir>/**/*.{ts,tsx}'`, and read the `% Branch` column and uncovered lines for C1 gaps.
   - Limit `coverage.include` to `.ts` / `.tsx`. A bare `**` also picks up `tsconfig.json` (JSON with comments) and fails to parse it.
   - Always confirm C2 with the table; coverage tools do not measure it.

## Report

Reply in Japanese (AGENTS.md) with:

- The table from step 1
- Branch coverage before and after, per file
- Unreached branches and the reason (e.g. defensive code that cannot be reached)
- Test results (passed / failed counts), and the `vp check` and `vp test run` results

## Do Not

- Test internals: non-exported functions or variables, module-level state, or private component state. Test through exports, rendered DOM, and events.
- Export something or change source code only to make it testable without asking the user.
- Write tests without assertions just to raise coverage.
- Use SVG string snapshots for render output.
- Skip (`.skip`, `.todo`), delete, or `.only` a failing test, or weaken an assertion to make it pass. If a test reveals a bug, report it instead of changing the test to match.

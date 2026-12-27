---
name: project-overview
description: >
  Overview of this repository (arch-diagram): what it is, current phase, layout,
  key design decisions, commands, and where the detailed docs live.
  Use when: starting work in this repo, the user asks what this project is or
  where something lives, says "プロジェクト概要" / "全体像を教えて", or a task
  needs context on the diagram JSON, the MCP tools, the editor, or the phases.
---

# Project Overview

arch-diagram: a service that lets an AI build service architecture diagrams through MCP.
The AI fetches the icon catalog and examples, writes diagram JSON, fixes it in a
`validate_diagram` loop, and hands the user an edit URL that opens the diagram in the editor.

This file is a map. The sources of truth are the files linked below; read them before
changing behavior, and do not copy their details here.

## Sources of Truth

| Topic | File |
| --- | --- |
| Plan, phases, scope, design policy, open questions | `docs/spec.md` |
| Diagram JSON (v1) shape, validation codes, edit URL length | `docs/diagram-json.md` |
| MCP tools, inputs/outputs, error shape, edit URL | `docs/mcp-tools.md` |
| Why things are the way they are | `docs/adr/<phase>/NNNN-*.md` (see `adr` skill) |
| Agent rules (Japanese replies, ask before big changes) | `AGENTS.md` |

## Phases

| Phase | Content |
| --- | --- |
| Ph1 | Port the existing editor to a Worker (Hono) and add `/mcp` |
| Ph1.5 | Editor rewritten in hono/jsx TSX, bundled by Vite; icons and driver.js from npm |
| Ph2 | Web-only GitHub login, server-side storage (D1), multiple diagrams, git-based history (undecided). Editor stays in hono/jsx; MCP stays public without save/list tools. See `docs/adr/ph2/` |

Check `git log --oneline` for what is actually done. Auth and server-side storage of
diagrams belong to Ph2. Out of scope: server-side SVG/PNG/XML generation.

## Layout

```text
packages/diagram-core/   # Pure TS, runs in browser and Worker. Public entry: src/index.ts only
  src/diagram/           #   v1 schema/types, normalize, migrate
  src/validate/          #   the single validator (rules, AI-fixable messages)
  src/render/            #   geometry + SVG string (no DOM)
  src/export/            #   draw.io, Mermaid
  src/catalog/           #   icon metadata (icons.json), credits
  src/examples/          #   example diagrams (all must pass validate)
  src/edit-url/          #   lz-string encode/decode
packages/remark-preset-lint-adr/  # ADR lint rules. Independent of this project (to be extracted later)
apps/web/                # One Cloudflare Worker
  src/index.ts           #   Hono routes: /mcp, /healthz (other paths served as assets)
  src/mcp/               #   MCP server and tools (call diagram-core directly)
  src/client/            #   editor (hono/jsx/dom): components/, state.ts, ...
  build/icon-assets.ts   #   virtual:icon-assets (catalog -> npm asset URLs)
  public/icons/          #   Cloudflare product icons only
  test/                  #   MCP contract tests, editor DOM tests (happy-dom)
docs/                    # diagram-json.md, mcp-tools.md, adr/
```

## Design Rules (do not break without an ADR)

- The diagram JSON canonical format is the existing **v1** (`{ v: 1, doc: { nodes, edges } }`). No new schema. (ADR-0001)
- Thin onion architecture, no full DDD. diagram-core is the center; MCP and the editor are adapters. No `domain/` / `entities/` / `repositories/` folders; no UseCase layer in Ph1. (ADR-0002)
- Validation lives only in core. MCP and the editor's loader use the same `validate`; invalid elements are reported, never silently dropped. (ADR-0003)
- Rendering and export logic is DOM-free in core; the editor only injects the SVG string. PNG export stays in the editor (needs Canvas). (ADR-0004, ADR-0012)
- MCP is stateless Streamable HTTP without auth; nothing is stored server-side. (ADR-0005, ADR-0006)
- Edit URL = lz-string compressed `{ v: 1, doc }` in `#d=`; max length 8000. `validate_diagram` never returns a URL; `create_edit_url` re-validates. (ADR-0007, ADR-0008, ADR-0016)
- Grid is 16px. Treat data as types + pure functions, not classes.

## Commands

Use Vite+ `vp`, not `pnpm` directly. Do not rely on a command list here: read the
`scripts` in `package.json`, `apps/web/package.json`, and `packages/diagram-core/package.json`,
and run them with `vp run <script>`.

## Gotchas

- Adding or upgrading dependencies (`pnpm add`, `npm install`, `vp add`, ...) is blocked by `.claude/hooks/guard.sh`. Ask the user to do it.
- Versions are pinned and pnpm's minimum release age is respected; avoid versions published only days ago. (ADR-0013)
- The Octicons / Simple Icons package versions must match the catalog; the build stops otherwise. (ADR-0010)
- `workers.dev` and preview URLs are disabled in `apps/web/wrangler.jsonc`.
- Docs, ADRs, and commit messages are written in Japanese; skills and `AGENTS.md` in English.

## Related Skills

- `adr`: record a design decision in `docs/adr/`.
- `commit`: commit with this repo's message convention.
- `unit-test`: design and add unit tests (C1 + C2) for logic in core or `apps/web/src`.

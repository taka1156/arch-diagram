---
name: adr
description: >
  Create, update, or supersede Architecture Decision Records (ADRs) in docs/adr/.
  Use when: the user asks to record a design/architecture decision, write an ADR,
  says "ADR作って" / "決定を記録して", or a decision in docs/spec.md or a discussion
  should be preserved with its reasoning.
---

# ADR

Record one architecture decision per file, in MADR structure, written in **Japanese**.

## Location and Naming

- Directory: `docs/adr/<phase>/`, one folder per phase in docs/spec.md (e.g. `docs/adr/ph1/`, `docs/adr/ph1.5/`). Put each ADR in the folder of the phase the decision belongs to; create the folder for a new phase.
- File name: `NNNN-<kebab-case-english-slug>.md` (e.g. `0001-use-v1-json-as-canonical.md`)
  - `NNNN` is zero-padded, sequential across all phase folders, never reused. Next number = highest existing number in any folder + 1.
  - Slug is short English (ASCII only) so paths stay stable.
- Title inside the file is Japanese.

## Template

```markdown
---
status: <提案中 | 採用 | 却下 | 廃止 | 置き換え済み>
date: YYYY-MM-DD
---

# NNNN. <決定を一文で表すタイトル>

## 状況

<なぜ決める必要があったか。制約、前提、検討時点の事実。>

## 検討した案

* <案の名前>：<短い説明>
* <案の名前>：<短い説明>

## 決定

選んだ案: 「<案の名前>」。理由: <理由>。

* <決めたことの詳細。「〜する」「〜しない」と言い切る。>

## 結果

* <この決定で得られるもの、失うもの（トレードオフ）、後続で必要になる作業。>
```

The format is MADR's structure with Japanese headings (ADR-0031). It is enforced by
`vp run lint:adr` (rules: the README of `remark-preset-lint-madr`, https://github.com/taka1156/remark-preset-lint-madr).

## Writing Rules

- One decision per ADR. If the request contains several, split them.
- Title states the decision itself (`図JSONの正本はv1形式とする`), not the topic (`図JSONについて`).
- 状況 must contain the **reason** the decision was needed; 結果 must contain both benefits and **trade-offs** (per AGENTS.md). 検討した案 must list every alternative that was really considered. The name in 決定 must match one of them exactly. If only one was considered, write 「ほかの案は比較していない」 under the list; never invent alternatives. Use `*` for bullets.
- Only write facts present in the source (docs/spec.md, code, the conversation). Do not invent reasons. If the reasoning is unknown, ask the user instead of guessing.
- Keep it short: an ADR should be readable in about one minute.
- Date is the decision date if known; otherwise today's date.

## Accepted ADRs Are Immutable

- Do not rewrite the 決定 of an ADR with status `採用`. To change a decision, create a new ADR and:
  - in the old ADR's front matter, set `status: 置き換え済み` and add `superseded-by: ADR-NNNN` (the only edit allowed on it),
  - in the new ADR's front matter, add `supersedes: ADR-NNNN`,
  - reference the old ADR in the new ADR's 状況.
- Typo fixes and link fixes are fine.

## Procedure

1. **Gather**: identify the decision and its source (docs/spec.md section, discussion, code). Run `ls docs/adr/*/` to find the next number and check for an existing ADR on the same topic (update/supersede instead of duplicating).
2. **Propose**: show the user the file name, title, status, and a draft body. If several ADRs are needed, list them first and get approval on the list. Wait for approval (per AGENTS.md).
3. **Write**: create the file(s) in `docs/adr/<phase>/`. When superseding, update the old ADR's front matter in the same change. Run `vp run lint:adr` and fix every violation.
4. **Report**: list created/updated files. Suggest committing with the `commit` skill (type `docs`).

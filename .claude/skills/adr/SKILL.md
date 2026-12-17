---
name: adr
description: >
  Create, update, or supersede Architecture Decision Records (ADRs) in docs/adr/.
  Use when: the user asks to record a design/architecture decision, write an ADR,
  says "ADR作って" / "決定を記録して", or a decision in spec.md or a discussion
  should be preserved with its reasoning.
---

# ADR

Record one architecture decision per file, in Nygard format, written in **Japanese**.

## Location and Naming

- Directory: `docs/adr/<phase>/`, one folder per phase in spec.md (e.g. `docs/adr/ph1/`, `docs/adr/ph1.5/`). Put each ADR in the folder of the phase the decision belongs to; create the folder for a new phase.
- File name: `NNNN-<kebab-case-english-slug>.md` (e.g. `0001-use-v1-json-as-canonical.md`)
  - `NNNN` is zero-padded, sequential across all phase folders, never reused. Next number = highest existing number in any folder + 1.
  - Slug is short English (ASCII only) so paths stay stable.
- Title inside the file is Japanese.

## Template

```markdown
# NNNN. <決定を一文で表すタイトル>

- ステータス: <提案中 | 採用 | 却下 | 廃止 | ADR-NNNNで置き換え>
- 日付: YYYY-MM-DD

## 状況

<なぜ決める必要があったか。制約、前提、検討時点の事実。>

## 決定

<何を決めたか。「〜する」「〜しない」と言い切る。>

## 結果

<この決定で得られるもの、失うもの（トレードオフ）、後続で必要になる作業。>
```

## Writing Rules

- One decision per ADR. If the request contains several, split them.
- Title states the decision itself (`図JSONの正本はv1形式とする`), not the topic (`図JSONについて`).
- 状況 must contain the **reason** the decision was needed; 結果 must contain both benefits and **trade-offs** (per AGENTS.md). If alternatives were considered, mention them briefly in 状況 with why they were rejected.
- Only write facts present in the source (spec.md, code, the conversation). Do not invent reasons. If the reasoning is unknown, ask the user instead of guessing.
- Keep it short: an ADR should be readable in about one minute.
- Date is the decision date if known; otherwise today's date.

## Accepted ADRs Are Immutable

- Do not rewrite the 決定 of an ADR with status `採用`. To change a decision, create a new ADR and:
  - set the old ADR's status to `ADR-NNNNで置き換え` (the only edit allowed on it),
  - reference the old ADR in the new ADR's 状況.
- Typo fixes and link fixes are fine.

## Procedure

1. **Gather**: identify the decision and its source (spec.md section, discussion, code). Run `ls docs/adr/*/` to find the next number and check for an existing ADR on the same topic (update/supersede instead of duplicating).
2. **Propose**: show the user the file name, title, status, and a draft body. If several ADRs are needed, list them first and get approval on the list. Wait for approval (per AGENTS.md).
3. **Write**: create the file(s) in `docs/adr/<phase>/`. When superseding, update the old ADR's status line in the same change.
4. **Report**: list created/updated files. Suggest committing with the `commit` skill (type `docs`).

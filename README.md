# NULL ROUTE

A networking and Linux learning site. Static, local-first, built with Vite, TypeScript, and three.js. Spec-driven: nothing is built until the specs are approved.

## Start

1. Create a new repo and copy this folder into it.
2. Open the folder in Claude Code. `CLAUDE.md` loads automatically.
3. Paste `prompts/00-clarify.md` as your first message. Answer or approve, then move to the next prompt.

Using Claude Projects instead of Claude Code: put `CLAUDE.md` in the project instructions, and upload `specs/` and `prompts/` as project knowledge. `NULL-ROUTE-all-in-one.md` is the same material in one file.

## Phases

| Phase | Prompt | Output | Gate |
| --- | --- | --- | --- |
| 0 Clarify | `prompts/00-clarify.md` | Questions and conflicts, no files | You answer |
| 1 Requirements | `prompts/01-requirements-critique.md` | Failing requirements, draft CL entries | You approve entries |
| 2 Plan | `prompts/02-plan-check.md` | Requirement to component gaps | You approve entries |
| 3 Tasks | `prompts/03-tasks-check.md` | Task problems | You approve entries |
| 4 Build | `prompts/04-implement.md` | Code, one slice group at a time | Drift review per group |
| Any | `prompts/05-drift-review.md` | Satisfied, deferred, or changed per requirement | You approve entries |
| Any | `prompts/06-spec-change.md` | Approved spec change applied | You read the diff |
| Later | `prompts/07-add-platform.md` | Junos or FortiOS spec change | You approve |

## Folder map

| Path | Purpose |
| --- | --- |
| `CLAUDE.md` | Standing rules, loaded every session |
| `STATUS.md` | Current phase and task, updated by the agent |
| `specs/` | The specification. Start at `specs/README.md` |
| `prompts/` | One prompt per step |
| `content/` | Your curriculum. The agent never writes here |
| `fixtures/` | Sample content for the vertical slice, marked as fixture |
| `plans/` | Exported study plans |

## Deploy

Target is Cloudflare Pages, free plan. Connect the repo, build command `npm run build`, output directory `dist`. Do this in group A of the vertical slice (task T56a). Free-plan limits and the CI budget check are in `specs/design.md`.

## What you write

Everything in `content/`: concepts, platform views, cards, labs, blueprints, and the references for each. The agent builds the platform and uses `fixtures/` for placeholders.

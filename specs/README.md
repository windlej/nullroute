# Specs

The specification for NULL ROUTE, split by concern. Working title. Owner: you. Purpose: a networking and Linux learning site where you learn by researching and teaching, and a practice run at spec-driven development (SDD).

## File map

| Layer | Files |
| --- | --- |
| Intent | `constitution.md`, `vision.md`, `visual-identity.md` |
| Spec | `requirements.md`, `content-schema.md`, `curriculum.md`, `labs.md`, `scoring.md` |
| Plan | `design.md` |
| Tasks | `tasks.md` |
| Ops | `risks.md`, `change-log.md`, and `../prompts/` |
| References | `reference/` (design images and `style-preview.html`) |

Intent changes rarely. Spec says what the system must do, in testable form. Plan says how. Tasks are small steps tied to requirement IDs.

## The loop

1. Change upstream first. If building reveals a spec problem, edit the spec, log it in `change-log.md`, then fix the code.
2. Every task cites requirement IDs. Every requirement has a verification: a test, a demo script, or an inspection.
3. A slice is not done until you run a drift review (`../prompts/05-drift-review.md`): walk each requirement it touched and mark it satisfied, deferred, or changed.
4. You write all curriculum. The agent builds the platform and never authors lessons, cards, references, or rubrics.

## Practice exercises worth doing on purpose

- Before any code, write one acceptance test (plain English is fine) for five random requirements. If you can’t, the requirement is too vague. Rewrite it.
- After the vertical slice, delete one requirement and see which tasks and files become unjustified. That is traceability working.
- Make one deliberate spec change mid-build and walk it through the layers with `../prompts/06-spec-change.md`.
- Apply CL-001 in `change-log.md` yourself. It is deliberately left open.

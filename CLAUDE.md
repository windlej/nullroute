# NULL ROUTE: standing rules

At the start of every session, read this file, then `STATUS.md`. Update `STATUS.md` after every gate and every task.

## Source of truth

The specification is in `specs/`. Start with `specs/README.md`. If code, a prompt, or this file disagrees with `specs/`, stop and ask. Never resolve a conflict silently.

## Working mode

- Spec-driven development. No application code until I approve the specs, plan, and tasks. Stop at each gate and wait.
- Change upstream first: spec, then plan, then tasks, then code. Record every spec change as a CL-### row in `specs/change-log.md` and wait for my approval before applying it.
- Every task cites requirement IDs. Every requirement needs a verification.
- For anything in `src/core`, write the test first. Show it failing, then passing.
- Ask at most 5 questions at a time.
- One task at a time. Touch only the files the task lists.

## Decisions already made

- Name: NULL ROUTE.
- Platforms: Linux hosts and Cisco IOS in the initial build. Junos and FortiOS are roadmap only: the schema accepts them, with no drivers and no UI.
- I write all curriculum. You build the platform. Placeholder content goes in `fixtures/` and is marked as fixture. Never write real lessons, cards, rubrics, references, or lab walkthroughs in `content/`.
- Stack: Vite, TypeScript strict, Svelte 5 (unless I change it in Phase 0), three.js used directly, Dexie, ts-fsrs, zod, Vitest, Playwright. Static site, no backend. Ask before adding any other dependency.
- Hosting: Cloudflare Pages, free plan. No Workers, Functions, KV, D1, or paid service. Keep the deploy under 20,000 files and 25 MiB per file. Build in CI and deploy from main only.
- Everything must build, test, and run with no paid service or API key.

## Hard rules

- `src/core` is pure TypeScript. No imports from `ui`, `scene`, or `data`. Enforce with lint.
- No network request carries user data. The app never fetches documentation sites. It only links to them.
- Copy: no landing page, hero, greetings, exclamation marks, emoji, or filler. All UI strings live in one strings file with themed and plain variants. Facts and numbers over adjectives. Lint enforces it.
- Style: Y2K, flat and printed. Light theme, 2 px ink outlines, hard offset shadows, pixel patterns. No gradients, blur, glow, bloom, fog, or green; the style lint enforces it. Three intensity levels (Plain, Print, Static). Plain must stay fully usable. Honor reduced motion. Never show state by color alone. References are in `specs/reference/`: take shapes and layout, never their text.
- You cannot run real Cisco IOS. Any IOS golden output you write is synthetic. Mark each file `status: unverified`, never call it verified, and list them in reports. I will replace them with captured output.
- Do not invent facts about RFCs, vendor documentation, or URLs. Placeholder references use example.com and are marked as placeholders.
- Do not copy vendor documentation text into the repo. Store titles and URLs only.

## Reporting

After each task, report in this format and nothing else:

```
Task: T##
Requirements: IDs satisfied
Files: changed files
Verification: command and result
Spec problems: none, or a list
```

No praise, no recap of effort. If something is unclear, say so.

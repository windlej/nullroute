# Risks and open questions

## Risks

1. **Simulator scope creep.** Mitigation: the tier list, the explicit “not simulated” message, golden tests, and writing labs only against supported commands.
2. **Content is the bottleneck.** You write everything, so the platform will be ready before the curriculum is. Mitigation: the authoring dashboard (CNT-06) and write-time estimates in the plan builder.
3. **Style versus legibility.** Y2K poster styling leans toward busy and low contrast. Mitigation: the Plain level, contrast targets, and display and pixel faces never used for sentences.
4. **3D accessibility and performance.** Mitigation: 2D built first, render-on-demand, instancing, reduced-motion path.
5. **Self-scoring bias.** Mitigation: observable rubric items, the calibration view, and a decaying teach-back score.
6. **Your own errors in the content.** You are researching as you write. Mitigation: linked references, verified dates, open_questions, and golden files captured from real systems.
7. **Fixtures becoming the curriculum.** Mitigation: constitution rule 1 and the production build warning.
8. **Building the planner too early.** Mitigation: it is V1 and waits for the slice.
9. **Spec rot.** Mitigation: the drift review at the end of every slice group.
10. **IOS output drifts by release.** CLI syntax and output change between releases. Mitigation: pin one release, capture golden output from it, and link to vendor documentation instead of copying it.
11. **Platform sprawl.** Three vendors multiply content and driver work. Mitigation: the roadmap gates, vendor-neutral concepts with platform views, and one driver interface.
12. **Link rot and RFC churn.** Mitigation: verified dates, the link checker, and `obsoleted_by`.
13. **Copy drifting back to filler.** Mitigation: the strings file, the banned-pattern lint, and the quiet-by-default home.
14. **Free-tier ceilings.** 500 builds a month, 20,000 files, 25 MiB per file. Mitigation: deploy from main only, the CI budget check (NFR-04), and content bundled into a few files.
15. **Synthetic IOS output mistaken for real.** The agent cannot run IOS, so early golden files are synthetic. Mitigation: `status: unverified` headers, listed in every drift review, replaced with captured output.
16. **Reference images drifting back in.** The reference images carry slogans, greetings, and a green fill that conflict with the copy and palette rules. Mitigation: `reference/README.md` lists what to leave behind, the copy lint (VOX-05), and the style lint (STY-05).

## Open questions

1. Is this open-ended learning, or aimed at a specific role or cert? That decides whether blueprints are central.
2. Which reference distro for the simulator and golden files (Debian, Ubuntu, a RHEL-family)? It decides which firewall and network tooling you learn first.
3. How many hours per week do you realistically have? The plan builder and the whole timeline depend on it.
4. Svelte, or would you rather practice with Preact?
5. Which intensity should be the default when you first open the app: Plain, Print, or Static?
6. Resolved: Linux stays as the host platform next to IOS (CL-005).
7. Which Cisco release will you pin (IOS or IOS XE, and which version), and what will you capture golden output from: a lab image, real gear, or an emulator? Cisco Modeling Labs Free (5 nodes, single user, no cost) is one no-cost option. Check its image license terms before committing captured output to the repo.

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
10. **Router output drifts by release.** FRR's CLI and output change between versions. Mitigation: pin the FRR version from the Debian 13 package, capture golden output from it, and link to documentation instead of copying it.
11. **Platform sprawl.** Three roadmap platforms (IOS, Junos, FortiOS) multiply content and driver work. Mitigation: the roadmap gates, vendor-neutral concepts with platform views, and one driver interface.
12. **Link rot and RFC churn.** Mitigation: verified dates, the link checker, and `obsoleted_by`.
13. **Copy drifting back to filler.** Mitigation: the strings file, the banned-pattern lint, and the quiet-by-default home.
14. **Free-tier ceilings.** 500 builds a month, 20,000 files, 25 MiB per file. Mitigation: deploy from master only, the CI budget check (NFR-04), and content bundled into a few files.
15. **Synthetic output mistaken for real.** The agent cannot capture Debian 13 or FRR output, so early golden files for both drivers are synthetic. Mitigation: `status: unverified` headers, listed in every drift review, replaced with captured output.
16. **Reference images drifting back in.** The reference images carry slogans, greetings, and a green fill that conflict with the copy and palette rules. Mitigation: `reference/README.md` lists what to leave behind, the copy lint (VOX-05), and the style lint (STY-05).

## Open questions

1. Is this open-ended learning, or aimed at a specific role or cert? That decides whether blueprints are central.
2. Resolved: Debian 13 is the reference distro (CL-010).
3. How many hours per week do you realistically have? The plan builder and the whole timeline depend on it.
4. Resolved: Svelte 5 (CL-009).
5. Resolved: Print is the default intensity (CL-016).
6. Resolved: Linux stays as the host platform next to IOS (CL-005).
7. Resolved: routers run FRR on Debian 13, with golden output captured there at no cost. Cisco IOS (IOSv) moves to the roadmap (CL-011).

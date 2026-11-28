# Constitution

Non-negotiables. Any plan or task that violates one is rejected.

1. **The author owns the curriculum.** The platform ships zero real educational content. Placeholder content lives in `/fixtures` and is marked as fixture everywhere it appears.
2. **Practical first.** Every concept answers: when would I use this, how does it break, how do I fix it. Theory earns its place by serving those three.
3. **Truth in simulation.** The lab simulator documents exactly what it fakes. If it cannot reproduce a command’s real behavior, it refuses with an explicit “not simulated” message instead of inventing output.
4. **State over strings.** Labs are graded by asserting on simulated network and system state, never by matching typed text.
5. **Honest scoring.** Reading earns nothing. Mastery moves only from retrieval, lab performance, and teach-back.
6. **Local-first and diffable.** No accounts, no backend. Everything you author is plain text in git. Progress lives in the browser and exports as JSON.
7. **Style is a skin, not structure.** Every screen works with the theme turned down to Plain, with reduced motion, and without the 3D view.
8. **Pure core.** Scheduling, scoring, planning, and simulation are plain TypeScript with no DOM or three.js imports, so they can be unit tested.
9. **Thin slices, always demoable.** No phase ends with the app in a state you can’t show.
10. **Cite your claims.** Concepts and labs carry linked references (RFCs, man pages, vendor documentation) with a last-verified date, because you are researching as you write.
11. **Say less.** UI copy states facts and numbers. No greetings, hype, filler, or decorative sentences. The scene carries the meaning and text only labels it. (VOX-01 to VOX-09)
12. **One platform at a time.** The initial build covers Linux hosts and FRR routers (on Debian 13) only. Cisco IOS, Junos, and FortiOS stay on the roadmap until the platform driver interface has held steady through two slices. (PLT-01 to PLT-09)
13. **Free to run.** Building, testing, deploying, and using the site needs no paid service, API key, or server. (NFR-04, NFR-05)

# Requirements

Format: EARS style (“When X, the system shall Y”). Priority tags: **[MVP]** in the vertical slice, **[V1]** next, **[LATER]** parked. Each has an ID for traceability. A letter suffix (CNT-02a) marks one part of a split requirement. Citing the bare ID (CNT-02) means all of its parts.

## Definitions

- **Study day:** runs from the rollover hour to the next rollover hour, in local time. The rollover hour is a setting, default 04:00. The queue, burying, the streak, and daily snapshots all use it.

## Content (CNT)

- **CNT-01 [MVP]** When the build runs, the system shall validate every concept, platform view, card, lab, plan template, and blueprint file against its schema and fail with the file path and field name for each error.
- **CNT-02a [MVP]** When the build runs, the system shall fail on a prerequisite that names a nonexistent concept ID, reporting the file path and the ID.
- **CNT-02b [MVP]** When the build runs, the system shall fail on a prerequisite cycle, reporting the full cycle path.
- **CNT-03 [MVP]** The system shall reject any card or lab that references a nonexistent concept.
- **CNT-04a [MVP]** Authored content shall live in `/content` and placeholder content in `/fixtures`.
- **CNT-04b [MVP]** When a production build bundles a file from `/fixtures` or a file with `fixture: true`, the build shall print a warning.
- **CNT-05a [MVP]** A concept shall have a `status` of draft, review, or published.
- **CNT-05b [MVP]** When the build runs, the system shall fail on a published concept that lacks any of: a `why_it_matters` field; the Use it, Break it, and Fix it sections; a rubric; at least three cards; at least one card of type predict-the-output or troubleshoot. The primary-reference rule is REF-02.
- **CNT-06a [V1]** The authoring dashboard shall show concept counts by status.
- **CNT-06b [V1]** The authoring dashboard shall list concepts with no cards.
- **CNT-06c [V1]** The authoring dashboard shall list concepts with no rubric.
- **CNT-06d [V1]** The authoring dashboard shall list labs with a pool fault whose solution script does not pass.
- **CNT-06e [V1]** The authoring dashboard shall list references whose verified date is older than a configurable age.
- **CNT-07 [V1]** In dev mode, saving a content file shall refresh the app without a full reload.
- **CNT-08 [MVP]** The concept page shall show the concept's `why_it_matters`, its body sections rendered from Markdown, and each enabled platform view tagged with its platform.

## References (REF)

- **REF-01a [MVP]** A concept, platform view, or lab may declare references. Each has a `key`, a `type` (rfc, standard, man, vendor, book, other), a `title`, a `url`, a `role` (primary, reference, further), and a `verified` date, plus optional `section` and `placeholder`.
- **REF-01b [MVP]** The validator shall reject a reference URL that is not https.
- **REF-01c [MVP]** For type rfc, the validator shall require an RFC number and shall reject a URL that does not contain `/rfc` followed by that number and then the end of the URL, `#`, or `.`.
- **REF-01d [MVP]** The validator shall reject a reference `key` that repeats within a concept and its platform views.
- **REF-02 [MVP]** A published concept shall have at least one primary reference.
- **REF-03a [MVP]** The concept page shall show one References panel, grouped by role, that merges the concept’s references with those of each enabled platform view. Each platform view entry is tagged with its platform.
- **REF-03b [MVP]** The lab page shall show the lab’s references in a panel grouped by role.
- **REF-03c [MVP]** Each References panel entry shall show a type badge, the title, the `section` when present, and the verified date.
- **REF-03d [MVP]** Reference links shall open in a new tab with `rel="noopener noreferrer"`.
- **REF-04a [MVP]** When the build runs, the system shall fail on a card `ref` that matches no reference `key` in its concept or that concept’s platform views.
- **REF-04b [MVP]** After the answer is revealed, a card with a `ref` shall show a Source link to that reference.
- **REF-05 [MVP]** The app stores link metadata only. It does not fetch or cache documentation text, and it makes no request to documentation sites except when the user opens a link (DAT-03).
- **REF-06a [V1]** `npm run check-links` shall report URLs that do not respond.
- **REF-06b [V1]** `npm run check-links` shall report references whose verified date is older than a configurable age.
- **REF-06c [V1]** Neither `npm run build` nor the app shall run the link checker.
- **REF-07 [V1]** An RFC reference may record `obsoleted_by`. When the build runs, the validator shall warn, without failing, when a primary reference is obsoleted.
- **REF-08 [V1]** A vendor reference may carry a `release` so the Source link names the software release it documents.

## Platforms (PLT)

- **PLT-01 [MVP]** The concept schema shall have no fields for commands, output, or platform quirks. Those fields exist only in the platform view schema, so a concept file that carries them fails validation.
- **PLT-02a [MVP]** The platform enum shall be linux, frr, ios, junos, fortios.
- **PLT-02b [MVP]** Files for ios, junos, and fortios shall validate and be left out of the content bundle.
- **PLT-02c [MVP]** A setting shall list the enabled platforms, chosen from the shipped platforms (linux, frr). The default enables both.
- **PLT-03a [MVP]** The validator shall reject a lab node without an `os`.
- **PLT-03b [MVP]** A lab node may declare `routing: frr`.
- **PLT-03c [MVP]** The simulator shall run a node’s shell through the Linux driver and, on a node with `routing: frr`, hand input to the FRR driver after `vtysh` until it exits.
- **PLT-04a [MVP]** The FRR driver shall implement the exec, global configuration, and interface configuration modes of the pinned FRR release, with that release’s prompt for each.
- **PLT-04b [MVP]** The FRR driver shall accept unambiguous command abbreviations, matched against the full keyword tree of each mode.
- **PLT-04c [MVP]** The FRR driver shall print the pinned release’s messages for unknown, incomplete, and ambiguous input, as recorded in golden files.
- **PLT-05a [V1]** The FRR driver shall keep the running and saved configurations separately.
- **PLT-05b [V1]** `write memory` shall save the running configuration.
- **PLT-05c [V1]** Restarting FRR (`systemctl restart frr`) shall restore the saved configuration.
- **PLT-05d [V1]** A state objective may target the running or the saved configuration.
- **PLT-06a [MVP]** A card shall carry a `platform`, default any.
- **PLT-06b [MVP]** The review queue and due counts shall leave out cards whose platform is disabled.
- **PLT-06c [MVP]** Cards whose platform is disabled shall be left out of R, R_seen, and M, as suspended cards are. Concept nodes stay on the map.
- **PLT-07 [LATER]** Cisco IOS driver (IOSv): user EXEC, privileged EXEC, global and interface configuration modes with their prompts, abbreviations, IOS error messages, running and startup configuration, and `reload`.
- **PLT-08 [LATER]** Junos driver: hierarchical configuration, candidate and committed states, `commit`, `show | compare`, `rollback`.
- **PLT-09 [LATER]** FortiOS driver: `config`, `edit`, `next`, `end` tree navigation and firewall policy objects.

## Spaced repetition (SRS)

- **SRS-01 [MVP]** The system shall schedule cards with FSRS (ts-fsrs). A rating of Again, Hard, Good, or Easy shall update due date, stability, and difficulty.
- **SRS-02 [MVP]** The queue for the current study day shall present at most N due reviews (default 100), then at most M new cards (default 10). Both caps are configurable.
- **SRS-03 [MVP]** The queue shall not show more than three consecutive cards from one concept unless the user filtered to that concept.
- **SRS-04 [MVP]** Each review shall store its timestamp, its rating, the response time in milliseconds from card shown to rating chosen, and the pre-answer confidence (1 to 5) or null.
- **SRS-05 [MVP]** The system shall support card types: recall, predict-the-output, and troubleshoot (multi-step reveal).
- **SRS-06a [V1]** The user shall be able to suspend a card. A suspended card leaves the queue and R until it is unsuspended.
- **SRS-06b [V1]** The user shall be able to bury a card. A buried card leaves the queue until the next study day.
- **SRS-07a [V1]** When a card lapses a configurable number of times (default 8), the system shall flag it as a leech.
- **SRS-07b [V1]** A card flagged as a leech shall show a prompt to rewrite it.

## Labs (LAB)

- **LAB-01 [MVP]** A lab shall be one declarative file defining topology, faults, story, ordered objectives, hints, and a solution (see `content-schema.md`).
- **LAB-02 [MVP]** The simulator shall execute only commands on the documented supported list. Anything else shall print an explicit “not simulated” message naming the command.
- **LAB-03 [MVP]** Objectives shall be graded by predicates over simulated state, by runtime events, or by a multiple-choice answer key, never by matching typed text.
- **LAB-04 [MVP]** The user shall be able to reset a lab at any time to its starting state: the healthy topology with the active fault applied.
- **LAB-05a [MVP]** Each lab shall offer three hint levels, revealed in order.
- **LAB-05b [MVP]** Each hint used shall lower the lab score as defined in `scoring.md`.
- **LAB-05c [MVP]** Using hints shall never block completion.
- **LAB-06a [MVP]** Each fault in a lab’s pool shall ship a solution script.
- **LAB-06b [MVP]** CI shall replay each solution script against its fault and assert that all objectives pass.
- **LAB-07 [MVP]** The lab UI and the scene shall reach the simulator only through the `LabRuntime` interface in `design.md`. A lint rule shall enforce it.
- **LAB-08a [MVP]** The lab view shall show the topology in 3D.
- **LAB-08b [MVP]** The lab view shall show the topology in 2D.
- **LAB-08c [MVP]** When ping runs, the lab view shall animate each hop.
- **LAB-09a [V1]** After completing a lab, the user shall be prompted for a postmortem (cause, evidence, fix, prevention).
- **LAB-09b [V1]** The user shall self-score the postmortem against the lab’s rubric, and the score shall be stored.
- **LAB-13a [MVP]** The app shall list every lab with its title, stage, difficulty, and estimated minutes, and open a lab when the user selects it.
- **LAB-13b [MVP]** A concept page shall link to each lab whose `concepts` list includes that concept.
- **LAB-14 [MVP]** The supported-command list in `labs.md` shall be generated from the driver registries and the pinned versions, written to `docs/supported-commands.md`, and shown in the app at `#/help/supported`. A check shall fail when a registered command is missing from the generated file.
- **LAB-10 [V1]** Sabotage mode shall pick faults from the lab’s fault pool using a seed, display the seed, and replay identically from the same seed.
- **LAB-11a [V1]** The system shall store each lab session’s command transcript, recording the time, node, driver (linux or frr), and command for each line.
- **LAB-11b [V1]** Lab transcripts shall be included in the progress export (DAT-02a).
- **LAB-12 [V1]** The lab view shall animate packets when traceroute or curl run.

## Scoring (SCR)

- **SCR-01 [MVP]** Concept mastery shall be a weighted blend of retrievability, lab score, and teach-back score, with weights configurable (see `scoring.md`).
- **SCR-02 [MVP]** Viewing or reading shall never change mastery.
- **SCR-03a [MVP]** For a concept with a rubric, the system shall let the user enter an explanation before the rubric is shown.
- **SCR-03b [MVP]** After the explanation is entered, the system shall show the rubric and let the user tick key points and misconceptions.
- **SCR-03c [MVP]** The system shall store the explanation text, the ticks, the score defined in `scoring.md`, and a timestamp.
- **SCR-04a [MVP]** The dashboard shall show mastery per domain.
- **SCR-04b [MVP]** The dashboard shall show the ten weakest concepts.
- **SCR-04c [MVP]** The dashboard shall show the streak: the number of consecutive study days, ending with the current or the previous study day, that each have at least one review.
- **SCR-05 [V1]** The system shall show a calibration view comparing pre-answer confidence to actual accuracy.
- **SCR-06a [V1]** The system shall compute readiness against user-defined blueprints as defined in `scoring.md`.
- **SCR-06b [V1]** Blueprint readiness shall show coverage beside it, never merged into it.
- **SCR-06c [V1]** Blueprint readiness shall show retention beside it, never merged into it.
- **SCR-07 [V1]** On the first app load of a study day, the system shall store one mastery snapshot per concept. Missed days are not backfilled.
- **SCR-08 [V1]** The dashboard shall show a retention trend from the daily snapshots.
- **SCR-09a [V1]** Teach-back shall re-queue on the ladder in `scoring.md`: 1, 7, 30, and 90 days from the latest teach-back. A score of 0.6 or more moves one step up, a score below 0.6 resets to step 1, and the step stays at 90 once reached.
- **SCR-09b [V1]** A teach-back shall be due when its ladder date has passed. A concept never taught back is not due. The status strip shall show the count of due teach-backs.
- **SCR-10a [V1]** After a teach-back is saved, the result shall show key points hit over total, misconceptions ticked, and the score to 2 decimals.
- **SCR-10b [V1]** When a concept’s latest teach-back ticked a misconception, the concept shall carry a misconception mark in the scene and in the list, with a text label in the list, until a later teach-back ticks none.

## Study plans (PLN)

- **PLN-01 [V1]** The user shall be able to take a diagnostic built from authored cards in chosen tracks. Each diagnostic answer shall be recorded as that card’s first review (SRS-01), so starting mastery comes from retrieval only.
- **PLN-02 [V1]** The plan builder shall accept goal, tracks, weekly hours, and an optional deadline.
- **PLN-03a [V1]** The generated plan shall respect prerequisite order.
- **PLN-03b [V1]** The generated plan shall state, per item, why it is included.
- **PLN-04a [V1]** The plan shall reserve weekly time for reviews.
- **PLN-04b [V1]** The plan shall schedule teach-back one to two days after a concept is first studied.
- **PLN-05 [V1]** When a plan week ends with scheduled items not done, the system shall offer to extend the deadline, trim stretch items, or raise weekly hours, and shall never drop an item unless the user chooses to.
- **PLN-06a [V1]** Plans shall export as plain YAML.
- **PLN-06b [V1]** A hand-edited plan YAML file shall import. An invalid file shall fail with the file and field name.

## Map and interface (MAP, STY, A11Y)

- **MAP-01 [MVP]** The 3D view shall render concepts and prerequisites with the health states in `visual-identity.md`.
- **MAP-02 [MVP]** The 2D list or table view shall expose the same data as the 3D view, including health, mastery, and due counts.
- **MAP-03 [MVP]** The map shall support three zoom levels: all domains, one domain, one concept.
- **MAP-04a [MVP]** When a link or node meets the raise conditions in `scoring.md`, the system shall raise an outage, and it shall clear the outage on the clear conditions there, including the passing-review rule (CL-084).
- **MAP-04b [MVP]** An Outages panel shall list active incidents (`scoring.md`) sorted by incident blast radius, each with its member outages (CL-083).
- **MAP-04c [MVP]** Each incident shall offer the fix paths in `scoring.md` per cause, in fix order: review the concept’s due cards, run its lab, or redo its teach-back.
- **MAP-04d [V1]** Each incident shall show its roots, opened time, time open, and state (Open or Working).
- **MAP-04e [V1]** The Outages panel shall show a log of cleared outages, newest first, with raised time, cleared time, and time open, read from the `outages` table.
- **MAP-04f [V1]** For each incident root, the Outages panel shall show an estimate, labeled as one: how many member outages would meet their clear condition if every due card of the root were reviewed now and rated Hard or better. The estimate shall be a pure function in `src/core` and shall write nothing.
- **MAP-04g [V1]** When the last outage of an incident clears, the system shall raise a map event (MAP-13, A11Y-05) naming the root, the outage count, and the time open.
- **MAP-05 [MVP]** three.js and the scene code shall ship in a separate chunk that is requested only after the 2D view has rendered.
- **MAP-07 [MVP]** The 3D view shall show each concept node's type as a mesh shape, taken from its domain's `default_node_type`.
- **MAP-08 [MVP]** When the user hovers or keyboard-focuses a concept, in the scene or in the list, the system shall highlight its transitive prerequisites and its transitive dependents (blast radius) and dim every other node and link, in the scene and in the list. Highlight and dim transitions shall be stepped: 3 steps at 4 steps per second, no easing. Under reduced motion the change is instant.
- **MAP-09a [MVP]** When a review is stored, the system shall send a packet from the reviewed concept along each link to its dependents, hop by hop through its transitive dependents, at 4 steps per hop and 4 steps per second. Each dependent's displayed health, in the scene and in the list, shall update when its packet arrives. Under reduced motion no packet is drawn and every state changes at once.
- **MAP-09b [V1]** When a lab run completes, the system shall send packets as in MAP-09a from each concept in the lab’s `concepts` list. A concept reachable from two sources is released on its shortest hop.
- **MAP-09c [V1]** When a teach-back is stored, the system shall send packets as in MAP-09a from its concept.
- **MAP-09d [V1]** An event raised while the scene is not shown shall play the next time the Grid or Review scene is shown in the same session. Lab completion and a saved teach-back shall offer a link to the Grid.
- **MAP-10 [MVP]** A forecast scrubber from 0 to 90 days shall show projected health, mastery, and active outage count at now plus N days, assuming no further reviews, labs, or teach-backs. The projection shall be a pure function in `src/core` and shall write nothing to the database. The scrubber label shall show the projected date and the projected outage count. At 0 days the projection equals the current state.
- **MAP-11 [MVP]** The scene shall be the primary surface: a full-bleed canvas behind the Grid and the Review queue, framed so the graph fills the area not covered by windows. The concept list, outages, and filters shall live in window frames (STY-08) over it. At a viewport width under 900 px the list is the default view, the scene is opened by a toggle, and the scene chunk is not requested until then. Nodes read as objects: 2 px-equivalent ink outline, flat fill, hatch for Aging and Locked, solid vermilion with an X for Down.
- **MAP-12a [V1]** Selecting a concept, in the scene or the list, shall open a node console window showing its health state with its mark, M, the R, L, and T components each as a number or `none` when the concept lacks it, due count, blast radius, the active outages that involve it, and its teach-back ladder step and next date.
- **MAP-12b [V1]** The node console shall offer: review the concept’s due cards with the count, each lab whose `concepts` list includes it, teach-back when it has a rubric, and the concept page.
- **MAP-12c [V1]** Enter on a focused row shall open the node console, and Escape shall close it and return focus to the row. Double-click on a row and the console’s concept link open the concept page.
- **MAP-13a [V1]** When a concept’s displayed health state changes on a map event, the scene and the list shall show a stamp naming the old and new state and the M change to 2 decimals (`AGING > HEALTHY +0.14`), stamped in 2 steps at 4 steps per second and kept until the next map event or until the user leaves the view. Under reduced motion it appears without steps.
- **MAP-13b [V1]** When an outage clears, its spark shall be replaced by a CLEARED sticker with its time open (raised to cleared) in d, h, and min, kept until the user leaves the view.
- **MAP-13c [V1]** On packet arrival, the node’s ring ornament shall step out one ring for one step. None at Plain or under reduced motion.
- **MAP-14 [V1]** The Outages view shall show the scene. Selecting an incident shall highlight its concepts as MAP-08 does and fit the camera to them; this is user input under the no-drift rule. The Grid’s outage window shall list incidents the same way.
- **MAP-06 [V1]** The 3D view shall render 300 nodes with a 95th-percentile frame time of 16.7 ms or less on the target machine named in `design.md`.
- **STY-01 [MVP]** The system shall provide the intensity dial (0 Plain, 1 Print, 2 Static), defaulting to 1 Print.
- **STY-02 [MVP]** The system shall provide a plain-labels toggle that swaps themed names for plain ones.
- **STY-03a [MVP]** App CSS shall use flat fills only: no gradients, no blur, and no glow (enforced by STY-05).
- **STY-03b [MVP]** The 3D scene shall use no fog, no post-processing passes, and flat materials only.
- **STY-04a [MVP]** The default theme shall be light, using the color tokens in `visual-identity.md`.
- **STY-04b [MVP]** No color token may have a hue from 75 to 165 degrees with saturation above 15 percent.
- **STY-05 [MVP]** A style lint shall fail the build on gradient functions, blur in `box-shadow`, `text-shadow`, or `filter`, and `backdrop-filter` in app CSS, and on any `<style>` block in a `.svelte` file (all app CSS lives in `src/styles/`).
- **STY-06a [MVP]** Ticker and band elements shall show live values only (due, outages, blast radius, streak, teach-backs due) and, from V1, the last 5 map events, each as time, kind, target, and new state (CL-082).
- **STY-06b [MVP]** Ticker and band elements shall pause on hover and on focus.
- **STY-06c [MVP]** Under reduced motion, ticker and band elements shall render static.
- **STY-07 [MVP]** Every control (nav links, buttons, selects, inputs, checkboxes, range inputs, tables, links) shall be styled from the tokens in `visual-identity.md`, with no browser-default appearance: 2 px ink outline, token fill, token font, cobalt focus ring. A Playwright check on computed styles and screenshots verifies it.
- **STY-08 [MVP]** Panels shall be retro window frames: 2 px ink outline, a title bar with a label and three square buttons, a hard offset shadow from Print up, and a flat fill. The first button collapses and expands the window body and has an accessible name and `aria-expanded`; the other two are inert ornaments hidden from assistive technology in the MVP. Dragging is V1.
- **STY-09 [MVP]** When a status readout value or a node console value (MAP-12a) changes, its digits shall flip in 3 steps at 4 steps per second. Flips run only at Static and never under reduced motion; at Plain and Print the value changes at once.
- **A11Y-01 [MVP]** Each action in the 3D action list in `design.md` shall have a 2D equivalent that works by keyboard alone and has an accessible name.
- **A11Y-02 [MVP]** When the OS prefers reduced motion, the system shall disable flicker, glitch, jitter, scrolling tickers, the Aging blink, the Down shake, and packet animation, replacing them with static state indicators.
- **A11Y-03 [MVP]** No element shall flash more than three times per second.
- **A11Y-04 [MVP]** Health shall never be conveyed by color alone.
- **A11Y-05 [V1]** Each map event (health state change, outage raise, outage clear, incident clear) shall be announced in one polite live region as one line of facts, such as `Link subnetting > routing cleared after 2 d 4 h`.

## Voice and information design (VOX)

- **VOX-01a [MVP]** The app shall open on the last view used, or on the Grid when there is none.
- **VOX-01b [MVP]** The app shall have no landing page, hero banner, or welcome modal.
- **VOX-02 [MVP]** UI strings shall pass the copy lint in VOX-05b.
- **VOX-03 [MVP]** Each empty-state string shall say what is empty and have a paired action string for the one action that fills it. A strings-file test shall fail when the pair is missing.
- **VOX-04 [MVP]** Each error string shall have three parts: what failed, where, and how to fix it. A strings-file test shall fail when a part is missing.
- **VOX-05a [MVP]** All app strings shall live in one strings file with themed and plain variants. Simulator output, including the LAB-02 not-simulated message, is exempt and lives with the simulator.
- **VOX-05b [MVP]** A lint step shall fail the build on exclamation marks, on emoji (Unicode Extended_Pictographic), and on a configurable banned-word list (defaults: hello, welcome, awesome, amazing, journey, unlock, supercharge, seamless, dive in, let’s, congratulations).
- **VOX-05c [MVP]** The copy lint shall not apply to simulator output.
- **VOX-06 [MVP]** A string of kind instruction or error shall have identical themed and plain variants. A strings-file test shall enforce it.
- **VOX-07 [MVP]** Map emphasis shall rise in this order: Healthy, Locked, Unseen, Aging, Down, in outage. Healthy items render as an outline only and stay still.
- **VOX-08 [MVP]** Every status readout (due, outages, blast radius, streak, teach-backs due, next due, mastery) shall show a number with a unit, or a timestamp. A health state name may accompany the number but never replace it.
- **VOX-09 [V1]** A content style check shall warn, without failing, on phrases from a configurable warn-list in authored content.

## Data (DAT) and quality (NFR)

- **DEV-01 [MVP]** `npm run dev:demo` shall start the dev server with a fixture progress file loaded into a separate IndexedDB database (`nullroute-demo`), so every health state and at least one outage appear. The fixture file is marked `fixture: true`, its times are relative to load time, and production builds contain neither the fixture nor the demo database name; `npm run build` fails if they do.

- **DAT-01 [MVP]** Progress shall persist in IndexedDB and survive reload.
- **DAT-02a [MVP]** The user shall be able to export all progress as versioned JSON.
- **DAT-02b [MVP]** The user shall be able to import a progress export.
- **DAT-02c [MVP]** When an imported export has an older version, import shall run migrations.
- **DAT-02d [MVP]** The export shall record the content hash of the bundle it was made against.
- **DAT-03 [MVP]** The app shall make no network requests carrying user data.
- **DAT-04 [MVP]** When a content ID with stored progress no longer exists in the bundle, the system shall keep that progress and flag it as orphaned.
- **NFR-01a [MVP]** Each core module (SRS, scoring, planner, simulator) shall have a unit test file.
- **NFR-01b [MVP]** `src/core` shall import nothing from `ui`, `scene`, or `data`, and shall use no DOM or three.js APIs. A lint rule shall enforce it.
- **NFR-02 [V1]** Playwright shall cover at least: review a card and see health change, complete a lab objective, export then import progress.
- **NFR-03a [MVP]** The site shall build to static files.
- **NFR-03b [MVP]** Cloudflare Pages (free plan) shall build and deploy the site from master through its Git integration.
- **NFR-03c [MVP]** Preview deployments shall be off.
- **NFR-04a [MVP]** The production deploy shall stay within the Cloudflare Pages free plan: at most 20,000 files, no file over 25 MiB, and a build under 20 minutes.
- **NFR-04b [MVP]** `npm run build` shall fail when the output reaches 90 percent of the file-count or file-size limit, so the check runs in CI and in the Pages build.
- **NFR-05a [MVP]** Building, testing, deploying, and using the site shall require no paid service, API key, Worker, Function, or server.
- **NFR-05b [MVP]** CI shall hold no secrets.

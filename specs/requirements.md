# Requirements

Format: EARS style (“When X, the system shall Y”). Priority tags: **[MVP]** in the vertical slice, **[V1]** next, **[LATER]** parked. Each has an ID for traceability.

## Content (CNT)

- **CNT-01 [MVP]** When the build runs, the system shall validate every concept, platform view, card, lab, plan template, and blueprint file against its schema and fail with the file path and field name for each error.
- **CNT-02 [MVP]** The system shall reject prerequisite references to nonexistent concept IDs and shall report any cycle with its full path.
- **CNT-03 [MVP]** The system shall reject any card or lab that references a nonexistent concept.
- **CNT-04 [MVP]** The system shall keep user content in `/content` and sample content in `/fixtures`, and shall warn if a production build includes fixtures.
- **CNT-05 [MVP]** Each concept shall have a status of draft, review, or published. A published concept shall have a why-it-matters section, a use-it, break-it, and fix-it section, at least three cards (one predict-output or troubleshoot), a rubric, and at least one primary reference (REF-02).
- **CNT-06 [V1]** The authoring dashboard shall list counts by status, concepts missing cards, concepts missing rubrics, labs without a passing solution script, and references older than a configurable age.
- **CNT-07 [V1]** In dev mode, saving a content file shall refresh the app without a full reload.

## References (REF)

- **REF-01 [MVP]** A concept, platform view, or lab may declare references, each with a type (rfc, standard, man, vendor, book, other), a title, an https URL, a role (primary, reference, further), and a verified date. The validator rejects non-https URLs. For type rfc it requires an RFC number that appears in the URL.
- **REF-02 [MVP]** A published concept shall have at least one primary reference.
- **REF-03 [MVP]** Concept pages, platform views, and lab pages shall show a References panel grouped by role. Each entry shows a type badge, title, section, and verified date. Links open in a new tab with `noopener noreferrer`.
- **REF-04 [MVP]** A card may point to one of its concept’s references. After the answer is revealed, the card shows a Source link to it.
- **REF-05 [MVP]** The app stores link metadata only. It does not fetch or cache documentation text, and it makes no request to documentation sites except when the user opens a link (DAT-03).
- **REF-06 [V1]** `npm run check-links` reports unreachable URLs and references older than a configurable age. It is a separate script, never part of the default build and never run in the browser.
- **REF-07 [V1]** An RFC reference may record `obsoleted_by`. The validator warns when a primary reference is obsoleted.
- **REF-08 [V1]** A vendor reference may carry a `release` so the Source link names the software release it documents.

## Platforms (PLT)

- **PLT-01 [MVP]** Concepts shall be vendor-neutral. Commands, output, and quirks for a platform live in that platform’s view file for the concept.
- **PLT-02 [MVP]** The platform enum shall be linux, ios, junos, fortios. A setting names the enabled platforms (initial build: linux, ios). Files for disabled platforms validate but are not loaded into the app.
- **PLT-03 [MVP]** Each lab node shall declare an `os`. The simulator shall select the matching platform driver.
- **PLT-04 [MVP]** The IOS driver shall implement CLI modes (user EXEC, privileged EXEC, global configuration, interface configuration) with the correct prompt for each, unambiguous command abbreviations, and IOS error messages for incomplete, ambiguous, and invalid input.
- **PLT-05 [MVP]** The IOS driver shall keep running and startup configuration separately. A reload shall restore the startup configuration. A state objective may target either.
- **PLT-06 [MVP]** Cards shall carry a `platform` (default any). The review queue and map shall respect the enabled platforms.
- **PLT-07 [LATER]** Junos driver: hierarchical configuration, candidate and committed states, `commit`, `show | compare`, `rollback`.
- **PLT-08 [LATER]** FortiOS driver: `config`, `edit`, `next`, `end` tree navigation and firewall policy objects.

## Spaced repetition (SRS)

- **SRS-01 [MVP]** The system shall schedule cards with FSRS (ts-fsrs). A rating of Again, Hard, Good, or Easy shall update due date, stability, and difficulty.
- **SRS-02 [MVP]** The daily queue shall present due reviews first, then new cards up to a configurable cap (default 10 new, 100 reviews).
- **SRS-03 [MVP]** The queue shall not show more than three consecutive cards from one concept unless the user filtered to that concept.
- **SRS-04 [MVP]** Each review shall record timestamp, rating, response time, and optional pre-answer confidence.
- **SRS-05 [MVP]** The system shall support card types: recall, predict-the-output, and troubleshoot (multi-step reveal).
- **SRS-06 [V1]** The user shall be able to suspend or bury a card.
- **SRS-07 [V1]** When a card lapses a configurable number of times (default 8), the system shall flag it as a leech and prompt the user to rewrite it.

## Labs (LAB)

- **LAB-01 [MVP]** A lab shall be one declarative file defining topology, faults, story, ordered objectives, hints, and a solution (see `content-schema.md`).
- **LAB-02 [MVP]** The simulator shall execute only commands on the documented supported list. Anything else shall print an explicit “not simulated” message naming the command.
- **LAB-03 [MVP]** Objectives shall be graded by predicates over simulated state or runtime events, not by matching typed text.
- **LAB-04 [MVP]** The user shall be able to reset a lab to its starting state at any time.
- **LAB-05 [MVP]** Labs shall offer a three-level hint ladder. Each hint used reduces the lab score by a configured amount but never blocks completion.
- **LAB-06 [MVP]** Every lab shall ship a solution script. CI shall replay it against the simulator and assert that all objectives pass.
- **LAB-07 [MVP]** The lab runtime shall sit behind a `LabRuntime` interface so a real VM runtime can replace it later.
- **LAB-08 [MVP]** The lab view shall show the topology in 3D and 2D, and shall animate packets when ping, traceroute, or curl run.
- **LAB-09 [V1]** After completing a lab, the user shall be prompted for a postmortem (cause, evidence, fix, prevention) and shall self-score it against the lab’s rubric.
- **LAB-10 [V1]** Sabotage mode shall pick faults from the lab’s fault pool using a seed, display the seed, and replay identically from the same seed.
- **LAB-11 [V1]** The system shall store and allow export of each lab session’s command transcript.

## Scoring (SCR)

- **SCR-01 [MVP]** Concept mastery shall be a weighted blend of retrievability, lab score, and teach-back score, with weights configurable (see `scoring.md`).
- **SCR-02 [MVP]** Viewing or reading shall never change mastery.
- **SCR-03 [MVP]** For each concept, the user shall write an explanation in their own words and self-score against the author’s rubric checklist. Scores shall be stored with timestamps.
- **SCR-04 [MVP]** The dashboard shall show mastery per domain, the ten weakest concepts, streak, and a retention trend.
- **SCR-05 [V1]** The system shall show a calibration view comparing pre-answer confidence to actual accuracy.
- **SCR-06 [V1]** The system shall compute readiness against user-defined blueprints, showing coverage and retention separately.
- **SCR-07 [V1]** The system shall store a daily mastery snapshot for trend charts.

## Study plans (PLN)

- **PLN-01 [V1]** The user shall be able to take a diagnostic built from authored cards in chosen tracks, producing starting mastery estimates.
- **PLN-02 [V1]** The plan builder shall accept goal, tracks, weekly hours, and an optional deadline.
- **PLN-03 [V1]** The generated plan shall respect prerequisite order and shall explain, per item, why it is included.
- **PLN-04 [V1]** The plan shall reserve weekly time for reviews and shall schedule teach-back one to two days after a concept is first studied.
- **PLN-05 [V1]** When the user falls behind, the system shall offer to extend the deadline, trim stretch items, or raise weekly hours, and shall never silently drop items.
- **PLN-06 [V1]** Plans shall be plain YAML that the user can hand-edit and export.

## Map and interface (MAP, STY, A11Y)

- **MAP-01 [MVP]** The 3D view shall render concepts and prerequisites with the health states in `visual-identity.md`.
- **MAP-02 [MVP]** The 2D list or table view shall expose the same data as the 3D view, including health, mastery, and due counts.
- **MAP-03 [MVP]** The map shall support three zoom levels: all domains, one domain, one concept.
- **MAP-04 [MVP]** When retrievability crosses the outage threshold, the system shall raise an outage listed in an Outages panel. Selecting it shall start a scoped review or open the linked lab.
- **MAP-05 [MVP]** The 3D bundle shall load lazily, after the 2D view is usable.
- **MAP-06 [V1]** The 3D view shall hold 60 fps with 300 nodes on a mid-range laptop.
- **STY-01 [MVP]** The system shall provide the intensity dial (0 Plain, 1 Print, 2 Static).
- **STY-02 [MVP]** The system shall provide a plain-labels toggle that swaps themed names for plain ones.
- **STY-03 [MVP]** The UI and the 3D scene shall render with flat fills only: no gradients, no blur or glow, no bloom, and no fog. Depth comes from outlines, hard offset shadows, and patterns.
- **STY-04 [MVP]** The default theme shall be light, using the color tokens in `visual-identity.md`. The palette shall contain no green.
- **STY-05 [MVP]** A style lint shall fail the build on gradient functions, blur in `box-shadow`, `text-shadow`, or `filter`, and `backdrop-filter` in app CSS.
- **STY-06 [MVP]** Ticker and band elements shall show live values only (due, outages, blast radius, streak), shall pause on hover and focus, and shall render static under reduced motion.
- **A11Y-01 [MVP]** Every feature reachable in 3D shall be reachable by keyboard and screen reader through the 2D view.
- **A11Y-02 [MVP]** When the OS prefers reduced motion, the system shall disable flicker, glitch, jitter, scrolling tickers, idle camera drift, and packet animation, replacing them with static state indicators.
- **A11Y-03 [MVP]** No element shall flash more than three times per second.
- **A11Y-04 [MVP]** Health shall never be conveyed by color alone.

## Voice and information design (VOX)

- **VOX-01 [MVP]** The app shall open directly on the Grid, or on the last view used. It shall have no landing page, hero banner, or welcome modal.
- **VOX-02 [MVP]** UI strings shall contain no greetings, exclamation marks, emoji, congratulations, or filler openers.
- **VOX-03 [MVP]** An empty state shall say what is empty and offer the one action that fills it.
- **VOX-04 [MVP]** An error shall state what failed, where, and how to fix it.
- **VOX-05 [MVP]** All app strings shall live in one strings file with themed and plain variants. A lint step shall fail the build on exclamation marks and on a configurable banned-word list (defaults: hello, welcome, awesome, amazing, journey, unlock, supercharge, seamless, dive in, let’s).
- **VOX-06 [MVP]** Themed terms shall name things only. Instructions and error messages shall use plain terms.
- **VOX-07 [MVP]** Emphasis in the map shall scale with need for attention. Healthy and current items render at the lowest emphasis.
- **VOX-08 [MVP]** Status shall be shown as values with units or timestamps rather than qualitative wording.
- **VOX-09 [V1]** A content style check shall warn, not fail, on filler openers and padding patterns in authored content.

## Data (DAT) and quality (NFR)

- **DAT-01 [MVP]** Progress shall persist in IndexedDB and survive reload.
- **DAT-02 [MVP]** The user shall be able to export and import all progress as versioned JSON. Import shall run migrations when the version is older.
- **DAT-03 [MVP]** The app shall make no network requests carrying user data.
- **NFR-01 [MVP]** Core modules (SRS, scoring, planner, simulator) shall have unit tests and no imports from UI or scene code.
- **NFR-02 [V1]** Playwright shall cover at least: review a card and see health change, complete a lab objective, export then import progress.
- **NFR-03 [MVP]** The site shall build to static files deployable to Cloudflare Pages on the free plan, with GitHub Pages as the fallback.
- **NFR-04 [MVP]** The production deploy shall stay within the Cloudflare Pages free plan: at most 20,000 files, no file over 25 MiB, and a build under 20 minutes. A CI check shall fail when the output reaches 90 percent of the file-count or file-size limit.
- **NFR-05 [MVP]** Building, testing, deploying, and using the site shall require no paid service, API key, Worker, or server.

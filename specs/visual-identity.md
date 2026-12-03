# Visual identity: Y2K, flat and printed

Early-2000s techno-poster and retro-OS attitude, built from flat color, hard outlines, and pixel patterns. Hard, graphic, a little hostile: the metalcore part is the attitude and the oversized type, not chrome or glow. Light theme. Everything is original. No band logos, no real trademarks, no copied artwork.

Reference images live in `reference/`. See `reference/README.md` for what to take from them and what to leave. `reference/style-preview.html` is a static page showing the palette, outlines, hard shadows, ticker, and node states.

## Rules of the look

- **Flat only.** No gradients, no blur shadows, no glow, no bloom, no fog. Depth comes from outlines, hard offset shadows, and patterns. Hatching and dither are SVG patterns or tiled images, never CSS gradients. (STY-03, STY-05)
- **Light theme.** Warm paper background, ink-colored type and outlines. An inverted ink theme is a LATER option.
- **2 px ink outlines** on panels, pills, and controls. Panels in a row share borders like cells in a grid.
- **Color means need for attention.** Healthy things are neutral. Color appears only when something needs you.
- **No green.**

## Intensity dial (a core feature, not decoration)

A three-position setting controls how loud the style gets. The default is 1 Print.

- **0 Plain:** flat light theme, outlines, state hatching only. No grain, no ornaments, no motion, including the Aging blink and Down shake.
- **1 Print:** hard offset shadows, window frames, dither patches, concentric-ring ornaments, ticker bands (static).
- **2 Static:** adds fine grain, stepped jitter animation, scrolling tickers, and two-frame glitch cuts between views (displacement, no blur).

Reduced-motion preference stops tickers, jitter, glitch, the Aging blink, and the Down shake at every level.

The status count strip (due, outages, blast radius, streak, teach-backs due) shows at every level. From Print up it is styled as a pill band.

The 2 px ink outline and the state marks (pip, X, sparkle, hatch) show at every level. Marigold, vermilion, and stone fills fall below 3:1 against paper on their own, so they never carry state alone.

## Color tokens

| Token | Hex | Use |
| --- | --- | --- |
| `--paper` | `#EEE8D8` | page background |
| `--card` | `#F7F3E8` | panels |
| `--ink` | `#15130F` | text, outlines, hard shadows |
| `--ink-mid` | `#5A554A` | secondary text |
| `--rule` | `#CFC7B1` | quiet dividers |
| `--cobalt` | `#2A3BFF` | primary action, selection, focus, links |
| `--marigold` | `#FFB800` | aging |
| `--vermilion` | `#FF3B1F` | down, error |
| `--stone` | `#A59F8F` | locked, inactive |

All fills are solid. Verify contrast with a checker: 4.5:1 for body text, 3:1 for UI components and graphics. Cobalt marks interaction only, never state. No-green rule: no token may have a hue from 75 to 165 degrees with saturation above 15 percent (STY-04).

## Type

- **Display:** Press Start 2P (OFL), a pixel face, for the wordmark and section titles, set very large (CL-055). Rubik Mono One, Unbounded, and Dela Gothic One are dropped.
- **Labels and tickers:** a pixel face for short labels. Candidates: Silkscreen, Pixelify Sans. At least 12 px, never for sentences.
- **Body:** Archivo. **Code and terminal:** JetBrains Mono.
- Optional: a blackletter face (Pirata One) for the wordmark only.
- Self-host as woff2 and subset to the glyphs used. Check each license.

## Motifs (all flat)

- **Outlined pill bands** (2 px ink outline, 14 px radius) running live status values as tickers: `DUE 23 · OUTAGES 3 · BLAST 7 · STREAK 12D`. Values only, never slogans. They pause on hover and focus.
- **Grid cells:** panels separated by shared 2 px rules, like the status row in the poster reference.
- **Hard offset shadows:** a solid ink copy offset 4 px right and down, zero blur.
- **Retro window frames:** title bar with a label and three square buttons, flat fill, heavy outline. The first button collapses the window; the other two are ornaments in the MVP (STY-08).
- **Dither and checker patches** (8 px pixel checker) as fills for count bars and badges.
- **Concentric line art:** rings around a node, one ring per due card up to 8, with a count label past 8, so the ornament carries data.
- **Four-point sparkle** glyph marks unseen or new items.
- **Wireframe mesh** for the 3D floor.
- **Sticker labels** for status, such as an original EXPLICIT PACKETS tag on labs that use raw captures.
- **Fine grain** overlay at level 2 only, built from SVG noise at low opacity.
- **Stamps** (MAP-13a): an ink-outlined label naming a state change, such as `AGING > HEALTHY +0.14`. It stamps in 2 steps (scale 1.15, then 1) at 4 steps per second; without steps under reduced motion.
- **CLEARED sticker** (MAP-13b): replaces an outage spark with `CLEARED` and the time open. Ink on card, no color, because nothing needs attention.
- **Misconception mark** (SCR-10b): a hollow ink triangle above the node, with a text label in the list.
- **Event ticker** (STY-06a): the last 5 map events as time, kind, target, and new state. Values only.

## 3D scene art direction

- Paper-colored background, thin ink wireframe floor, no fog.
- Nodes are flat-shaded low-poly objects with an ink outline (inverted-hull on instanced meshes). Shape by type: router, switch, host, server, firewall.
- State is shown by fill and hatch pattern. Mastery is shown only through the discrete health states, never as a continuous color scale. Animation is stepped (2 to 3 steps per second), never eased.
- Links are thin ink lines. Packets are small ink octahedra.
- Domain clusters are outlined wire cages, like racks. Stage sets height.
- The camera moves only on user input. There is no idle drift.
- The scene is full-bleed behind the Grid and the Review queue, with windows over it; the camera fits the graph into the area the windows leave free (MAP-11).
- Hover or focus highlights a concept's prerequisites and dependents and dims the rest in 3 steps (MAP-08). A stored review sends a packet to dependents, hop by hop (MAP-09).
- No post-processing.

## Health states (never color alone)

| State | Fill | Node | Link |
| --- | --- | --- | --- |
| Healthy | none, ink outline, solid ink pip | still | solid thin line |
| Aging | marigold with diagonal hatch, half pip | slow two-step blink | dashed line |
| Down | solid vermilion, X mark | stepped 2 px shake | broken line with a gap and a four-point spark |
| Locked | stone hatch | dotted outline | dotted thin line (drawn when the dependent node is Locked) |
| Unseen | none, dashed outline, sparkle | still | thin dotted stone line |

Each state also has a distinct shape marker and a text label in the 2D view.

## Sound

Off by default. Never autoplays. If built later: short UI clicks and one low buzz when an outage appears.

## Information design: the scene carries the message

The 3D scene is the interface, not a backdrop. State, priority, and history are encoded in form, pattern, and motion. Text only names things and gives numbers.

- **Quiet when fine, loud when broken.** Healthy, current nodes and links render as plain outlines and stay still. Fill, motion, and size scale with how much attention something needs. A healthy map looks nearly empty.
- **Emphasis order (VOX-07),** lowest to highest: Healthy, Locked, Unseen, Aging, Down, in outage. Locked sits below Unseen because nothing can be done about it yet. In outage is Down plus the spark glyph and rings, ranked by blast radius.
- **Every visible element carries data.** The wireframe floor and the paper are the only purely decorative parts, and they contain no text.
- **Position means something.** Domain sets the cluster, stage sets the height, and prerequisites set the links. Nothing is placed for looks.
- **Home has no sentences.** The first screen is the Grid, a status ticker band with counts (due, outages, streak), and one primary action labeled with a number, such as Review 23. No hero banner and no welcome text.
- **Styling stays on frames, outlines, and labels.** It never carries slogans or marketing lines.

## Voice and copy

- State facts. Prefer numbers, units, and times over adjectives: 3 outages, largest blast radius 7, next card due in 4 h 12 min.
- No greetings, exclamation marks, emoji, congratulations, cheerleading, or filler openers.
- Empty states say what is empty and the one action that fills it.
- Errors say what failed, where (file and field, or command and node), and how to fix it.
- Themed terms (Grid, Pit, Outage) name things. Instructions and error messages use the plain terms.
- A build-time check enforces this on app strings (VOX-05). Simulator output is exempt, because real command output can contain `!`.

Roadmap step: add the platform {junos|fortios}. (Replace with one name.)

Preconditions: the PlatformDriver interface has been unchanged for two slices (check specs/change-log.md), and I have real command output for golden files (ask me). If either is false, stop and say so.

If both hold, write the spec change first and wait for my approval:

- requirements.md: move the platform's PLT requirement into scope.
- design.md: driver design, config lifecycle, parser behavior.
- labs.md: command tiers for the platform.
- content-schema.md: confirm the platform view format fits.
- tasks.md: new tasks, each with a verification.

After approval, implement per prompts/04-implement.md.

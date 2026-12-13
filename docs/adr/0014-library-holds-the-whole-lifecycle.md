---
status: accepted
---

# The Library holds the whole lifecycle

This supersedes the System split in [ADR-0004](./0004-backlog-as-unfinished-work.md). The rest of
ADR-0004 stands: Backlog membership is derived from Status and stored nowhere.

System had two windows for one collection. The Backlog window listed unfinished Reviews (`todo`,
`active`) and owned capture and the stage moves. The Reviews window listed finished ones (`done`)
and owned the Critique. Their controls overlapped: each had a search, a sort and Category filters,
built twice and drifting apart.

ADR-0004 rejected one filtered Review list as the Backlog, because an `active` Review would then be
editable from two windows at once. That reason belonged to the two-window layout. With one window it
is gone.

## Decision

One System app, the **Library**, holds every Review whatever its Status. It owns capture, the stage
moves `todo → active → done`, and opening the editor. The Stage facet (Needs you, All, Queued,
Started, Finished) does the job the window boundary did. Five sorts (Recent, Waiting, Rating,
Title, Year) order the shelf and cut it into labelled bands. A stage move needs a held press of
720 ms, so a stray tap never moves a stage. One editor, `ReviewModal`, serves every Status.

The rules live in one pure module, `src/pages/System/components/Library/library.ts`, shared by the
desktop window and the phone screen.

## Consequences

- System runs four apps: Library, Body, Mind, Finances.
- "Needs you" is new: a Review that is `active`, or `done` with no Critique section written.
- The Backlog's Pick (random) control, its Status select and its Oldest / Added 30d / Started 30d
  readouts are gone. The Reviews list's list/grid switch is gone. Both search fields live on as the
  Library's one title search.
- The design is recorded in `specs/mind-dump-library-and-phone.md` and its prototypes in
  `reference/prototypes-2026-12-13/` (outside this repo).

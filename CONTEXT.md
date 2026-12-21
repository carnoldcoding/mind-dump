# Mind Dump (Frontend)

A personal, single-user app for two things: writing reviews of games/movies/books, and tracking body/workout data over time. There's no multi-user concept anywhere in this app — access to `System` is gated by network identity (see **Trusted device** below), not a password. See [ADR-0001](./docs/adr/0001-tailnet-gated-system-access.md).

## Language

### Reviews

**Review**:
A single game, movie, or book the user is tracking — from the moment it's queued up to the finished, rated critique. Covers its whole lifecycle; there is no separate "queued item" concept.
_Avoid_: Post (used in the type names `GamePost`/`CinemaPost`/`BookPost` and in fetch/filter code, but "Review" is the canonical term going forward)

**Status**:
A Review's place in its lifecycle: `todo` (queued, not started), `active` (currently being played/watched/read), or `done` (finished and judged).

Status says where the *work* is, not how much has been written about it. It used to claim that `active` had no critique yet and that `done` was the one that had a rating — neither holds. A Critique accumulates from whenever you start writing, so an `active` Review may carry several sections and a rating already, and going `done` adds nothing but the decision that you are finished.

**Category**:
The kind of Review — `games`, `cinema`, or `books`. Used in URLs and navigation (plural form). The underlying `type` field on a Review is singular (`game`, `cinema`, `book`).

**Critique**:
The written part of a Review, divided into sections. A Category defines **at most** four — games get story/gameplay/graphics/sound, cinema story/cinematography/casting/sound, books story/world/characters/writing — and **any of them may be absent by design**. A fighting game with nothing worth saying about story is complete without a story section; the four are what is available to write, never a standard the work must meet.

So four sections written and three sections written are both simply what they are. Nothing may present a Critique as a fraction, a total, or progress toward four: a denominator would be the interface imposing exactly the uniformity this shape exists to avoid. Surfaces show the sections that exist and draw nothing for the ones that don't — the same rule the Category shelf's line and the Review detail's tabs already follow.

A Critique also accumulates while a Review is unfinished. Writing as you go is normal, so sections and a rating on a `todo` or `active` Review are not drift; `done` means you stopped and judged it, not that the writing began there.
_Avoid_: "complete"/"incomplete" critique, "missing sections", any n-of-4 phrasing.

**Now**:
The site's front page: what is being played, watched and read at this moment — every Review with Status `active`, across all Categories at once — with what's queued up next and what was finished most recently on either side of it. The only view that answers "where am I" rather than "what do I have".

The page reads **CURRENT** wherever a reader sees it — the nav tab, the page header and the panel title. Three letters were too small a target for the eye in a bar of six-letter words. UI copy only, the same way the Backlog says "Started" for Status `active`: the route, the component and this term are all still Now.
_Avoid_: Home, Dashboard, Index

**Capture**:
Recording a Review at the moment it occurs to you — a title and a Category, nothing more. The rest of a Review's fields are asked for later, at the stage that needs them.
_Avoid_: Add, Create, Quick-add

**Backlog**:
Everything unfinished, across all Categories at once — Reviews with Status `todo` or `active`. A Review joins it the moment it's captured and leaves it only when it goes `done`; nothing is added or removed by hand. Starting something doesn't take it off the list, because it isn't off the list until it's finished.

Lives **only in System**, as the Queued and Started stages inside the **Library** ([ADR-0014](./docs/adr/0014-library-holds-the-whole-lifecycle.md)). There was a public Backlog page; it overlapped Now too heavily once both showed cards, and Now is the page that matters to a reader ([ADR-0004](./docs/adr/0004-backlog-as-unfinished-work.md)).
_Avoid_: Queue, Wishlist, To-read, Someday list

**Started / Not Started**:
How the Library labels the two unfinished Statuses — `active` and `todo` respectively ("Queued" for `todo`, "Finished" for `done`). UI copy, not a fourth and fifth Status: the underlying values are unchanged, and "Started" on the Backlog is the same thing as "In Progress" on Now. Both shelves exist so the overlap with Now reads as deliberate rather than as duplication.

**Search**:
Title lookup across every Category and every Status, opened as a modal rather than visited as a page. It has no control in the navigation bar: each Category shelf searches itself from a field in its own panel, beside filters a modal cannot offer, so the bar's Search tab had become a second and worse way to do what the page you are on already does. Reached by keyboard, or by a URL carrying the param. Still finds all Reviews, queued ones included, so it also answers whether something has already been captured — which matters more now that the Backlog is System-only.
_Avoid_: Find, Filter, Query

**Readout**:
A `label ....... value` figure derived from Reviews already loaded — never stored, never entered, so a readout cannot be out of date. The footer band carries four on every page: how much is in progress, how much is queued, how much was finished this year, and the average rating of finished work.

Not only the footer's. A Category shelf and the System Backlog each carry a column of them, and the rule for those is that a surface's readouts answer what the footer cannot — the footer's figures are collection-wide, so repeating them beside a single Category would put the same numbers on screen twice.
_Avoid_: stat, metric, score — nothing here is scored or tracked against a target, and the component is named `Readout` for that reason.

**Mod**:
A game modification attached to a game Review — a name, optional author, URL, and notes. Only meaningful for `game`-category Reviews.

**Genre, Developer, Platform, Director, Author**:
Descriptive metadata on a Review. Games have developers + platforms; cinema has a director; books have an author. Genres apply to all three but are drawn from different lists per category.
A Genre is any descriptor worth filtering a shelf by, not only a genre in the strict sense. A game Genre is one of three kinds: a **Genre** proper (rpg, metroidvania, turn-based, open-world), a **Perspective** (first-person, top-down), or a **Play mode** (single-player, multiplayer, couch-co-op, mmo). Play mode is only who the game is played with; how it plays is a Genre, so turn-based and real-time-strategy are Genres, not Play modes. There is no Tag kind — what were tags (indie, open-world, story-rich) are Genres. The kinds are kept deliberately distinct when a Review is authored, but a Review carries them all in the one Genre list rather than in separate fields, and a shelf filters by them as one list. "Genre" therefore names both the whole list and one kind within it; where the difference matters, say "Genre kind" for the latter. Cinema and book Genres are all of the one kind.
A Review can carry several Genres, so a compound of two existing Genres is not a Genre of its own: an action-adventure game is tagged action and adventure. The list stays at the level of broad genres rather than fine sub-genres.

### System (admin area)

**System**:
The personal dashboard, styled as a retro desktop/terminal, reachable only from a **Trusted device**. Contains four apps ("windows"): Library, Body, Mind, and Finances. This is where Reviews get authored/edited — the public Now and Category pages are read-only.

**Library**:
The System app that holds every Review, whatever its Status: capture, the `todo → active → done` stage moves (a held press), and the editor. It replaced the separate Backlog and Reviews windows ([ADR-0014](./docs/adr/0014-library-holds-the-whole-lifecycle.md)). Its Stage facet reads Needs you, All, Queued, Started, Finished.
_Avoid_: Backlog window, Reviews window, Archive

**Needs you**:
A Review that wants attention in the Library: `active`, or `done` with no Critique section written. Derived, never stored.

**Trusted device**:
A device (currently: one phone, one computer) enrolled in the Tailscale tailnet used to reach `System` and every non-public API route. Trust is network identity, not a credential — there is no login form, password, or token anywhere in this app. See [ADR-0001](./docs/adr/0001-tailnet-gated-system-access.md).
_Avoid_: "logged in" / "authenticated" — there's no session or account, just network membership.

### Body tracking

Body is built on a Plan: what to do on each weekday, and a record of what was done. Full design in `specs/mind-dump-body-plan.md` (in the parent folder); the model is [ADR-0013](./docs/adr/0013-body-plan-replaces-goal.md).

**Plan**:
The weekly schedule. It maps a weekday to a Workout.

**Workout**:
One of the planned training days, such as "Upper A". It holds an ordered list of Movements.
_Avoid_: using "workout" for a logged set. That was the old informal use.

**Movement**:
A named exercise, such as "Pull-up". It has a kind (reps or hold), a Rule, and a set count. One Movement record can appear in more than one Workout, and its history covers all of them.

**Rule**:
How far a set of a Movement goes: past failure, failure only, or no failure.

**Pair**:
Two Movements in a Workout that alternate sets.

**Session**:
One Workout that was done on one date.

**Set**:
One logged set in a Session. It records full reps, or it records seconds for a hold. Reps after failure are not recorded: past failure the aim is one more rep, and nobody counts. It also records the load, if there is one.
_Avoid_: Entry. A Set belongs to a dated Session; the old Entry was a loose record against a Movement.

**Stretches**:
The morning stretch list. It is logged as one check for each date.
_Avoid_: Routine. The list is only the stretches, not the whole day. The stored names still say `routine` (the Plan field, the `Body Routine Checks` collection, the `/routine/check` route); a rename there was not worth the risk.

**Weigh-in**:
One dated bodyweight.

**Phase**:
The current body target, such as "Phase 1: 216 lb".

**Goal** (removed):
The old fixed target of sets, reps and weight on a Movement. The set count and the Rule on the Movement replace it, and the target is to beat the last best Set. [ADR-0002](./docs/adr/0002-goal-as-movement-state.md) describes the old model; [ADR-0013](./docs/adr/0013-body-plan-replaces-goal.md) replaces it.

### Mind (learning)

The fourth System area, `mind` — a port of the Grimoire learning tracker and its Claude-driven teaching session onto the web. Private, inside System, gated by **Trusted device** like the rest. Full design in `~/specs/mind-dump-mind-port.md`. Keeps Grimoire's Reality-Playing-Game (RPG) vocabulary; the one rename below resolves the collision with **Review**.

**Quest**:
One learning concept — the unified node the whole feature is built on. Carries optional progress (a Mastery streak and Recall schedule), optional prose (its **Lore**), and edges to other Quests. A concept with prose but no progress is an *un-started* Quest, not a second kind of thing.
_Avoid_: Concept, card, topic, objective — "Quest" is canonical even for un-started nodes.

**Recall**:
The spaced-repetition schedule a Quest enters on Mastery — due at 1, 3, 7, 14, 30 days, one pass/fail question each. This is Grimoire's "Review Ladder", renamed here because **Review** already means a game/movie/book in this app. A fail demotes one tier; a pass at the last tier Prestiges the Quest.
_Avoid_: Review, review ladder, spaced repetition, SRS — inside mind-dump "review" is always the game/movie/book kind.

**Lore**:
The prose knowledge written for a Quest — what a concept is, the mental model, the diagnostic questions. The `[[slug]]` cross-links between Lore entries are stored as a Quest's edges and drive the map's graph lens.
_Avoid_: Notes, docs, article.

**Mastery / Logos / Level / Boss Phase / Bloodstain / Prestige**:
Ported unchanged from Grimoire (see `CONTEXT.md` history there / the spec). Mastery = 3 correct in a row (+100 Logos, once). Logos is the currency; Level derives from it. A Boss Phase is a free-text teach-back that unlocks every 3 masteries in a Discipline. A lost Boss leaves a recoverable Bloodstain. Prestige is the terminal, cosmetic state past the last Recall.

**Session** (mind):
One teaching sitting with Claude — start/end, full transcript, the Events it produced, resumable while open. Distinct from anything in Reviews/Body; the term is local to `mind`.

**Event** (mind):
One immutable, timestamped fact in the learning history (an answer, a Recall, a Boss attempt, a Mastery, a Logos change). The append-only `events` log is the source the current-state projection and every pattern chart are built from.
_Avoid_: Entry — an Entry is a Body set; a learning fact is an Event.

### Finances

A System area for zero-based budgeting: every dollar of income is assigned to an Envelope until none is left unassigned.

**Envelope**:
A named spending group (e.g. "Groceries", "Rent") that holds a running balance. Money is assigned into it and spending is taken out of it. A balance carries over from month to month; a negative balance is covered by moving money in from another Envelope.
_Avoid_: Category — that term means a game/movie/book type in this app. Also avoid "budget" for a single group; "budget" means the whole set of Envelopes.

**Unassigned**:
Money that has come in as income but is not yet in any Envelope. Income always lands here first. The goal state is $0 Unassigned.

**Assignment**:
A dated move of money from Unassigned into an Envelope, from one Envelope to another, or from an Envelope back to Unassigned.

**Transaction**:
A dated record of money actually spent or received: amount, payee, note, and — for spending — the one Envelope it comes out of. Income has no Envelope; it goes to Unassigned.
_Avoid_: Entry — that term means a logged set in Body tracking.

**Target**:
A monthly amount an Envelope should receive, of one of two kinds:
- **Fill to** — bring the Envelope up to the amount once a month. Still needed this month: the Target, minus the balance at the start of the month, minus what was assigned this month. For bills and spending (Rent, Groceries).
- **Add each month** — give the Envelope the amount every month, whatever its balance. Still needed this month: the Target, minus what was assigned this month. For saving up (yearly bills, Investing, Savings).

**Scheduled transaction**:
A rule that records the same Transaction automatically, either on fixed days of each month (rent, subscriptions) or every N weeks from a date (pay). The recorded Transaction is ordinary and editable.

### Journal

Planned third area (alongside Reviews and Body) for free-form entries. The frontend is currently just a placeholder page, hidden from primary navigation — but the backend already has a full CRUD API for it (`/api/soul`, `Soul Data` collection), unauthenticated until [ADR-0001](./docs/adr/0001-tailnet-gated-system-access.md) lands.
_Avoid_: "Soul" outside of backend code — `soul` is the backend's internal name (route path, collection name); "Journal" is the user-facing term.

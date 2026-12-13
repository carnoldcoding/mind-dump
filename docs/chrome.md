# Chrome

The visual grammar this app's surfaces are drawn in, and where each part of it
already lives in code.

It is written down because "make it look like the reference" was, until now, a
thing you could only answer by opening screenshots and guessing. Motion has had
[`motion.md`](./motion.md) for a while; this is the same job for the parts that
do not move.

This is **not** domain vocabulary. [`CONTEXT.md`](../CONTEXT.md) is a glossary
of what the collection contains — a Caret is not a thing a Review has, so it
does not belong there.

## Palette

Seven variables in [`index.css`](../src/index.css), and nothing outside them.

| Token | Used for |
|---|---|
| `--color-nier-50` | the deepest surface — Desktop, the nav and footer bands |
| `--color-nier-100` | ordinary panel surfaces |
| `--color-nier-100-lighter` | inputs, and surfaces that sit on top of a panel |
| `--color-nier-150` | headers, dividers, the pressed and hovered state of a bar |
| `--color-nier-shadow` | the offset a panel casts |
| `--color-nier-dark` | inverted backgrounds, and the frame's own line |
| `--color-nier-text-dark` / `--color-nier-text-light` | text on light, text on inverted |

## Type

Six semantic steps in [`index.css`](../src/index.css), and nothing outside them:
every text site maps to one of these rather than picking a raw size. They
generate the `text-*` utilities named below. The floor is 12px — nothing renders
smaller. Before this the app carried ~14 ad-hoc sizes, ~70 of them under 12px,
down to 8px, which is why so much of it strained to read.

| Token | Size | Used for |
|---|---|---|
| `text-display` | 48px desktop / 36px mobile | page titles |
| `text-title` | 24px | window and modal headers |
| `text-heading` | 18px | card titles, subsections |
| `text-body` | 16px | prose, field values, inputs |
| `text-label` | 14px | form labels, secondary meta |
| `text-eyebrow` | 12px | the uppercase letter-spaced micro-labels |

Two rules that keep it a system rather than a list:

- **The tokens own their responsiveness.** Only `text-display` changes by
  device, and it does so inside the token — a call site never writes a `md:`
  size variant. Body and below are one size on every device.
- **16px inputs.** `text-body` is 16px, and an unlayered mobile rule floors
  every form control at 16px, which is the size iOS Safari needs to not zoom the
  viewport on focus. Do not give an input a smaller step.

## Scroll and overlays

The app is a fixed-viewport shell: the page never scrolls, and all scrolling
lives in one container, `#app-scroll`, between the fixed nav and footer. See
[ADR-0009](./adr/0009-fixed-viewport-shell.md) — it is worth reading before
building a surface that scrolls, because the surface must scroll *inside* a
bounded container, not by growing the page.

Every overlay obeys one contract: a dimming `bg-nier-dark/40` backdrop, plus a
freeze of `#app-scroll` (`useScrollLock`) while open, so the page behind it
neither moves nor shows through. Reach for the shared [`Modal`](../src/components/common/Modal.tsx)
and it comes for free. A bespoke overlay (the mobile filter menu, the nav
drawer) must call `useScrollLock` itself and lay its own backdrop.

Dismissal is a per-overlay flavor: light overlays (Search, filters, the drawer)
close on a press outside them; form editors pass `dismissOnOutsidePress={false}`
so they dim and lock but dismiss only by their close control or Escape — a stray
tap outside a form must not discard an edit.

## The parts

### Frame and shadow

Every solid surface is a frame with a hard-edged copy of itself offset one
pixel down and right. They are drawn together as one object, never gated
separately — see [`Panel`](../src/components/common/Panel.tsx) for page
surfaces and [`Modal`](../src/components/common/Modal.tsx) for modals.

**A modal already has one.** `Modal` renders the offset itself, so putting a
`Panel` inside one draws a second shadow. Panel is for page surfaces; Modal is
for modals.

### Dot rule

A hairline with a repeating pattern strip beneath it, marking the edge of a
band. `.nier-dot-pattern` in [`custom.css`](../src/styles/custom.css) reserves
the space inside its own box rather than using a real border, so a clip-path
wipe over the parent reveals the rule along with everything else instead of
letting it pop in afterwards.

Worn by the nav bar and the footer band. The Review editor's section bar is a Split's dark divider instead (see "Phone"), with the Dossier beside the form.

### Inverted

The selected item in a set: `bg-nier-dark` with `text-nier-text-light`, against
siblings that are plain. The set keeps its shape — inverting is the only thing
that changes.

Inverting is **selection**, so it is a CSS transition and not a timeline. See
`motion.md` on Response.

### Dimmed

Present, in place, and unusable: `opacity-35` with `cursor-default`.

The rule is that **an unavailable thing keeps its slot**. Removing it would
reflow the set under the pointer and would hide that the capability exists at
all. A dimmed thing should be able to say why it is dimmed when asked —
`hintFor` in [`tabs.ts`](../src/pages/System/components/ReviewEditor/tabs.ts)
carries that copy for the editor's sections.

### Caret

`➤` in the margin, marking where attention is. The reference marks its selected
row; a form has no selected row but has a focused field, which is the same
statement.

Drawn with `focus-within` rather than tracked in state — it is Response, and it
has to keep up with focus that can move mid-gesture. The margin is reserved
whether or not the caret is showing, so nothing shifts sideways as focus
arrives. See [`FieldRow`](../src/pages/System/components/ReviewEditor/FieldRow.tsx).

### Hint bar

The band along the bottom of a surface, describing whatever is under the
cursor. Actions sit at the far end of it.

The voice is the reference's: **flat third person, verb first** — "Registers
the name this Review is filed under", not "Here you can set the title". It
reads as the interface describing itself rather than addressing a reader, which
is the whole effect.

Body's Today view wears one too, and has no pointer to follow: its hint
describes the **selected row** — the next thing to log — so it reads the same
on a phone. A refused save shows its reason there, in place of the line
(`hintFor` in [`today.ts`](../src/pages/System/components/Body/today.ts)).

Hint copy **never counts**. A line reporting how many Critique sections were
written would put a figure on a Critique that `CONTEXT.md` is explicit should
not carry one.

### List and pane

A list of rows with one shape at the left, and a pane at the right that shows
the selected row. The reference draws its menus this way. The three Body views
are the users, and they share one set of parts
([`frame.tsx`](../src/pages/System/components/Body/frame.tsx)): `Frame`,
`ListRow`, `PaneTitle`, `BigNumber`, `Stepper`, `Stat`.

- **The list only selects.** A row is one line with one height in each state.
  It never opens, so nothing moves when the selection does.
- **The pane holds the fields** of the selected row, and its controls. They are
  in one place for each row, which is what makes them fast to hit.
- The pane's content has a bounded width. A control is never a screen away
  from the number it acts on.
- Below 768px the screen follows the phone rule below: a Split, with the pane
  on top, the tabs on the divider, and the list under it.
- **No modal.** A modal covers the list; a pane keeps it in view. An editor is
  the pane of the row it edits. Where a list has more lists above it (Plan has
  four Workouts, the Stretches and the Phase), a toolbar row of chips chooses
  the list.
- A pane that exists to be read (Progress) lays its numbers out as a grid of
  `Stat` cells, then a chart at the full width of the pane.
- A field takes the keyboard on its own only where there is a mouse
  (`finePointer` in [`today.ts`](../src/pages/System/components/Body/today.ts)).
  On a phone that would open the keyboard over the list.

### Phone

Below 768px (Tailwind `md`) the screen is the window. Before this, a phone drew
the desktop's window inside a window inside a window: the Desktop frame, then
the app's Panel, then an inner panel, each with its own border and shadow. Most
of the screen went to frames. The rule, and its parts in
[`components/phone`](../src/components/phone/index.tsx):

1. **One frame.** Nothing draws a panel with its offset shadow inside the
   screen. Dark bands and dot rules separate the regions.
2. **One bar**, 44px (`PhoneBar`): on the left the menu ☰, back ◀, or the
   four-square mark for System home; then where you are, with a small second
   line; then one key, or two where a screen needs two. A public screen's bar
   (`PublicBar`) has ⌕ on the right, which opens Search.
3. **Split** for every "pick a thing, see the thing" screen (`Split`): the
   thing on top, a dark divider that carries the modes or sorts (`Divider`),
   the list below. Only the list scrolls.
4. **Thumb controls** sit on the divider or at the bottom edge. Nothing is
   hover-only.
5. **Forms are sheets.** A form modal rises in steps to 48px under the top,
   full width, with its title strip and ✕, a scrolling body, and its actions
   pinned at the bottom. `Modal` does this by itself for a form
   (`dismissOnOutsidePress={false}`, or `sheet`).

The Library on a phone is the model
([`Library/Phone.tsx`](../src/pages/System/components/Library/Phone.tsx)).
The menu ☰ is a whole screen and carries the footer's readouts, because a phone
draws no footer band. Boot decodes the page name under the bar, then the page
takes its place: the bar already says where you are.

### Controls

A title strip holds its title and nothing else. A button in a title strip
reads as part of the window rather than part of what the section shows.

Every other control goes in one of two places. One test decides which:
**does it change data, or only what is shown?**

- A **view control** changes only what is shown: a filter, a sort, a search,
  a month picker, a switch between views of the same data. It goes in a
  **toolbar row** — a bordered row directly under the title strip, inside the
  section ([`ToolbarRow`](../src/components/common/ToolbarRow.tsx)). The
  Movement picker on Body's Progress view is the model.
- An **action** creates, assigns or edits data. It sits next to the thing it
  acts on: "Fund targets" beside the Unassigned amount, "New Envelope" as the
  first row of the Envelope list. It is the first row, not the last, because
  the list scrolls past 8 rows and a last row would scroll out of reach.

Tabs are neither. A tab strip is its own edge of the box it switches
([`TabStrip`](../src/components/common/TabStrip.tsx)), with the selected tab
inverted.

### Section glyphs

A geometric mark per Critique section, in `SECTION_GLYPH`
([`critique.ts`](../src/utils/critique.ts)). Shared between the Review detail's
tabs and anywhere else a section is named, so one section looks the same
wherever it appears.

### Body glyphs

The marks the Body views draw with, in `GLYPH` and `RULE_GLYPH`
([`glyphs.ts`](../src/pages/System/components/Body/glyphs.ts)). In Body a
state is a glyph and not a word, and each glyph has one meaning in each view.

| Glyph | Meaning |
|---|---|
| `◆` | done |
| `◈` | started, not done |
| `◇` | not done |
| `⊘` | skipped |
| `➤` | the selected row |
| `✓` | the control that saves the selected row, or marks it done |
| `▲▲` | Rule: past failure |
| `▲` | Rule: failure only |
| `△` | Rule: no failure |
| `+` | add a row to a list (Plan); one more of the number beside it (Today) |
| `−` | one less of the number beside it |
| `×` | remove |
| `☰` | drag (the shared `DragHandle`) |
| `↗` `↘` `→` | trend: the last Session against the one before it (Progress). Arrows, because `▲` and `△` already mean a Rule |

A control that shows only a glyph carries its full name in `aria-label` and
`title` — [`GlyphButton`](../src/pages/System/components/Body/marks.tsx) takes
the name as a required prop, so one cannot be drawn without it.

The caret and the save control are different glyphs on purpose. `➤` says
where attention is; `✓` finishes the thing. One glyph for both made a row's
marker look like a button and its button look like a marker.

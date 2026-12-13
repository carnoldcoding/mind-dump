/**
 * The motion primitives, as functions that add themselves to a timeline.
 *
 * These began as the five the boot sequence has always spoken — Wipe, Domino,
 * Growth, Decode, Fade — since joined by Ripple (ADR-0011); `docs/motion.md`
 * says which owns what. They were CSS classes until the panel layer moved onto
 * timelines; naming them here rather than letting each surface hand-write tweens
 * is what keeps a panel's wipe and a modal's wipe the same gesture.
 *
 * Every one takes a `position`, GSAP's placement argument, so a caller says
 * where a beat sits relative to the ones before it. `"<0.2"` — start 200ms
 * after the previous tween *began* — is how stages overlap. The version this
 * replaced bought that overlap by ending each stage on its lead element, which
 * needed a reporting protocol, a spent latch and an escape list to express.
 */

import gsap from 'gsap';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';

gsap.registerPlugin(ScrambleTextPlugin);

/**
 * A timeline is built when its surface mounts, which for anything waiting on a
 * fetch is *before* the thing it addresses exists — a shelf's cards, a list's
 * sections. That build finds nothing, and `useRevealTimeline`'s `rebuildOn`
 * builds it again once the data lands. The empty first pass is the design
 * working, so GSAP's warning about it is noise on every page load.
 *
 * The cost of silencing it is real and worth stating: a genuine typo in a
 * selector now fails quietly. The check that catches those is that every
 * primitive is addressed by a `data-*` attribute this repo also writes, so a
 * mismatch is greppable.
 */
gsap.config({ nullTargetWarn: false });

type Target = gsap.TweenTarget;
type Position = gsap.Position;

/** Seconds. GSAP's unit, and now the only place these live. */
export const WIPE_DURATION = 0.32;
export const GROWTH_DURATION = 0.3;
export const DOMINO_DURATION = 0.35;
export const DOMINO_STAGGER = 0.03;
export const FADE_DURATION = 0.24;
export const RIPPLE_DURATION = 0.28;
export const RIPPLE_STAGGER = 0.035;
/** The gap between one leaf's beat and the next within a run of sibling leaves. */
export const REVEAL_STEP = 0.025;
/**
 * The gap between one sibling sub-tree's start and the next in a Cascade. It is
 * deliberately shorter than a component's own span, so the next component begins
 * while the previous is still iterating — separate components overlap and run
 * almost in parallel, rather than one finishing before the next starts.
 */
export const BRANCH_STEP = 0.08;

/**
 * How long each character of a Decode takes. The lever for a reveal's overall
 * pacing: a panel's title is the longest beat in it, so a long title sets the
 * length of the whole sequence — about 1s for `CURRENT VIEW PANEL`.
 */
export const DECODE_PER_CHAR = 0.055;

/**
 * Why every primitive below is a `fromTo` with an explicit resting value, and
 * clears the properties it touched when it lands.
 *
 * `.from()` reads the element's *current* value as the destination it animates
 * towards. That is fine once, and wrong the second time: a rebuild — a shelf
 * filtering, a critique changing tab — runs over an element the previous build
 * left at `opacity: 0`, records 0 as the destination, and fades 0 to 0. The
 * prose on the detail page stuck invisible exactly this way, and so would
 * every Domino and Growth on a surface with `rebuildOn`. Wipe never did,
 * because it was already a `fromTo`.
 *
 * `clearProps` is the other half: an entrance that removes its own inline
 * styles when it finishes leaves the element in the state its stylesheet
 * describes, so nothing downstream — a hover transition, the next rebuild —
 * has to reason about residue an animation left behind.
 */

/**
 * WIPE — the entrance for every solid surface: panels, frames, modals.
 *
 * A hard clip edge sweeping left to right, at full opacity throughout. No fade
 * and no scale: both read as soft rather than geometric, and the translate-and-
 * scale entrance this replaced moved the surface on both axes at once, which is
 * what made a nominally horizontal slide look diagonal.
 *
 * `fromTo` rather than `from` because the resting state is `clip-path: none`,
 * which does not interpolate against an `inset()` — the tween has to be told
 * both ends.
 */
export const wipe = (timeline: gsap.core.Timeline, target: Target, position?: Position) =>
  timeline.fromTo(
    target,
    { clipPath: 'inset(0 100% 0 0)' },
    { clipPath: 'inset(0 0% 0 0)', duration: WIPE_DURATION, ease: 'power2.inOut', clearProps: 'clipPath' },
    position,
  );

/**
 * GROWTH — horizontal bars, rules and dividers expanding from an anchored edge.
 * `origin` is the transform-origin; a right-anchored bar passes 'right center'.
 */
export const growth = (
  timeline: gsap.core.Timeline,
  target: Target,
  position?: Position,
  origin = 'left center',
) =>
  timeline.fromTo(
    target,
    { scaleX: 0, transformOrigin: origin },
    { scaleX: 1, duration: GROWTH_DURATION, ease: 'power2.out', clearProps: 'transform' },
    position,
  );

/**
 * DOMINO — anything arriving as a sequence: card grids, list rows, nav items.
 *
 * The stagger is the primitive's whole point, so it is not optional. `back.out`
 * carries the slight overshoot-and-settle the CSS keyframe drew by hand at 60%.
 */
export const domino = (
  timeline: gsap.core.Timeline,
  target: Target,
  position?: Position,
  stagger = DOMINO_STAGGER,
) =>
  timeline.fromTo(
    target,
    { opacity: 0, y: -18 },
    {
      opacity: 1,
      y: 0,
      duration: DOMINO_DURATION,
      ease: 'back.out(1.4)',
      stagger,
      clearProps: 'opacity,transform',
    },
    position,
  );

/**
 * RIPPLE — a group filling in item by item in place: genre rows, the cells of a
 * segmented track. Staggered opacity and nothing else — no slide, which is the
 * whole line between this and Domino. A cell of a rating track is a fixed
 * segment; it should brighten where it stands, not fall into place.
 *
 * It is Domino with the translate removed, or Fade with a stagger added — the
 * other five name neither. Like Domino, the stagger is the point, so it is not
 * optional. `fromTo` for the same reason every primitive is: a rebuild must find
 * an explicit resting opacity to animate towards, not read the 0 the last build
 * left behind.
 */
export const ripple = (
  timeline: gsap.core.Timeline,
  target: Target,
  position?: Position,
  stagger = RIPPLE_STAGGER,
) =>
  timeline.fromTo(
    target,
    { opacity: 0 },
    { opacity: 1, duration: RIPPLE_DURATION, ease: 'power1.out', stagger, clearProps: 'opacity' },
    position,
  );

/** FADE — prose and fields. Anything that wraps, plus backdrops. */
export const fade = (timeline: gsap.core.Timeline, target: Target, position?: Position) =>
  timeline.fromTo(
    target,
    { opacity: 0 },
    { opacity: 1, duration: FADE_DURATION, ease: 'power1.out', clearProps: 'opacity' },
    position,
  );

/**
 * DECODE — glyph scramble locking left-to-right. Short uppercase chrome only:
 * page headers, panel titles, readout labels, nav labels. Never prose — it
 * rewrites every character continuously and is unreadable on a paragraph.
 *
 * The element must already contain its final text. The tween scrambles *toward*
 * what is there, which is why a disabled timeline resolving to `progress(1)`
 * leaves the real words behind with no special case. The hook this replaces
 * started from an empty string and drove a setInterval, so it could not report
 * into a timeline, could not be seeked, and did not check the motion flag at
 * all until shortly before it was deleted.
 */
export const decode = (
  timeline: gsap.core.Timeline,
  target: Target,
  text: string,
  position?: Position,
) =>
  timeline.to(
    target,
    {
      duration: Math.max(DECODE_PER_CHAR, text.length * DECODE_PER_CHAR),
      scrambleText: { text, chars: 'upperCase', speed: 0.6, revealDelay: 0 },
    },
    position,
  );

/**
 * The tags a Cascade reads to pick a leaf's primitive, and the elements it
 * reveals whole rather than walking into.
 */
const ATOMIC_TAGS = new Set(['INPUT', 'BUTTON', 'SELECT', 'TEXTAREA', 'SVG', 'IMG', 'CANVAS', 'A', 'LABEL']);

const CHROME_SELECTOR =
  '[data-panel-title], [data-page-title], [data-window-title], [data-modal-title], [data-detail-title], [data-section-header]';

/**
 * How large a sub-tree may be and still be revealed as one beat rather than
 * walked into. It coalesces a small compound — a labelled field is a wrapper, a
 * label and an input, three nodes that should arrive together — into one beat
 * instead of three. Without it a form of a dozen fields is a hundred-odd beats,
 * which is both too granular to read and slow enough to build that it times a
 * test out.
 */
const COALESCE_MAX = 8;

const hasDirectText = (el: Element): boolean =>
  Array.from(el.childNodes).some((node) => node.nodeType === 3 && (node.textContent ?? '').trim() !== '');

/**
 * A leaf is revealed as one beat; a wrapper is descended into. A node is a leaf
 * when it carries its own text, is an interactive or media element, is a marked
 * card, has no element children, or is a small compound with no chrome inside it
 * that would want its own beat (a header to Decode). Anything larger, or holding
 * chrome, is layout to walk through.
 */
const isRevealUnit = (el: Element): boolean =>
  el.matches('[data-shelf-card]') ||
  ATOMIC_TAGS.has(el.tagName) ||
  hasDirectText(el) ||
  el.children.length === 0 ||
  (el.querySelectorAll('*').length <= COALESCE_MAX && el.querySelector(CHROME_SELECTOR) === null);

const revealUnit = (timeline: gsap.core.Timeline, el: Element, position: number) => {
  if (el.matches('[data-hairline]')) return growth(timeline, el, position);
  if (el.matches(CHROME_SELECTOR)) {
    // Decode is a `.to()`: unlike the `.from()` primitives it does not apply a
    // start state on build, so a header would sit visible showing its real text
    // until its beat — it would pop. A Fade at the same beat hides it on build
    // (`.from()` does render on creation) so the bar arrives as its text
    // scrambles, rather than being there all along.
    fade(timeline, el, position);
    return decode(timeline, el, el.textContent ?? '', position);
  }
  if (el.matches('[data-shelf-card]')) return domino(timeline, el, position);
  return ripple(timeline, el, position);
};

/**
 * CASCADE — a surface's whole content revealed in one sequence, so nothing
 * arrives un-animated (ADR-0012).
 *
 * It walks `root` in DOM order and gives every leaf its own beat at a running
 * position: a wrapper is descended into, a leaf is revealed with the primitive
 * its markers call for — a header or title Decodes, a hairline Grows, a card
 * falls in a Domino, everything else Ripples in place. The guarantee that
 * nothing pops is structural rather than a matter of hand-tagging: the walk
 * reaches every leaf, and a leaf with no tween is the only thing that can pop —
 * `.from()` hides on build, so a leaf that has a tween starts hidden.
 *
 * Skips the frame surfaces (their Wipe is a separate, stable timeline). A
 * stylesheet-hidden element (a `lg:hidden` control) is left in — animating an
 * invisible element is harmless and only spends a beat, whereas testing each for
 * `display: none` means a `getComputedStyle` per node, which is slow enough in
 * jsdom to time a large surface's tests out.
 *
 * Two step sizes give the concurrency: within a run of sibling leaves the
 * position advances by `REVEAL_STEP` (a tight in-place stagger), but descending
 * into a sub-tree advances the parent's position by only `BRANCH_STEP` before
 * the next sibling — less than the sub-tree's own span — so a component's later
 * beats overlap the next component's earlier ones. Separate components run
 * almost in parallel; the leaves inside each still iterate one after another.
 */
export const cascade = (timeline: gsap.core.Timeline, root: HTMLElement, startPosition = 0): void => {
  const visit = (el: Element, base: number) => {
    let position = base;
    for (const child of Array.from(el.children)) {
      // The frame surfaces have their own Wipe; a [data-reveal-own] sub-tree runs
      // its own timeline (a shared list, say) and must not be double-animated.
      if (child.matches('[data-panel-surface], [data-reveal-own]')) continue;
      // A box's shadow takes no beat of its own: it fades with the first thing
      // in the box after it, so it never shows as a bare gray box first.
      if (child.matches('[data-box-shadow]')) {
        ripple(timeline, child, position);
        continue;
      }
      if (isRevealUnit(child)) {
        revealUnit(timeline, child, position);
        position += REVEAL_STEP;
      } else {
        visit(child, position);
        position += BRANCH_STEP;
      }
    }
  };
  visit(root, startPosition);
};

/**
 * A panel's frame and the shadow it casts, wiped as one tween over two targets.
 *
 * They were sibling elements gated by hand at every call site, and two of the
 * four sites gated them differently — the shadow animated in while the frame
 * was still invisible, so the shadow arrived before the thing casting it. One
 * tween is a stronger guarantee than the shared component was: there is no
 * second animation for the first one to disagree with.
 */
export const panelSurface = (timeline: gsap.core.Timeline, scope: string = '') =>
  wipe(timeline, `${scope} [data-panel-surface]`.trim());

// The stepped gestures of the phone screens: the prototype's step-in,
// scan-wipe and card wipe, with its steps and durations (spec D11).

/** Seconds and steps for each gesture. */
export const STEP_IN = { duration: 0.28, steps: 6 };
export const SCAN_WIPE = { duration: 0.4, steps: 8 };
export const CARD_WIPE = { duration: 0.26, steps: 6, stagger: 0.025, staggerCap: 12 };

/** STEP-IN: a swapped region wipes in from the left in six hard steps. */
export const stepIn = (timeline: gsap.core.Timeline, target: Target, position?: Position) =>
    timeline.fromTo(
        target,
        { clipPath: 'inset(0 100% 0 0)' },
        { clipPath: 'inset(0 0% 0 0)', duration: STEP_IN.duration, ease: `steps(${STEP_IN.steps})`, clearProps: 'clipPath' },
        position,
    );

/** SCAN-WIPE: a cover draws in from the top in eight steps, like a scan line. */
export const scanWipe = (timeline: gsap.core.Timeline, target: Target, position?: Position) =>
    timeline.fromTo(
        target,
        { clipPath: 'inset(0 0 100% 0)' },
        { clipPath: 'inset(0 0 0% 0)', duration: SCAN_WIPE.duration, ease: `steps(${SCAN_WIPE.steps})`, clearProps: 'clipPath' },
        position,
    );

/** The delay of the card at `index` in a wipe-in wave. The wave stops growing after twelve cards. */
export const cardDelay = (index: number): number =>
    Math.min(index, CARD_WIPE.staggerCap) * CARD_WIPE.stagger;

/** CARD WIPE: cards arriving on a shelf wipe in from the left, one after another. */
export const cardWipe = (timeline: gsap.core.Timeline, target: Target, position?: Position) =>
    timeline.fromTo(
        target,
        { clipPath: 'inset(0 100% 0 0)' },
        {
            clipPath: 'inset(0 0% 0 0)',
            duration: CARD_WIPE.duration,
            ease: `steps(${CARD_WIPE.steps})`,
            stagger: (index: number) => cardDelay(index),
            clearProps: 'clipPath',
        },
        position,
    );

// The stepped gestures of the phone Splits, as tweens that add themselves to a
// reveal timeline. They are the prototype's CSS keyframes (step-in, scan-wipe,
// the stepped FLIP's wipe-in) moved onto GSAP with the same steps and
// durations (spec D11). A timeline built through useRevealTimeline resolves
// them at once when motion is off, so reduced motion needs nothing here.
// `gsap` here is the global type namespace the gsap package declares.

type Target = gsap.TweenTarget;
type Position = gsap.Position;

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

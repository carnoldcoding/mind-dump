// The phone screen's motion. Every tween here runs on a reveal timeline, so
// reduced motion and the motion chord resolve it at once (spec D11).
import { useRef } from "react";
import { useRevealSignal } from "../../../../../hooks/useRevealSignal";
import { useRevealTimeline } from "../../../../../hooks/useRevealTimeline";
import { cascade } from "../../../../../utils/motion";

/**
 * The prototype's step-in: a clip edge sweeps left to right in six steps over
 * 280 ms. Built on a reveal timeline, so motion off resolves it at once.
 */
export const stepIn = (timeline: gsap.core.Timeline, target: Element) =>
    timeline.fromTo(
        target,
        { clipPath: "inset(0 100% 0 0)" },
        { clipPath: "inset(0 0% 0 0)", duration: 0.28, ease: "steps(6)", clearProps: "clipPath" },
    );

/**
 * The top of a Split steps in whole when the tab opens, then only `part`
 * steps in each time `swap` changes, such as a new selection.
 */
export function useTopStepIn(swap: unknown) {
    const top = useRef<HTMLDivElement>(null);
    const part = useRef<HTMLDivElement>(null);
    const opened = useRef(false);
    const revealed = useRevealSignal();
    useRevealTimeline(revealed, (tl) => {
        const target = opened.current ? part.current : top.current;
        opened.current = true;
        if (target) stepIn(tl, target);
    }, top, [swap]);
    return { top, part };
}

/** The list under the divider cascades in once, when the tab opens. */
export function useListCascade() {
    const list = useRef<HTMLDivElement>(null);
    const revealed = useRevealSignal();
    useRevealTimeline(revealed, (tl) => {
        if (list.current) cascade(tl, list.current, 0.05);
    }, list);
    return list;
}

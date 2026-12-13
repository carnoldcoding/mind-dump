// The phone screen's motion. Every tween here runs on a reveal timeline, so
// reduced motion and the motion chord resolve it at once (spec D11).
import { useRef } from "react";
import { useRevealSignal } from "../../../../../hooks/useRevealSignal";
import { useRevealTimeline } from "../../../../../hooks/useRevealTimeline";
import { cascade, stepIn } from "../../../../../utils/motion";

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

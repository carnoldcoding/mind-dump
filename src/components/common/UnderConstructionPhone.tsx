// The Journal placeholder on a phone (spec R37): back inside the palette,
// with its own bar, and no panel.
import { useRef } from "react";
import gsap from "gsap";
import { Band, PhoneScreen, PublicBar } from "../phone";
import { useRevealSignal } from "../../hooks/useRevealSignal";
import { useRevealTimeline } from "../../hooks/useRevealTimeline";
import { decode, fade, ripple, wipe } from "../../utils/motion";
import { useLoopTimeline } from "../../hooks/useLoopTimeline";

const HEADLINE = "404: NOT FOUND";

export const UnderConstructionPhone = ({ message }: { message: string }) => {
    const scope = useRef<HTMLDivElement>(null);
    useRevealTimeline(useRevealSignal(), (tl) => {
        fade(tl, "[data-journal-title]");
        decode(tl, "[data-journal-title]", HEADLINE, "<");
        wipe(tl, "[data-journal-band]", "<0.2");
        fade(tl, "[data-journal-line]", "<0.1");
        ripple(tl, "[data-journal-pulse]", "<0.1");
    }, scope);

    // Each square shrinks and grows in two steps over 1.2 s, 0.3 s behind the one before.
    useLoopTimeline(() => {
        scope.current?.querySelectorAll("[data-journal-pulse]").forEach((square, i) => {
            gsap.timeline({ repeat: -1, delay: i * 0.3 })
                .to(square, { scale: 0.55, duration: 0.6, ease: "steps(2)" })
                .to(square, { scale: 1, duration: 0.6, ease: "steps(2)" });
        });
    }, scope);

    return (
        <PhoneScreen>
            <PublicBar title="Journal" sub="not built yet" />
            <div ref={scope} className="flex-1 flex flex-col justify-center gap-3 p-6">
                <h1 data-journal-title className="text-display leading-none uppercase tabular-nums">{HEADLINE}</h1>
                <div data-journal-band><Band>{message}</Band></div>
                <p data-journal-line className="font-mono text-nier-text-dark/75">// initialization pending //</p>
                <div className="flex gap-2" aria-hidden="true">
                    {[0, 1, 2].map(i => <span key={i} data-journal-pulse className="w-3 h-3 bg-nier-dark" />)}
                </div>
            </div>
        </PhoneScreen>
    );
};

// The Split each Body view is laid out in on a phone (spec R43): the pane of
// the selected row holds the top, the three views ride the divider, the list
// scrolls below, and the hint bar stays at the foot, because Body reports
// every error there.
import { useEffect, useRef } from "react";
import { Divider, Hint, PhoneBar, PhoneScreen, Split } from "../../../../components/phone";
import { useRevealSignal } from "../../../../hooks/useRevealSignal";
import { useRevealTimeline } from "../../../../hooks/useRevealTimeline";
import { cascade, stepIn } from "../../../../utils/motion";
import type { BodyView } from "./frame";

export type BodyTab = "today" | "plan" | "progress";

const TABS: [BodyTab, string][] = [["today", "Today"], ["plan", "Plan"], ["progress", "Progress"]];

/** What a view's phone layout gets besides its data: the tab it is, and how to change it. */
export type TabProps = { tab: BodyTab; onTab: (tab: BodyTab) => void };

/** One view in the Split. Mounted again for each tab, so the top steps in when the tab changes. */
export const BodySplit = ({ view, tab, onTab }: TabProps & { view: BodyView }) => {
    const scope = useRef<HTMLDivElement>(null);
    const top = useRef<HTMLDivElement>(null);
    const list = useRef<HTMLDivElement>(null);

    // The top wipes in, then the list cascades. A reload after a save builds
    // nothing again: the numbers change in place, as on the desktop.
    const revealed = useRevealSignal();
    useRevealTimeline(revealed, (tl) => {
        stepIn(tl, "[data-body-top]");
        if (list.current) cascade(tl, list.current, 0.1);
    }, scope);

    // Keep the selected row in sight, as the desktop frame does.
    useEffect(() => {
        list.current?.querySelector('[data-selected="true"]')?.scrollIntoView?.({ block: "nearest" });
    }, [view.selected]);

    // A new pane starts at its top: the last one may have been scrolled down.
    useEffect(() => {
        const region = top.current?.parentElement;
        if (region) region.scrollTop = 0;
    }, [view.paneKey]);

    return (
        <PhoneScreen>
            <div ref={scope} className="contents">
                <PhoneBar title={`Body · ${view.title}`} sub={view.aside} />
                <Split
                    top={
                        <div ref={top} data-body-top data-testid="body-phone-pane" className="p-3">
                            <div key={view.paneKey} className="flex flex-col gap-3">{view.pane}</div>
                        </div>
                    }
                    divider={<Divider label="Body views" items={TABS} value={tab} onChange={onTab} />}
                    foot={
                        <Hint>
                            {view.error ? <span role="alert" className="text-red-800">{view.error}</span> : view.hint}
                        </Hint>
                    }
                >
                    <div ref={list} data-testid="body-phone-list">
                        {view.chips && (
                            <div role="group" aria-label="Plan lists" className="flex gap-1 overflow-x-auto [scrollbar-width:none] p-2 border-b border-nier-150">
                                {view.chips}
                            </div>
                        )}
                        {view.list}
                    </div>
                </Split>
            </div>
        </PhoneScreen>
    );
};

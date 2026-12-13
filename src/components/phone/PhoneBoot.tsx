import { useRef } from 'react';
import { useLocation } from 'react-router';
import { useStageState } from '../../context/BootSequenceContext';
import { useRevealTimeline } from '../../hooks/useRevealTimeline';
import { decode, fade } from '../../utils/motion';

/** The page name boot decodes, from the address. */
export const bootName = (pathname: string): string => {
    const first = pathname.split('/').filter(Boolean)[0];
    return (first ?? 'current').toUpperCase();
};

/**
 * Boot on a phone, over the triangle grid: the bar wipes in at 'borders'
 * (data-boot-border), then at 'header' the page name decodes in display type
 * under it. At 'done' this unmounts and the page, with its own bar in the
 * same place, takes the title's place (spec R30, D16).
 */
export const PhoneBoot = () => {
    const { pathname } = useLocation();
    const name = bootName(pathname);
    const { active: header } = useStageState('header');
    const scope = useRef<HTMLDivElement>(null);
    useRevealTimeline(header, (tl) => {
        fade(tl, '[data-boot-title]');
        decode(tl, '[data-boot-title]', name, '<');
    }, scope, [header]);

    return (
        <div ref={scope} aria-hidden="true" className="fixed inset-0 z-[110] pointer-events-none flex flex-col">
            <div data-boot-border data-top-rule className="h-11 bg-nier-150 flex items-stretch border-b border-nier-dark/25">
                <span className="w-11 border-r border-nier-dark/15" />
                <span className="flex-1 bg-nier-100" />
                <span className="w-11 border-l border-nier-dark/15" />
            </div>
            {header && <h1 data-boot-title className="text-display uppercase text-nier-dark px-3 pt-4">{name}</h1>}
        </div>
    );
};

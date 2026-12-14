// The Review, kept in view while it is edited (spec R1–R5, R10, R12). It is
// the Library's head drawn from the editor's live state, so a change shows the
// moment it is typed, before any save.
import { useEffect, useRef, useState } from 'react';
import { ReviewCover } from '../../../../components/review/ReviewCover';
import { SECTION_GLYPH } from '../../../../utils/critique';
import { useRevealTimeline } from '../../../../hooks/useRevealTimeline';
import { decode, scanWipe } from '../../../../utils/motion';
import { Pips, TypeIcon } from '../Library/parts';

const STATUS_LABEL: Record<string, string> = { todo: 'Queued', active: 'Started', done: 'Finished' };

/** How long the title waits after the last keystroke before it decodes again. */
const TITLE_SETTLE_MS = 600;

const CLIP = '[clip-path:polygon(6px_0,100%_0,100%_calc(100%-6px),calc(100%-6px)_100%,0_100%,0_6px)]';

type Props = {
    title: string;
    type: string;
    releaseDate?: string;
    creator?: string;
    status?: string;
    rating?: number;
    imagePath?: string;
    /** The Category's sections, in order, and what is written in each. */
    sections: readonly string[];
    critique: Record<string, string | undefined>;
    counts: { genres: number; mods: number | null; screenshots: number; soundtrack: number };
    /** Opens the Critique on a section, with its field focused. */
    onSection: (section: string) => void;
    onHint?: (text: string | null) => void;
    /** The phone's band: smaller, chips in one sideways row, no readouts. */
    small?: boolean;
    /** True while the Title field has focus. */
    typingTitle?: boolean;
};

const Dots = ({ k, v }: { k: string; v: number }) => (
    <div className="flex items-baseline gap-2 text-label">
        <dt className="uppercase tracking-widest text-nier-text-dark/60">{k}</dt>
        <span aria-hidden="true" className="flex-1 border-b border-dotted border-nier-dark/30 -translate-y-[3px]" />
        <dd className="tabular-nums">{v}</dd>
    </div>
);

/**
 * The title as typed, held back while the Title field has focus until typing
 * stops, so it does not decode on every key. Any other change, such as the
 * stored Review filling the form as it opens, shows at once.
 */
const useSettledTitle = (title: string, typing: boolean) => {
    const [settled, setSettled] = useState(title);
    // Adjusted while rendering, not in an effect, so the opening fill never
    // shows a frame of the empty title.
    if (!typing && settled !== title) setSettled(title);
    useEffect(() => {
        if (!typing) return;
        const timer = setTimeout(() => setSettled(title), TITLE_SETTLE_MS);
        return () => clearTimeout(timer);
    }, [title, typing]);
    return settled;
};

export const Dossier = ({
    title, type, releaseDate, creator, status, rating, imagePath, sections, critique, counts, onSection, onHint, small = false, typingTitle = false,
}: Props) => {
    const scope = useRef<HTMLElement>(null);
    const shown = (useSettledTitle(title, typingTitle) || 'New Review').toUpperCase();
    const year = releaseDate?.slice(0, 4);
    const written = sections.filter(section => critique[section]?.trim());
    const unwritten = sections.find(section => !critique[section]?.trim());

    useRevealTimeline(true, (tl) => { scanWipe(tl, '[data-dossier-cover]'); }, scope, [imagePath]);
    useRevealTimeline(true, (tl) => { decode(tl, '[data-dossier-title]', shown); }, scope, [shown]);

    const hint = (text: string) => ({ onMouseEnter: () => onHint?.(text), onMouseLeave: () => onHint?.(null) });

    return (
        <aside ref={scope} data-reveal-own role="complementary" aria-label="Review dossier" className={`flex ${small ? 'gap-3 h-full' : 'flex-col gap-3'}`}>
            <div data-dossier-cover className={`relative ${small ? 'w-20 self-start' : 'w-full max-w-[11rem]'} aspect-[3/4] flex-shrink-0`}>
                <div className="absolute inset-0"><ReviewCover imagePath={imagePath} fill full /></div>
            </div>
            <div className={`flex flex-col ${small ? 'gap-1' : 'gap-1.5'} min-w-0 flex-1`}>
                <p className="text-eyebrow uppercase tracking-widest text-nier-text-dark/60 flex items-center gap-1.5">
                    <TypeIcon type={type} />{type}{year && ` · ${year}`}
                </p>
                <h2 data-dossier-title className={`${small ? 'text-heading line-clamp-2' : 'text-title'} uppercase tracking-wide leading-tight break-words`}>{shown}</h2>
                {creator && <p className="text-label text-nier-text-dark/70 truncate">{creator}</p>}
                <div className="flex items-center gap-2 flex-wrap">
                    {status && STATUS_LABEL[status] && (
                        <span className={`px-2 py-0.5 text-eyebrow uppercase tracking-widest leading-none ${status === 'active' ? 'bg-nier-dark text-nier-text-light' : 'bg-nier-150'}`}>{STATUS_LABEL[status]}</span>
                    )}
                    {typeof rating === 'number' && rating > 0 && <Pips value={rating} />}
                </div>
                <div className={`flex gap-1 mt-1 ${small ? 'overflow-x-auto no-scrollbar' : 'flex-wrap'}`}>
                    {/* Written sections only, and no count: CONTEXT.md draws an
                        unwritten section as nothing and never makes a Critique
                        a fraction. ＋ is the way into the rest. */}
                    {written.map(section => (
                        <button
                            key={section}
                            type="button"
                            aria-label={section}
                            onClick={() => onSection(section)}
                            {...hint(`Opens the ${section} section.`)}
                            className={`flex items-center gap-1.5 h-8 px-2 flex-shrink-0 bg-nier-dark text-nier-text-light text-label uppercase tracking-widest whitespace-nowrap ${CLIP}`}
                        >
                            <span aria-hidden="true">{SECTION_GLYPH[section] ?? '▪'}</span>{section}
                        </button>
                    ))}
                    {unwritten && (
                        <button
                            type="button"
                            aria-label="Add a section"
                            onClick={() => onSection(unwritten)}
                            {...hint('Adds a section to the Critique.')}
                            className={`flex items-center h-8 px-2.5 flex-shrink-0 border border-dashed border-nier-dark/45 text-label uppercase tracking-widest whitespace-nowrap ${CLIP}`}
                        >＋ section</button>
                    )}
                </div>
            </div>
            {!small && (
                <dl className="flex flex-col gap-1 mt-1 pt-2 border-t border-nier-150">
                    <Dots k="Genres" v={counts.genres} />
                    {counts.mods !== null && <Dots k="Mods" v={counts.mods} />}
                    <Dots k="Screenshots" v={counts.screenshots} />
                    <Dots k="Soundtrack" v={counts.soundtrack} />
                </dl>
            )}
        </aside>
    );
};

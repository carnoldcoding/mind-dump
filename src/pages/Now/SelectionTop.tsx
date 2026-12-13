// The top band of a public phone Split (spec R33, R34): the selected Review,
// and the whole band is the way to its page. No caption and no button; it
// darkens while pressed, like any other link.
import { useRef, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ReviewCover } from '../../components/review/ReviewCover';
import type { Review } from '../../store/reviews';
import { reviewPath } from '../../utils/categories';
import { useRevealSignal } from '../../hooks/useRevealSignal';
import { useRevealTimeline } from '../../hooks/useRevealTimeline';
import { decode } from '../../utils/motion';
import { scanWipe, stepIn } from '../../utils/motion';

// The scan lines over a cover, from the prototype's scan-wipe.
const SCAN_LINES = 'repeating-linear-gradient(0deg, transparent 0 2px, rgba(72,72,61,.18) 2px 3px)';

/** Five-pip rating, then the value to one decimal. A pip fills from three quarters of a point. */
export const Pips = ({ value }: { value?: number }) => {
    if (value == null) return null;
    return (
        <span className="inline-flex items-center gap-1" title={`${value} / 5`}>
            {[0, 1, 2, 3, 4].map(i => (
                <span key={i} aria-hidden="true" className={`w-2 h-2 ${value >= i + 0.75 ? 'bg-nier-dark' : 'border border-nier-dark/40'}`} />
            ))}
            <span className="ml-1 text-label tabular-nums">{value.toFixed(1)}</span>
        </span>
    );
};

/**
 * The selected Review at the band's full height. Mount it with `key` set to
 * the Review, so a new selection steps in, its cover scans in, and its title
 * decodes, as a fresh entrance.
 */
export const SelectionTop = ({ review, children }: { review: Review; children?: ReactNode }) => {
    const scope = useRef<HTMLDivElement>(null);
    const revealed = useRevealSignal();
    useRevealTimeline(revealed, (tl) => {
        stepIn(tl, '[data-top-link]');
        scanWipe(tl, '[data-top-cover]', '<');
        decode(tl, '[data-top-title]', review.title, '<');
    }, scope);

    return (
        <div ref={scope} className="h-full">
            <Link data-top-link to={reviewPath(review)}
                className="h-full flex gap-3 p-3 active:bg-nier-dark/10 transition-colors duration-100">
                <div data-top-cover className="relative h-full aspect-[3/4] flex-shrink-0">
                    <ReviewCover imagePath={review.image_path} fill full />
                    <span aria-hidden="true" className="absolute inset-0 pointer-events-none" style={{ backgroundImage: SCAN_LINES }} />
                </div>
                <div className="flex flex-col gap-1 min-w-0 flex-1 justify-center">
                    <h2 data-top-title className="text-heading uppercase tracking-wide leading-tight tabular-nums line-clamp-2">{review.title}</h2>
                    {children}
                    {review.genres && review.genres.length > 0 && (
                        <div className="flex gap-1 overflow-hidden">
                            {review.genres.map(genre => (
                                <span key={genre} className="flex-shrink-0 px-1.5 text-eyebrow uppercase bg-nier-150/60">{genre}</span>
                            ))}
                        </div>
                    )}
                </div>
            </Link>
        </div>
    );
};

/** One fact line under the title. `dim` for the secondary line. */
export const TopLine = ({ children, dim = false }: { children: ReactNode; dim?: boolean }) => (
    <p className={`text-label uppercase tracking-wide truncate ${dim ? 'text-nier-text-dark/70' : ''}`}>{children}</p>
);

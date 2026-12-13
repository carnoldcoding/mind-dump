// The phone rule's parts (docs/chrome.md, "Phone"). On a phone the screen is
// the window: one bar on top, then the screen's own regions, separated by dark
// bands. Nothing here draws a panel with an offset shadow.
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { OPENED_FROM_SYSTEM_HOME } from './systemHome';
import { raiseKeyboard } from './keyboard';
import { navItems } from '../layout/NavItems';
import { useTrustedDevice } from '../../context/trustedDevice';
import { useReviews } from '../../store/reviews';
import { readoutsFor } from '../../utils/readouts';
import { useSearch } from '../search/useSearch';
import { useRevealTimeline } from '../../hooks/useRevealTimeline';
import { useScrollLock } from '../../utils/scrollLock';

/** A whole phone screen: the bar, then regions that fill the rest. Only inner regions scroll. */
export const PhoneScreen = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
    <div className={`h-dvh flex flex-col bg-nier-100 ${className}`}>{children}</div>
);

type BarProps = {
    /** The left key. Defaults to System home. */
    left?: ReactNode;
    title: ReactNode;
    sub?: ReactNode;
    /** One key, or two where the screen names two. */
    right?: ReactNode;
};

/**
 * The one bar, 44 px. It carries data-boot-border so boot wipes it in where
 * the desktop wipes in the nav band, and its keys domino in after.
 */
export const PhoneBar = ({ left, title, sub, right }: BarProps) => (
    <header data-boot-border className="h-11 bg-nier-150 flex items-stretch flex-shrink-0 border-b border-nier-dark/25 relative z-30">
        {left ?? <HomeKey />}
        <div className="flex-1 min-w-0 flex flex-col justify-center px-3 bg-nier-100">
            <span className="text-label uppercase tracking-widest leading-tight truncate">{title}</span>
            {sub && <span className="text-eyebrow uppercase tracking-widest text-nier-text-dark/50 leading-tight truncate">{sub}</span>}
        </div>
        {right}
    </header>
);

const keyClass = (on?: boolean, edge: 'l' | 'r' = 'l') =>
    `w-11 flex-shrink-0 flex items-center justify-center text-title border-${edge} border-nier-dark/15 ${on ? 'bg-nier-dark text-nier-text-light' : 'active:bg-nier-dark/15'}`;

type KeyProps = { label: string; children: ReactNode; on?: boolean; onClick?: () => void; to?: string; edge?: 'l' | 'r' };

/** A square key in the bar. A link when `to` is given. */
export const BarKey = ({ label, children, on, onClick, to, edge = 'l' }: KeyProps) =>
    to ? <Link to={to} aria-label={label} className={keyClass(on, edge)}>{children}</Link>
       : <button type="button" aria-label={label} aria-pressed={on} onClick={onClick} className={keyClass(on, edge)}>{children}</button>;

/** The four-square mark: back to System home. */
export const HomeKey = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const fromHome = (location.state as Record<string, unknown> | null)?.[OPENED_FROM_SYSTEM_HOME] === true;
    const goHome = () => (fromHome ? navigate(-1) : navigate('/system', { replace: true }));
    return (
        <BarKey label="System home" edge="r" onClick={goHome}>
            <span aria-hidden="true" className="grid grid-cols-2 gap-0.5">{[0, 1, 2, 3].map(i => <span key={i} className="w-1.5 h-1.5 bg-nier-dark" />)}</span>
        </BarKey>
    );
};

export const BackKey = ({ to, onClick }: { to?: string; onClick?: () => void }) => (
    <BarKey to={to} onClick={onClick} label="Back" edge="r"><span className="text-heading">◀</span></BarKey>
);

const SearchGlyph = () => <ion-icon name="search-sharp" style={{ fontSize: '18px' }}></ion-icon>;

/**
 * The bar of a public screen: ☰ (or ◀) on the left, ⌕ on the right. ⌕ opens
 * the same Search as Cmd/Ctrl+K; a phone had no way in before.
 */
export const PublicBar = ({ title, sub, back }: { title: ReactNode; sub?: ReactNode; back?: string }) => {
    const [menu, setMenu] = useState(false);
    const search = useSearch();
    return (
        <>
            <PhoneBar
                title={title}
                sub={sub}
                left={back ? <BackKey to={back} /> : (
                    <BarKey label="Open menu" onClick={() => setMenu(true)} edge="r">
                        <span aria-hidden="true" className="flex flex-col gap-1">{[0, 1, 2].map(i => <span key={i} className="w-5 h-0.5 bg-nier-dark block" />)}</span>
                    </BarKey>
                )}
                right={<BarKey label="Search" onClick={() => { raiseKeyboard(); search.open(); }}><SearchGlyph /></BarKey>}
            />
            {menu && <PhoneMenu onClose={() => setMenu(false)} />}
        </>
    );
};

/** The whole-screen menu: one row per page, then the footer readouts the phone used to hide. */
export const PhoneMenu = ({ onClose }: { onClose: () => void }) => {
    const { pathname } = useLocation();
    const { trusted } = useTrustedDevice();
    const { reviews } = useReviews();
    const readouts = useMemo(() => readoutsFor(reviews), [reviews]);
    const items = navItems.filter(item => item.path !== '/system' || trusted);
    const scope = useRef<HTMLDivElement>(null);
    useScrollLock(true);
    // The prototype's drawer-in: the menu slides from the left in six steps.
    useRevealTimeline(true, (tl) => {
        if (scope.current) tl.fromTo(scope.current, { xPercent: -100 }, { xPercent: 0, duration: 0.28, ease: 'steps(6)', clearProps: 'transform' });
    }, scope);

    const rows: [string, ReactNode][] = [
        ['In progress', readouts.inProgress],
        ['Queued', readouts.queued],
        [`Finished ${new Date().getFullYear()}`, readouts.finishedThisYear],
        ['Avg rating', readouts.averageRating === null ? '—' : readouts.averageRating.toFixed(1)],
    ];

    return (
        <div ref={scope} role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-[120] bg-nier-100 flex flex-col">
            <div className="h-11 flex items-stretch bg-nier-150 border-b border-nier-dark/25 flex-shrink-0">
                <span className="flex-1 flex items-center px-3 text-label uppercase tracking-widest">Menu</span>
                <BarKey label="Close menu" onClick={onClose}>✕</BarKey>
            </div>
            <nav className="flex flex-col gap-1.5 p-3">
                {items.map(item => {
                    const here = item.path === '/' ? pathname === '/' : pathname === item.path || pathname.startsWith(item.path + '/');
                    return (
                        <Link key={item.path} to={item.path} onClick={onClose} aria-current={here ? 'page' : undefined}
                            className={`flex items-center gap-3 h-14 pl-2 pr-4 uppercase text-title tracking-wide ${here ? 'bg-nier-dark text-nier-text-light' : 'bg-nier-150/50 active:bg-nier-150'}`}>
                            <span className={`w-9 h-9 flex items-center justify-center p-1.5 ${here ? 'bg-nier-text-light' : 'bg-nier-dark'}`}>
                                <img src={here ? item.iconActive : item.icon} alt="" className="w-full h-full object-contain" />
                            </span>
                            <span className="flex-1">{item.label}</span>
                            {here && <span className="text-label" aria-hidden="true">➤</span>}
                        </Link>
                    );
                })}
            </nav>
            <div className="mt-auto mx-3 nier-dot-pattern h-6 bg-nier-100" aria-hidden="true" />
            <dl aria-label="Collection status" className="grid grid-cols-2 gap-x-4 gap-y-2 p-3 pb-6">
                {rows.map(([k, v]) => (
                    <div key={k} className="flex flex-col">
                        <dt className="text-eyebrow uppercase tracking-widest text-nier-text-dark/50">{k}</dt>
                        <dd className="text-heading tabular-nums">{v}</dd>
                    </div>
                ))}
            </dl>
        </div>
    );
};

type DividerProps<K extends string> = {
    items: [K, ReactNode][];
    value: K;
    onChange: (key: K) => void;
    /** Drawn after the active key's label, such as ▼ or ▲ on a sort. */
    suffix?: ReactNode;
    label?: string;
};

/** The dark divider of a Split, carrying a screen's modes or sorts. */
export const Divider = <K extends string>({ items, value, onChange, suffix, label }: DividerProps<K>) => (
    <div role="tablist" aria-label={label} className="flex items-stretch h-9 bg-nier-dark text-nier-text-light flex-shrink-0">
        {items.map(([key, text]) => (
            <button key={key} type="button" role="tab" aria-selected={value === key} onClick={() => onChange(key)}
                className={`flex-1 min-w-0 px-1 text-eyebrow uppercase tracking-widest truncate ${value === key ? 'bg-nier-text-light text-nier-text-dark' : 'active:bg-nier-text-light/20'}`}>
                {text}{value === key && suffix ? suffix : null}
            </button>
        ))}
    </div>
);

/**
 * "Pick a thing, see the thing": the thing on top, the divider, the list
 * below. Only the list scrolls; the top scrolls itself when it is taller.
 */
export const Split = ({ top, topClassName = 'h-[44%]', divider, children, foot }: {
    top: ReactNode;
    /** The top's height, such as h-[30%] or h-[46%]. */
    topClassName?: string;
    divider: ReactNode;
    children: ReactNode;
    /** Pinned under the list, such as a hint bar or a log bar. */
    foot?: ReactNode;
}) => (
    <>
        <section className={`${topClassName} flex-shrink-0 overflow-y-auto bg-nier-100-lighter/40`}>{top}</section>
        {divider}
        <div className="flex-1 min-h-0 overflow-y-auto">{children}</div>
        {foot}
    </>
);

/** A dark band heading a region. */
export const Band = ({ children, right, className = '' }: { children: ReactNode; right?: ReactNode; className?: string }) => (
    <h3 className={`flex items-center justify-between gap-2 bg-nier-dark text-nier-text-light px-3 h-7 text-eyebrow uppercase tracking-widest flex-shrink-0 ${className}`}>
        <span className="truncate">{children}</span>{right != null && <span className="tabular-nums">{right}</span>}
    </h3>
);

/** The hint line at a screen's foot, where an app reports what it is doing. */
export const Hint = ({ children }: { children: ReactNode }) => (
    <div role="status" className="flex items-center gap-2 px-3 min-h-9 border-t border-nier-150 flex-shrink-0 bg-nier-100">
        <span aria-hidden="true" className="w-1 h-4 bg-nier-dark flex-shrink-0" />
        <p className="text-eyebrow uppercase tracking-wide text-nier-text-dark/70">{children}</p>
    </div>
);

/** `label ...... value`, one fact on one line. */
export const Dots = ({ k, v }: { k: ReactNode; v: ReactNode }) => (
    <div className="flex items-baseline gap-2 text-label">
        <span className="uppercase tracking-wide text-nier-text-dark/60 whitespace-nowrap">{k}</span>
        <span aria-hidden="true" className="flex-1 border-b border-dotted border-nier-dark/30 -translate-y-[3px]" />
        <span className="uppercase tabular-nums text-right truncate">{v}</span>
    </div>
);

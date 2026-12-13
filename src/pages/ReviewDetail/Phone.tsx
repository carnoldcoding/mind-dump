// A Review's page on a phone (spec R35). One scrolling column with no box in
// a box: the cover as a full-width hero with the title over it, the facts,
// then the section keys pinned under the bar while the Critique runs as page
// text. Audio rows and screenshots get thumb-sized controls.
import { useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import { PhoneScreen, PublicBar } from "../../components/phone";
import { Modal } from "../../components/common/Modal";
import Loader from "../../components/common/Loader";
import { ReviewCover } from "../../components/review/ReviewCover";
import { useRevealSignal } from "../../hooks/useRevealSignal";
import { useRevealTimeline } from "../../hooks/useRevealTimeline";
import { useRetained } from "../../hooks/useRetained";
import { decode, fade, ripple, scanWipe, stepIn } from "../../utils/motion";
import { SECTION_GLYPH, writtenSections } from "../../utils/critique";
import AudioPlayer from "./AudioPlayer";
import { creatorOf, sectionLabel, useReviewRecord } from "./useReviewRecord";

/** Five pips for the five-point rating, then the number. */
const Pips = ({ value }: { value: number }) => (
    <span className="inline-flex items-center gap-1" aria-label={`Rated ${value} of 5`}>
        {[0, 1, 2, 3, 4].map(i => (
            <span key={i} aria-hidden="true" className={`w-2 h-2 ${value >= i + 0.75 ? "bg-nier-text-light" : "border border-nier-text-light/50"}`} />
        ))}
        <span aria-hidden="true" className="ml-1 text-label tabular-nums text-nier-text-light">{value.toFixed(1)}</span>
    </span>
);

export const PhoneReviewDetail = () => {
    const { pathname } = useLocation();
    const { slug } = useParams<{ category: string; slug: string }>();
    // The Category in the address, such as `games`: the bar's second line and where ◀ goes.
    const parent = pathname.split("/")[1];
    const { loading, error, data, mods, tracks, screenshots } = useReviewRecord(slug);
    const [selectedTab, setSelectedTab] = useState("");
    const [shot, setShot] = useState<number | null>(null);
    const shownShot = useRetained(shot);
    const revealed = useRevealSignal();

    // The first written section opens, as on the desktop.
    const firstTab = data ? (writtenSections(data)[0] ?? (data.mods?.length ? "mods" : "")) : "";
    const activeTab = selectedTab || firstTab;
    const title: string = data?.title ?? "";

    // The hero wipes, the title decodes over it, then the facts ripple in.
    const scope = useRef<HTMLDivElement>(null);
    useRevealTimeline(revealed, (tl) => {
        scanWipe(tl, "[data-phone-cover]");
        fade(tl, "[data-phone-title]", "<0.1");
        decode(tl, "[data-phone-title]", title.toUpperCase(), "<");
        ripple(tl, "[data-phone-fact]", "<0.1");
    }, scope, [loading, title]);

    // A new section steps in, as the prototype's swapped content does.
    const articleRef = useRef<HTMLElement>(null);
    useRevealTimeline(revealed, (tl) => {
        if (articleRef.current) stepIn(tl, articleRef.current);
    }, articleRef, [activeTab, loading]);

    const back = `/${parent}`;

    if (loading || error || !data) {
        return (
            <PhoneScreen>
                <PublicBar title={title || parent} sub={parent} back={back} />
                {/* The spinner is fixed over the screen; it must not take the ◀ key's taps. */}
                {loading && <div className="pointer-events-none"><Loader /></div>}
                {error && <p className="p-3">Error: {error}</p>}
            </PhoneScreen>
        );
    }

    const year = data.release_date?.trim().slice(0, 4);
    const dates = [
        data.release_date?.trim(),
        data.status === "done" && data.date_completed?.trim() ? `finished ${data.date_completed.trim()}` : null,
        data.status === "active" && data.date_started?.trim() ? `started ${data.date_started.trim()}` : null,
    ].filter(Boolean).join(" · ");

    const written = writtenSections(data);
    const sections = [...written, ...(data.type === "game" && mods.length > 0 ? ["mods"] : [])];
    const activeContent: string = written.includes(activeTab) ? data.review[activeTab] : "";

    return (
        <PhoneScreen>
            <PublicBar title={title} sub={parent} back={back} />
            <div ref={scope} className="flex-1 min-h-0 overflow-y-auto">
                <div className="relative aspect-[4/3]">
                    <div data-phone-cover className="absolute inset-0">
                        <ReviewCover imagePath={data.image_path} fill full />
                    </div>
                    <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-nier-dark/95 via-nier-dark/30 to-transparent" />
                    <div className="absolute bottom-0 inset-x-0 p-3 flex flex-col gap-1">
                        <p data-phone-fact className="text-eyebrow uppercase tracking-widest text-nier-text-light/70">
                            {[data.type, year].filter(Boolean).join(" · ")}
                        </p>
                        <h1 data-phone-title className="text-display leading-none uppercase text-nier-text-light tabular-nums break-words">
                            {title.toUpperCase()}
                        </h1>
                        {data.status === "done" && typeof data.rating === "number" && (
                            <span data-phone-fact><Pips value={data.rating} /></span>
                        )}
                    </div>
                </div>

                <div className="p-3 flex flex-col gap-3">
                    <div data-phone-fact className="flex items-center gap-2 border-t border-nier-dark/30 pt-2 min-w-0">
                        <span aria-hidden="true">❖</span>
                        <span className="uppercase tracking-wide truncate">{creatorOf(data)}</span>
                        {dates && <span className="ml-auto flex-shrink-0 text-label tabular-nums text-nier-text-dark/60">{dates}</span>}
                    </div>
                    {data.genres?.length > 0 && (
                        <div data-phone-fact className="flex flex-wrap gap-1">
                            {data.genres.map((genre: string) => (
                                <Link key={genre} to={`/${parent}?genre=${genre}`} className="px-2 h-8 flex items-center text-label bg-nier-150/60 active:bg-nier-150">
                                    {genre}
                                </Link>
                            ))}
                        </div>
                    )}
                    {data.description && <p data-phone-fact className="leading-relaxed">{data.description}</p>}
                </div>

                {sections.length > 0 ? (
                    <>
                        <div role="tablist" aria-label="Sections" className="sticky top-0 z-10 flex gap-0.5 overflow-x-auto [scrollbar-width:none] bg-nier-100 px-3 pt-2 border-b-2 border-nier-dark">
                            {sections.map(key => (
                                <button
                                    key={key}
                                    type="button"
                                    role="tab"
                                    aria-selected={activeTab === key}
                                    onClick={() => setSelectedTab(key)}
                                    className={`flex-shrink-0 flex items-center gap-1.5 px-3 text-label uppercase tracking-widest ${
                                        activeTab === key ? "h-10 bg-nier-dark text-nier-text-light" : "h-9 mt-1 bg-nier-150/60 active:bg-nier-150"
                                    }`}
                                >
                                    <span aria-hidden="true">{SECTION_GLYPH[key] ?? "▪"}</span>
                                    {key === "mods" ? `Mods (${mods.length})` : sectionLabel(key)}
                                </button>
                            ))}
                        </div>

                        <article ref={articleRef} key={activeTab} className="p-3 pb-8 flex flex-col gap-3">
                            <p className="text-eyebrow uppercase tracking-widest text-nier-text-dark/60">
                                {activeTab === "mods" ? "Installed mods" : sectionLabel(activeTab)}
                            </p>

                            {activeTab === "mods" ? (
                                <ul className="flex flex-col gap-2">
                                    {mods.map((mod, i) => {
                                        const inner = (
                                            <>
                                                <span className="flex items-center gap-2">
                                                    <span aria-hidden="true">◎</span>
                                                    <span className="flex-1 min-w-0 uppercase truncate">{mod.name}</span>
                                                    <span className="text-label tabular-nums">[{String(i + 1).padStart(2, "0")}]</span>
                                                </span>
                                                {mod.author && <span className="pl-6 text-label text-nier-text-dark/60">{mod.author}</span>}
                                                {mod.notes && <span className="pl-6 text-label whitespace-pre-wrap">{mod.notes}</span>}
                                            </>
                                        );
                                        const rowClass = "flex flex-col gap-0.5 border-b border-nier-150 pb-2";
                                        return (
                                            <li key={i}>
                                                {mod.url
                                                    ? <a href={mod.url} target="_blank" rel="noreferrer" className={`${rowClass} active:bg-nier-150/50`}>{inner}</a>
                                                    : <div className={rowClass}>{inner}</div>}
                                            </li>
                                        );
                                    })}
                                </ul>
                            ) : (
                                <p className="leading-relaxed whitespace-pre-wrap">{activeContent}</p>
                            )}

                            {activeTab === "sound" && tracks.length > 0 && (
                                <ul className="border-t border-nier-150">
                                    {tracks.map((track, i) => (
                                        <AudioPlayer key={track._id} src={track.url} title={track.title} index={i} phone />
                                    ))}
                                </ul>
                            )}

                            {activeTab === "graphics" && screenshots.length > 0 && (
                                <div className="grid grid-cols-2 gap-1.5">
                                    {screenshots.map((img, i) => (
                                        <button
                                            key={img._id}
                                            type="button"
                                            onClick={() => setShot(i)}
                                            aria-label={img.title || `Screenshot ${i + 1}`}
                                            className="aspect-video bg-nier-150/40 overflow-hidden"
                                        >
                                            <img src={img.url} alt="" loading="lazy" className="w-full h-full object-cover" />
                                        </button>
                                    ))}
                                </div>
                            )}
                        </article>
                    </>
                ) : (
                    <p className="p-3 text-nier-text-dark/60">{title} — not written up yet</p>
                )}
            </div>

            {/* A full-screen dark lightbox. A tap anywhere closes it. */}
            {shownShot != null && screenshots[shownShot] && (
                <Modal
                    open={shot != null}
                    onClose={() => setShot(null)}
                    label={screenshots[shownShot].title || "Screenshot"}
                    backdropClassName="z-[200] flex"
                    className="w-full h-dvh bg-nier-dark flex flex-col"
                    shadow={false}
                    sheet={false}
                >
                    <div className="flex-1 min-h-0 flex flex-col" onClick={() => setShot(null)}>
                        <div className="h-11 flex items-center justify-between px-3 text-nier-text-light text-label uppercase tracking-widest flex-shrink-0">
                            <span className="truncate">Screenshot {shownShot + 1} / {screenshots.length}</span>
                            <button type="button" aria-label="Close screenshot" className="w-11 h-11 -mr-3 flex items-center justify-center">✕</button>
                        </div>
                        <div className="flex-1 min-h-0 flex items-center">
                            <img src={screenshots[shownShot].url} alt={screenshots[shownShot].title || "Screenshot"} className="w-full max-h-full object-contain" />
                        </div>
                    </div>
                </Modal>
            )}
        </PhoneScreen>
    );
};

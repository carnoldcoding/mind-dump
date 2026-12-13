// Map on a phone (spec R44): a Split. The selected Quest's detail on top, the
// Graph or Tree lens below, the lens keys and the counts on the divider.
import { useMemo, useRef, useState } from "react";
import type { MindQuest } from "../../../../../types/mind";
import { useMindGraph } from "../../../../../store/mind";
import { useRevealTimeline } from "../../../../../hooks/useRevealTimeline";
import { usePulse } from "../../../../../hooks/usePulse";
import { decode, fade, stepIn } from "../../../../../utils/motion";
import { Split } from "../../../../../components/phone";
import { groupByDiscipline, isDue } from "../model";
import { Chronicle, Lore, Overview, type Tab } from "../Map/NodeDetail";
import { Legend, NodeMarks } from "../Map/graph";
import { NODE_R, stateOf, useElementSize, useForceLayout, useGraphModel } from "../Map/layout";

type Lens = "graph" | "tree";

const TABS: [Tab, string][] = [["overview", "Overview"], ["chronicle", "Chronicle"], ["lore", "Lore"]];

/** The selected Quest: its title, its discipline, and the Overview, Chronicle and Lore tabs. */
const QuestDetail = ({ quest, quests, onPick }: { quest: MindQuest; quests: MindQuest[]; onPick: (slug: string) => void }) => {
    const [tab, setTab] = useState<Tab>("overview");
    const bySlug = useMemo(() => new Map(quests.map(q => [q.slug, q])), [quests]);
    const title = quest.title.toUpperCase();
    const scope = useRef<HTMLDivElement>(null);

    // A new Quest wipes in and its title decodes; a new tab wipes its body in.
    useRevealTimeline(true, (tl) => {
        stepIn(tl, "[data-quest-top]");
        fade(tl, "[data-detail-title]", "<");
        decode(tl, "[data-detail-title]", title, "<");
    }, scope, [quest._id]);
    useRevealTimeline(true, (tl) => { stepIn(tl, "[data-tab-body]"); }, scope, [tab]);

    return (
        <div ref={scope} className="p-3">
            <div data-quest-top className="flex flex-col gap-2">
                <div>
                    <h2 data-detail-title className="text-heading uppercase tracking-wide tabular-nums leading-tight">{title}</h2>
                    <p className="text-eyebrow uppercase tracking-widest text-nier-text-dark/60">{quest.domain} / {quest.discipline}</p>
                </div>
                <div role="tablist" aria-label="Quest detail" className="flex gap-1">
                    {TABS.map(([key, label]) => (
                        <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
                            className={`flex-1 h-8 text-label uppercase tracking-widest ${tab === key ? "bg-nier-dark text-nier-text-light" : "bg-nier-150/50 active:bg-nier-150"}`}>
                            {label}
                        </button>
                    ))}
                </div>
                <div data-tab-body className="flex flex-col gap-1 text-label">
                    {tab === "overview" && <Overview quest={quest} bySlug={bySlug} onSelect={onPick} />}
                    {tab === "chronicle" && <Chronicle slug={quest.slug} />}
                    {tab === "lore" && <Lore quest={quest} bySlug={bySlug} onSelect={onPick} />}
                </div>
            </div>
        </div>
    );
};

// Past this many pixels a press is a pan, not a tap.
const TAP_SLOP = 6;

/** The Graph lens: one finger pans, a tap on a node selects it. */
const GraphLens = ({ quests, selected, onPick }: { quests: MindQuest[]; selected: string | null; onPick: (slug: string) => void }) => {
    const wrapRef = useRef<HTMLDivElement>(null);
    const { nodes, links } = useGraphModel(quests);
    const size = useElementSize(wrapRef);
    useForceLayout(nodes, links, size);
    const [pan, setPan] = useState({ x: 0, y: 0 });
    const press = useRef<{ x: number; y: number; px: number; py: number; moved: boolean; slug: string | null } | null>(null);
    const ring = useRef<SVGRectElement>(null);
    usePulse(ring, selected !== null, selected);

    const onPointerDown = (e: React.PointerEvent) => {
        const slug = (e.target as Element).closest?.("[data-node]")?.getAttribute("data-node") ?? null;
        press.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, moved: false, slug };
    };
    const onPointerMove = (e: React.PointerEvent) => {
        const p = press.current;
        if (!p) return;
        const dx = e.clientX - p.x, dy = e.clientY - p.y;
        if (!p.moved && Math.hypot(dx, dy) < TAP_SLOP) return;
        p.moved = true;
        setPan({ x: p.px + dx, y: p.py + dy });
    };
    const onPointerUp = () => {
        const p = press.current;
        press.current = null;
        if (p && !p.moved && p.slug) onPick(p.slug);
    };

    return (
        <div className="relative h-full bg-nier-100-lighter overflow-hidden touch-none">
            <div ref={wrapRef} className="absolute inset-0"
                onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
                onPointerCancel={() => { press.current = null; }} onPointerLeave={() => { press.current = null; }}>
                <svg width={size.w} height={size.h} className="block select-none">
                    <g transform={`translate(${pan.x},${pan.y})`}>
                        {links.map((l, i) => {
                            const lit = selected !== null && (l.source.slug === selected || l.target.slug === selected);
                            return <line key={i} x1={l.source.x} y1={l.source.y} x2={l.target.x} y2={l.target.y}
                                stroke="var(--color-nier-dark)" strokeWidth={0.8} strokeOpacity={lit ? 0.8 : 0.3} />;
                        })}
                        {nodes.map(n => {
                            const on = n.slug === selected;
                            return (
                                <g key={n.slug} data-node={n.slug} transform={`translate(${n.x ?? 0},${n.y ?? 0})`} className="cursor-pointer">
                                    {/* A 40 px target around a node a finger can hit. */}
                                    <circle r={20} fill="transparent" />
                                    <NodeMarks state={stateOf(n)} due={isDue(n)} />
                                    {on && <rect ref={ring} x={-NODE_R - 5} y={-NODE_R - 5} width={(NODE_R + 5) * 2} height={(NODE_R + 5) * 2}
                                        fill="none" stroke="var(--color-nier-dark)" strokeWidth={1} />}
                                    <text y={NODE_R + 9} textAnchor="middle" fontSize={7} fill="var(--color-nier-text-dark)" fontWeight={on ? 700 : 400}>
                                        {n.title.length > 22 ? n.title.slice(0, 21) + "…" : n.title}
                                    </text>
                                </g>
                            );
                        })}
                    </g>
                </svg>
            </div>
            <Legend className="left-1 bottom-1 gap-x-2 px-1" swatch={18} r={5} />
        </div>
    );
};

/** The Tree lens: each discipline's Quests as chips; a tap selects one. */
const TreeLens = ({ quests, selected, onPick }: { quests: MindQuest[]; selected: string | null; onPick: (slug: string) => void }) => (
    <div className="p-3 flex flex-col gap-3">
        {groupByDiscipline(quests).map(([key, qs]) => (
            <div key={key}>
                <p className="text-eyebrow uppercase tracking-widest text-nier-text-dark/60 mb-1">{key}</p>
                <div className="flex flex-wrap gap-1">
                    {qs.map(q => {
                        const s = stateOf(q);
                        const tone = s === "prestiged" ? "bg-nier-dark text-nier-text-light border-nier-dark"
                            : s === "mastered" ? "border-nier-dark"
                                : s === "progress" ? "border-nier-dark/60"
                                    : "border-nier-dark/25 text-nier-text-dark/50";
                        return (
                            <button key={q._id} type="button" onClick={() => onPick(q.slug)} title={q.title} aria-pressed={selected === q.slug}
                                className={`px-2 h-8 text-label border ${tone} ${selected === q.slug ? "outline-2 outline-offset-1 outline-nier-dark" : ""}`}>
                                {q.slug}
                            </button>
                        );
                    })}
                </div>
            </div>
        ))}
    </div>
);

export const MapPhone = () => {
    const { quests, disciplines, loading, error } = useMindGraph();
    const [picked, setPicked] = useState<string | null>(null);
    const [lens, setLens] = useState<Lens>("graph");

    // The selection starts on the first Quest, and falls back to it if the picked one leaves the graph.
    const quest = quests.find(q => q.slug === picked) ?? quests[0] ?? null;
    const selected = quest?.slug ?? null;
    const mastered = quests.filter(q => q.mastered).length;

    if (error || loading) {
        return <p className="p-3 text-label text-nier-text-dark/70">{error ? "Couldn't reach the learning API." : "Loading…"}</p>;
    }

    const divider = (
        <div className="flex items-stretch h-9 bg-nier-dark text-nier-text-light flex-shrink-0">
            <div role="tablist" aria-label="Lens" className="flex items-stretch">
                {([["graph", "Graph"], ["tree", "Tree"]] as [Lens, string][]).map(([key, label]) => (
                    <button key={key} type="button" role="tab" aria-selected={lens === key} onClick={() => setLens(key)}
                        className={`px-3 text-eyebrow uppercase tracking-widest ${lens === key ? "bg-nier-text-light text-nier-text-dark" : "active:bg-nier-text-light/20"}`}>
                        {label}
                    </button>
                ))}
            </div>
            <span className="flex-1 min-w-0 overflow-hidden whitespace-nowrap flex items-center justify-end gap-2.5 pr-3 text-eyebrow uppercase tracking-widest tabular-nums">
                <span>Quests {quests.length}</span><span>Mastered {mastered}</span><span title="Disciplines">Disc {disciplines.length}</span>
            </span>
        </div>
    );

    return (
        <Split
            topClassName="h-[46%]"
            top={quest
                ? <QuestDetail key={quest._id} quest={quest} quests={quests} onPick={setPicked} />
                : <p className="p-3 text-label text-nier-text-dark/50">No Quests yet.</p>}
            divider={divider}
        >
            {lens === "graph"
                ? <GraphLens quests={quests} selected={selected} onPick={setPicked} />
                : <TreeLens quests={quests} selected={selected} onPick={setPicked} />}
        </Split>
    );
};

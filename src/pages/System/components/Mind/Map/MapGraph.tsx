import { useRef, useState } from "react";
import type { MindQuest } from "../../../../../types/mind";
import { isDue } from "../model";
import { Legend, NodeMarks } from "./graph";
import { NODE_R, stateOf, useElementSize, useForceLayout, useGraphModel, type SimNode } from "./layout";
import NodeDetail from "./NodeDetail";

// The Map's Graph lens (spec §8): an Obsidian-style force-directed canvas of the
// quest wikilink graph. d3-force computes positions; we render SVG in the app's
// chrome tokens and hand-roll pan / zoom / node-drag. Read-only.

const MapGraph = ({ quests }: { quests: MindQuest[] }) => {
    const wrapRef = useRef<HTMLDivElement>(null);
    const [view, setView] = useState({ x: 0, y: 0, k: 1 });
    const [hover, setHover] = useState<string | null>(null);
    const [selected, setSelected] = useState<string | null>(null);
    // Live pointer interaction state, kept in a ref so handlers don't re-bind.
    const drag = useRef<{ mode: "pan" | "node" | null; node?: SimNode; startX: number; startY: number; vx: number; vy: number }>({ mode: null, startX: 0, startY: 0, vx: 0, vy: 0 });

    const { nodes, links, neighbors } = useGraphModel(quests);
    const size = useElementSize(wrapRef);
    const simRef = useForceLayout(nodes, links, size);

    // Screen → world coordinates, undoing the pan/zoom transform.
    const toWorld = (clientX: number, clientY: number) => {
        const r = wrapRef.current!.getBoundingClientRect();
        return { x: (clientX - r.left - view.x) / view.k, y: (clientY - r.top - view.y) / view.k };
    };

    const onWheel = (e: React.WheelEvent) => {
        e.preventDefault();
        const r = wrapRef.current!.getBoundingClientRect();
        const px = e.clientX - r.left, py = e.clientY - r.top;
        const k = Math.min(3, Math.max(0.25, view.k * (e.deltaY < 0 ? 1.1 : 1 / 1.1)));
        // Keep the point under the cursor fixed.
        setView(v => ({ k, x: px - ((px - v.x) / v.k) * k, y: py - ((py - v.y) / v.k) * k }));
    };

    const onPointerDownBg = (e: React.PointerEvent) => {
        (e.target as Element).setPointerCapture?.(e.pointerId);
        drag.current = { mode: "pan", startX: e.clientX, startY: e.clientY, vx: view.x, vy: view.y };
    };
    const onPointerDownNode = (e: React.PointerEvent, n: SimNode) => {
        e.stopPropagation();
        (e.target as Element).setPointerCapture?.(e.pointerId);
        const w = toWorld(e.clientX, e.clientY);
        n.fx = w.x; n.fy = w.y;
        simRef.current?.alphaTarget(0.3).restart();
        drag.current = { mode: "node", node: n, startX: e.clientX, startY: e.clientY, vx: 0, vy: 0 };
    };
    const onPointerMove = (e: React.PointerEvent) => {
        const d = drag.current;
        if (d.mode === "pan") {
            setView(v => ({ ...v, x: d.vx + (e.clientX - d.startX), y: d.vy + (e.clientY - d.startY) }));
        } else if (d.mode === "node" && d.node) {
            const w = toWorld(e.clientX, e.clientY);
            d.node.fx = w.x; d.node.fy = w.y;
        }
    };
    const onPointerUp = () => {
        const d = drag.current;
        if (d.mode === "node" && d.node) { d.node.fx = null; d.node.fy = null; simRef.current?.alphaTarget(0); }
        drag.current = { mode: null, startX: 0, startY: 0, vx: 0, vy: 0 };
    };

    const sel = selected ? nodes.find(n => n.slug === selected) ?? null : null;
    const activeSet = hover ? new Set([hover, ...(neighbors.get(hover) ?? [])]) : null;

    return (
        <div className="flex h-full min-h-0 gap-2">
            <div className="relative flex-1 min-h-0 border border-nier-150 bg-nier-100-lighter overflow-hidden">
            <div
                ref={wrapRef}
                className="absolute inset-0 cursor-grab active:cursor-grabbing"
                onWheel={onWheel}
                onPointerDown={onPointerDownBg}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerLeave={onPointerUp}
            >
                <svg width={size.w} height={size.h} className="block select-none">
                    <g transform={`translate(${view.x},${view.y}) scale(${view.k})`}>
                        {/* edges */}
                        {links.map((l, i) => {
                            const active = !activeSet || (activeSet.has(l.source.slug) && activeSet.has(l.target.slug));
                            return (
                                <line
                                    key={i}
                                    x1={l.source.x} y1={l.source.y} x2={l.target.x} y2={l.target.y}
                                    stroke="var(--color-nier-dark)"
                                    strokeWidth={0.8}
                                    strokeOpacity={active ? 0.35 : 0.06}
                                />
                            );
                        })}
                        {/* nodes */}
                        {nodes.map(n => {
                            const st = stateOf(n);
                            const dim = activeSet ? !activeSet.has(n.slug) : false;
                            const isSel = selected === n.slug;
                            return (
                                <g
                                    key={n.slug}
                                    transform={`translate(${n.x ?? 0},${n.y ?? 0})`}
                                    opacity={dim ? 0.25 : 1}
                                    className="cursor-pointer"
                                    onPointerDown={e => onPointerDownNode(e, n)}
                                    onPointerEnter={() => setHover(n.slug)}
                                    onPointerLeave={() => setHover(h => (h === n.slug ? null : h))}
                                    onClick={e => { e.stopPropagation(); setSelected(s => (s === n.slug ? null : n.slug)); }}
                                >
                                    <NodeMarks state={st} due={isDue(n)} />
                                    <text
                                        y={NODE_R + 9}
                                        textAnchor="middle"
                                        fontSize={7}
                                        fill="var(--color-nier-text-dark)"
                                        fontWeight={isSel ? 700 : 400}
                                    >
                                        {n.title.length > 22 ? n.title.slice(0, 21) + "…" : n.title}
                                    </text>
                                </g>
                            );
                        })}
                    </g>
                </svg>
            </div>

            {/* legend — real swatches, drawn by the same NodeMarks as the canvas */}
            <Legend />

            </div>

            {sel && (
                <NodeDetail
                    quest={sel}
                    quests={quests}
                    onSelect={(slug) => setSelected(slug)}
                    onClose={() => setSelected(null)}
                />
            )}
        </div>
    );
};

export default MapGraph;

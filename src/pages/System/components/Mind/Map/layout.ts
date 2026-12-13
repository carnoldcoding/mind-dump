// The Graph lens's model, shared by the desktop canvas and the phone lens: the
// nodes and edges built from the Quests, and the d3-force layout that places them.
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import {
    forceSimulation, forceManyBody, forceLink, forceCenter, forceCollide, forceX, forceY,
    type Simulation,
} from "d3-force";
import type { MindQuest } from "../../../../../types/mind";
import { animationsDisabled } from "../../../../../utils/animations";

export type SimNode = MindQuest & { x?: number; y?: number; fx?: number | null; fy?: number | null };
export type SimLink = { source: SimNode; target: SimNode };
export type QState = "prestiged" | "mastered" | "progress" | "seed";

// A quest's state, as one label used for both the node fill and the detail card.
export function stateOf(q: MindQuest): QState {
    if (q.prestiged) return "prestiged";
    if (q.mastered) return "mastered";
    if (q.started) return "progress";
    return "seed";
}

export const NODE_R = 9;

// Nodes + links, rebuilt when the quest set changes. Links are stored as bare
// target slugs; resolve each to a node (first slug match) and skip the rest.
// Reciprocal links collapse to one undirected edge.
export function useGraphModel(quests: MindQuest[]) {
    const { nodes, links } = useMemo(() => {
        const nodes: SimNode[] = quests.map(q => ({ ...q }));
        const bySlug = new Map(nodes.map(n => [n.slug, n]));
        const seen = new Set<string>();
        const links: SimLink[] = [];
        for (const n of nodes) {
            for (const slug of n.links || []) {
                const t = bySlug.get(slug);
                if (!t || t === n) continue;
                const key = [n.slug, t.slug].sort().join("|");
                if (seen.has(key)) continue;
                seen.add(key);
                links.push({ source: n, target: t });
            }
        }
        return { nodes, links };
    }, [quests]);

    // Adjacency, for highlighting a node's neighbours.
    const neighbors = useMemo(() => {
        const m = new Map<string, Set<string>>();
        for (const l of links) {
            (m.get(l.source.slug) ?? m.set(l.source.slug, new Set()).get(l.source.slug)!).add(l.target.slug);
            (m.get(l.target.slug) ?? m.set(l.target.slug, new Set()).get(l.target.slug)!).add(l.source.slug);
        }
        return m;
    }, [links]);

    return { nodes, links, neighbors };
}

/** The element's size, kept current (forceCenter and the viewport depend on it). */
export function useElementSize(ref: RefObject<HTMLElement | null>) {
    const [size, setSize] = useState({ w: 0, h: 0 });
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
        ro.observe(el);
        setSize({ w: el.clientWidth, h: el.clientHeight });
        return () => ro.disconnect();
    }, [ref]);
    return size;
}

// The simulation. Disciplines get anchor points on a ring so same-discipline
// quests cluster loosely (structure without adding colour — chrome.md). It
// re-renders the caller on each tick; with motion off it settles at once.
export function useForceLayout(nodes: SimNode[], links: SimLink[], size: { w: number; h: number }) {
    const simRef = useRef<Simulation<SimNode, SimLink> | null>(null);
    const [, setTick] = useState(0);

    useEffect(() => {
        if (!size.w || !size.h || nodes.length === 0) return;
        const cx = size.w / 2, cy = size.h / 2;
        const discs = [...new Set(nodes.map(n => `${n.domain}/${n.discipline}`))];
        const anchor = new Map(discs.map((d, i) => {
            const a = (i / Math.max(1, discs.length)) * Math.PI * 2;
            const r = Math.min(size.w, size.h) * 0.32;
            return [d, { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }];
        }));
        const ax = (n: SimNode) => anchor.get(`${n.domain}/${n.discipline}`)!.x;
        const ay = (n: SimNode) => anchor.get(`${n.domain}/${n.discipline}`)!.y;

        const sim = forceSimulation(nodes)
            .force("charge", forceManyBody().strength(-190))
            .force("link", forceLink<SimNode, SimLink>(links).distance(64).strength(0.35))
            .force("center", forceCenter(cx, cy))
            .force("collide", forceCollide(NODE_R * 2.4))
            .force("x", forceX(ax).strength(0.06))
            .force("y", forceY(ay).strength(0.06));
        simRef.current = sim;

        if (animationsDisabled()) {
            // Settle synchronously and render once — no animated jitter.
            sim.stop();
            for (let i = 0; i < 300; i++) sim.tick();
            setTick(t => t + 1);
        } else {
            sim.on("tick", () => setTick(t => t + 1));
        }
        return () => { sim.stop(); simRef.current = null; };
    }, [nodes, links, size.w, size.h]);

    return simRef;
}

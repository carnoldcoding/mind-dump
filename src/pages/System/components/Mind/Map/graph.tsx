// The Graph lens's marks, shared by the desktop canvas and the phone lens.
import { NODE_R, type QState } from "./layout";

// The circle(s) that draw one node, centered on (0,0). Used both on the canvas
// and in the legend, so the key is literally a picture of each node type and the
// two can never drift apart.
export const NodeMarks = ({ state, due, r = NODE_R }: { state: QState; due?: boolean; r?: number }) => {
    const fill = state === "mastered" || state === "prestiged" ? "var(--color-nier-dark)" : "var(--color-nier-100)";
    return (
        <>
            {due && <circle r={r + 3} fill="none" stroke="var(--color-nier-dark)" strokeWidth={0.8} strokeDasharray="2 2" />}
            {state === "prestiged" && <circle r={r + 2.5} fill="none" stroke="var(--color-nier-dark)" strokeWidth={1} />}
            <circle r={r} fill={fill} stroke="var(--color-nier-dark)" strokeWidth={state === "seed" ? 0.8 : 1.4} strokeOpacity={state === "seed" ? 0.4 : 1} />
            {state === "progress" && <circle r={r * 0.29} fill="var(--color-nier-dark)" />}
        </>
    );
};

// The legend rows — each renders a real swatch via NodeMarks. "Due" is a
// mastered node with the dashed ring, since only mastered quests come due.
const LEGEND: { state: QState; due?: boolean; label: string }[] = [
    { state: "seed", label: "seed" },
    { state: "progress", label: "in progress" },
    { state: "mastered", label: "mastered" },
    { state: "prestiged", label: "prestiged" },
    { state: "mastered", due: true, label: "recall due" },
];

/** The legend, pinned to the canvas's bottom-left corner. */
export const Legend = ({ className = "left-2 bottom-2 gap-x-3 px-1.5", swatch = 22, r = 6 }: { className?: string; swatch?: number; r?: number }) => (
    <div className={`absolute flex flex-wrap items-center gap-y-1 pointer-events-none bg-nier-100-lighter/80 py-1 ${className}`}>
        {LEGEND.map((it, i) => (
            <span key={i} className="inline-flex items-center gap-1">
                <svg width={swatch} height={swatch} className="block flex-shrink-0">
                    <g transform={`translate(${swatch / 2},${swatch / 2})`}><NodeMarks state={it.state} due={it.due} r={r} /></g>
                </svg>
                <span className="text-eyebrow uppercase tracking-widest text-nier-text-dark/60">{it.label}</span>
            </span>
        ))}
    </div>
);


import type { TooltipItem } from "chart.js";

export const INK = "#48483D";
export const MUTED = "#8A8570";

/** The options every Body chart shares; `unit` follows each value on the axis and in the tooltip. */
export function chartOptions(unit: string) {
    return {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: "bottom" as const,
                labels: { color: "#3A3A31", font: { size: 11 }, boxWidth: 12 },
            },
            tooltip: {
                backgroundColor: INK,
                titleColor: "#C4BEAC",
                bodyColor: "#C4BEAC",
                padding: 8,
                callbacks: {
                    label: (ctx: TooltipItem<"line">) => (ctx.parsed.y !== null ? `${ctx.dataset.label}: ${ctx.parsed.y} ${unit}` : ""),
                },
            },
        },
        scales: {
            x: {
                grid: { color: "rgba(72, 72, 61, 0.08)" },
                ticks: { color: "#3A3A31", font: { size: 10 } },
            },
            y: {
                beginAtZero: false,
                grid: { color: "rgba(72, 72, 61, 0.08)" },
                ticks: { color: "#3A3A31", font: { size: 10 }, callback: (v: string | number) => `${v} ${unit}` },
            },
        },
    };
}

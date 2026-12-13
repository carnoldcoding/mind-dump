// What the Mind window and the Mind phone screen both derive from the graph
// and the conversation. Pure, so both trees read the same numbers.
import type { MindDiscipline, MindQuest } from "../../../../types/mind";
import type { Turn } from "../../../../store/mindSession";

/** A Boss Phase unlocks every this many masteries in a Discipline. */
export const BOSS_EVERY = 3;

// Mirrors the backend OpenQuestCap (lib/mind/constants.js): starting a NEW
// discipline is blocked once this many Quests are open (created, not mastered).
// Deepening an existing discipline is never capped.
export const OPEN_QUEST_CAP = 3;

/** A mastered Quest whose next Recall date has come. */
export const isDue = (q: MindQuest, now = Date.now()): boolean =>
    q.mastered && !q.prestiged && !!q.nextRecallDue && new Date(q.nextRecallDue).getTime() <= now;

/** The `<domain>/<discipline>` id a Quest belongs to. */
export const disciplineOf = (q: MindQuest): string => `${q.domain}/${q.discipline}`;

// Glyph and tone for a quest's state. The palette is near-monochrome, so state
// reads through shape (chrome.md), not colour.
export function questGlyph(q: MindQuest): { mark: string; dim: boolean } {
    if (q.prestiged) return { mark: "✦", dim: false };
    if (q.mastered) return { mark: "●", dim: false };
    if (q.streak > 0) return { mark: "◐", dim: false };
    return { mark: "○", dim: true };
}

/** The discipline the most recent action touched, or null. */
export function activeDisciplineFrom(turns: Turn[]): string | null {
    for (let i = turns.length - 1; i >= 0; i--) {
        const t = turns[i];
        if (t.role !== "assistant") continue;
        for (const r of t.results || []) {
            if (r.quest?.domain && r.quest?.discipline) return `${r.quest.domain}/${r.quest.discipline}`;
            if (r.discipline?.domain && r.discipline?.slug) return `${r.discipline.domain}/${r.discipline.slug}`;
        }
    }
    return null;
}

/** True when the last turn applied actions and asked nothing, so the lesson waits on Continue. */
export function awaitsContinue(turns: Turn[], busy: boolean): boolean {
    const last = turns[turns.length - 1];
    return !busy && last?.role === "assistant" && (last.results?.length ?? 0) > 0 && !last.question;
}

export type OpenerChoice = { key: string; label: string; message: string; display?: false };

// The new-session menu: a navigation choice, NOT a graded question. Each option
// starts that kind of session through the free-text send, so it never records
// an answer or touches a streak. Recalls and Continue only show when there is
// something to recall or continue.
export function openerChoices(quests: MindQuest[], now = Date.now()): OpenerChoice[] {
    const due = quests.filter(q => isDue(q, now)).length;
    const open = quests.filter(q => q.started && !q.mastered).length;
    const choices: OpenerChoice[] = [];
    if (due > 0) choices.push({ key: "recalls", label: `Recalls due (${due})`, message: "Let's do my due recalls — start with the first one." });
    if (open > 0) choices.push({ key: "continue", label: "Continue a topic in progress", message: "Let's continue one of my in-progress quests — pick the one closest to mastery and ask the next diagnostic." });
    choices.push({ key: "pick", label: "Pick a new topic for me", message: "Start a BRAND-NEW topic I have not begun — choose a quest with zero progress (not one already in a streak) and teach it from scratch. Do NOT continue an in-progress quest. Prefer a domain I've spent the least time in, so I learn across subjects." });
    choices.push({ key: "choose", label: "Start a new topic", message: "I'd like to start a new topic — ask me what I want to learn, then teach it from scratch. Any subject is in scope.", display: false });
    return choices;
}

/** The Landscape's figures: what is open, how far along, and the room left under the cap. */
export function landscapeFigures(quests: MindQuest[], disciplines: MindDiscipline[], now = Date.now()) {
    const inProgress = quests.filter(q => q.started && !q.mastered).sort((a, b) => b.streak - a.streak);
    const room = Math.max(0, OPEN_QUEST_CAP - inProgress.length);
    return {
        inProgress,
        mastered: quests.filter(q => q.mastered).length,
        total: quests.length,
        disciplines: disciplines.length,
        due: quests.filter(q => isDue(q, now)).length,
        open: inProgress.length,
        room,
    };
}

/** The New discipline figure: free room under the cap, or locked. */
export const newDisciplineValue = (room: number): string => (room > 0 ? `room for ${room}` : "locked");

// A compact relative age: "just now", "5m ago", "3h ago", "2d ago".
export function ago(iso: string | null, now = Date.now()): string {
    if (!iso) return "never";
    const ms = now - new Date(iso).getTime();
    if (ms < 0 || Number.isNaN(ms)) return "just now";
    const m = Math.floor(ms / 60000);
    if (m < 1) return "just now";
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h / 24)}d ago`;
}

/** The Quests of each discipline, in the order the graph lists them. */
export function groupByDiscipline(quests: MindQuest[]): [string, MindQuest[]][] {
    const groups = new Map<string, MindQuest[]>();
    for (const q of quests) {
        const key = disciplineOf(q);
        const list = groups.get(key);
        if (list) list.push(q);
        else groups.set(key, [q]);
    }
    return [...groups.entries()];
}

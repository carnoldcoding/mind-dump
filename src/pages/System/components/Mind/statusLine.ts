import { useMindStore } from "../../../../store/mind";
import { levelForLogos } from "../../../../utils/mindLevel";
import type { MindDiscipline, MindQuest } from "../../../../types/mind";
import { isDue } from "./model";

/**
 * The discipline the line names: the one with the most due Recalls, because
 * that is where the app needs you. A tie, or nothing due, goes to the most
 * Logos (the highest Level); a tie there goes to the graph's order.
 */
export function statusDiscipline(quests: MindQuest[], disciplines: MindDiscipline[], now = Date.now()): MindDiscipline | null {
    const due = new Map<string, number>();
    for (const q of quests) {
        if (!isDue(q, now)) continue;
        const id = `${q.domain}/${q.discipline}`;
        due.set(id, (due.get(id) ?? 0) + 1);
    }
    let best: MindDiscipline | null = null;
    for (const d of disciplines) {
        if (!best) { best = d; continue; }
        const a = due.get(d._id) ?? 0, b = due.get(best._id) ?? 0;
        if (a > b || (a === b && d.logos > best.logos)) best = d;
    }
    return best;
}

/** `<n> recall due · <discipline> L<level>`; only the count when there is no discipline yet. */
export function formatMindStatus(quests: MindQuest[], disciplines: MindDiscipline[], now = Date.now()): string {
    const due = quests.filter(q => isDue(q, now)).length;
    const head = `${due} recall due`;
    const d = statusDiscipline(quests, disciplines, now);
    return d ? `${head} · ${d.title || d.slug} L${levelForLogos(d.logos)}` : head;
}

/**
 * The one line System home shows under Mind (spec R39). It makes the same read
 * the app makes, through the same store, so opening Mind after it costs no
 * second fetch. A failed read throws, and the tile shows no line (spec D12).
 */
export async function mindStatusLine(): Promise<string | null> {
    await useMindStore.getState().load();
    const { status, quests, disciplines } = useMindStore.getState();
    if (status !== "ready") throw new Error("Couldn't read the Mind graph.");
    return formatMindStatus(quests, disciplines);
}

// Small Mind fixtures for the tests in this folder.
import type { MindDiscipline, MindQuest } from "../../../../types/mind";

export const NOW = Date.parse("2026-12-13T12:00:00Z");
export const daysFromNow = (d: number) => new Date(NOW + d * 86_400_000).toISOString();

export const quest = (id: string, over: Partial<MindQuest> = {}): MindQuest => {
    const [domain, discipline, slug] = id.split("/");
    return {
        _id: id, domain, discipline, slug, title: slug,
        streak: 0, started: false, mastered: false, recallTier: -1, prestiged: false, links: [],
        ...over,
    };
};

/** A mastered Quest whose Recall came due a day ago. */
export const dueQuest = (id: string) => quest(id, { started: true, mastered: true, streak: 3, recallTier: 1, nextRecallDue: daysFromNow(-1) });

export const discipline = (id: string, title: string, logos: number): MindDiscipline => {
    const [domain, slug] = id.split("/");
    return { _id: id, domain, slug, title, logos, questsSinceBoss: 0 };
};

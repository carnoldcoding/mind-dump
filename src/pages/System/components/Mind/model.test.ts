import { describe, expect, it } from "vitest";
import type { Turn } from "../../../../store/mindSession";
import type { MindActionResult } from "../../../../types/mind";
import { activeDisciplineFrom, ago, awaitsContinue, groupByDiscipline, isDue, landscapeFigures, newDisciplineValue, openerChoices, questGlyph } from "./model";
import { NOW, daysFromNow, discipline, dueQuest, quest } from "./testData";

let n = 0;
const said = (results: MindActionResult[]): Turn => ({ id: `a${++n}`, role: "assistant", say: "…", question: null, results });

describe("isDue", () => {
    it("is due once the Recall date has come, and only while mastered and not prestiged", () => {
        expect(isDue(dueQuest("a/b/c"), NOW)).toBe(true);
        expect(isDue(quest("a/b/c", { mastered: true, nextRecallDue: daysFromNow(1) }), NOW)).toBe(false);
        expect(isDue(quest("a/b/c", { mastered: true, prestiged: true, nextRecallDue: daysFromNow(-1) }), NOW)).toBe(false);
        expect(isDue(quest("a/b/c", { nextRecallDue: daysFromNow(-1) }), NOW)).toBe(false);
    });
});

describe("questGlyph", () => {
    it("draws each state as its own shape, a seed dimmed", () => {
        expect(questGlyph(quest("a/b/c", { prestiged: true, mastered: true }))).toEqual({ mark: "✦", dim: false });
        expect(questGlyph(quest("a/b/c", { mastered: true }))).toEqual({ mark: "●", dim: false });
        expect(questGlyph(quest("a/b/c", { streak: 2 }))).toEqual({ mark: "◐", dim: false });
        expect(questGlyph(quest("a/b/c"))).toEqual({ mark: "○", dim: true });
    });
});

describe("activeDisciplineFrom", () => {
    it("takes the discipline the latest action touched", () => {
        const turns: Turn[] = [
            said([{ op: "recordAnswer", quest: { domain: "devops", discipline: "containers" } }]),
            { id: "u", role: "user", text: "hi" },
            said([{ op: "attemptBoss", discipline: { domain: "networking", slug: "dns" } }]),
            said([]),
        ];
        expect(activeDisciplineFrom(turns)).toBe("networking/dns");
    });

    it("is null before any action", () => {
        expect(activeDisciplineFrom([{ id: "u", role: "user", text: "hi" }, said([])])).toBeNull();
    });
});

describe("awaitsContinue", () => {
    it("waits on Continue after actions with no question, and not while busy", () => {
        const turns = [said([{ op: "upsertLore" }])];
        expect(awaitsContinue(turns, false)).toBe(true);
        expect(awaitsContinue(turns, true)).toBe(false);
        expect(awaitsContinue([said([])], false)).toBe(false);
        expect(awaitsContinue([], false)).toBe(false);
    });
});

describe("openerChoices", () => {
    it("offers Recalls and Continue only when there is something to recall or continue", () => {
        expect(openerChoices([quest("a/b/c")], NOW).map(c => c.key)).toEqual(["pick", "choose"]);
        const quests = [dueQuest("a/b/c"), dueQuest("a/b/d"), quest("a/b/e", { started: true, streak: 1 })];
        const choices = openerChoices(quests, NOW);
        expect(choices.map(c => c.key)).toEqual(["recalls", "continue", "pick", "choose"]);
        expect(choices[0].label).toBe("Recalls due (2)");
    });

    it("hides only the bubble of the open-ended start", () => {
        expect(openerChoices([], NOW).filter(c => c.display === false).map(c => c.key)).toEqual(["choose"]);
    });
});

describe("landscapeFigures", () => {
    it("counts open Quests by streak and the room left under the cap", () => {
        const quests = [
            quest("a/b/one", { started: true, streak: 1 }),
            quest("a/b/two", { started: true, streak: 2 }),
            dueQuest("a/b/three"),
            quest("a/b/seed"),
        ];
        const f = landscapeFigures(quests, [discipline("a/b", "B", 0)], NOW);
        expect(f.inProgress.map(q => q.slug)).toEqual(["two", "one"]);
        expect(f).toMatchObject({ mastered: 1, total: 4, disciplines: 1, due: 1, open: 2, room: 1 });
        expect(newDisciplineValue(f.room)).toBe("room for 1");
        expect(newDisciplineValue(0)).toBe("locked");
    });
});

describe("ago", () => {
    it("reads a timestamp as a short age", () => {
        expect(ago(null, NOW)).toBe("never");
        expect(ago(new Date(NOW - 30_000).toISOString(), NOW)).toBe("just now");
        expect(ago(new Date(NOW - 5 * 60_000).toISOString(), NOW)).toBe("5m ago");
        expect(ago(new Date(NOW - 3 * 3_600_000).toISOString(), NOW)).toBe("3h ago");
        expect(ago(daysFromNow(-2), NOW)).toBe("2d ago");
    });
});

describe("groupByDiscipline", () => {
    it("groups Quests under their discipline, in first-seen order", () => {
        const groups = groupByDiscipline([quest("x/y/a"), quest("p/q/b"), quest("x/y/c")]);
        expect(groups.map(([k, qs]) => [k, qs.map(q => q.slug)])).toEqual([["x/y", ["a", "c"]], ["p/q", ["b"]]]);
    });
});

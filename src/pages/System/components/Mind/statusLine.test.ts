import { afterEach, describe, expect, it, vi } from "vitest";
import { backend } from "../../../../api/backend";
import { resetMindStore } from "../../../../store/mind";
import { formatMindStatus, mindStatusLine, statusDiscipline } from "./statusLine";
import { NOW, daysFromNow, discipline, dueQuest, quest } from "./testData";

vi.mock("../../../../api/backend", () => ({ backend: { getMindGraph: vi.fn() } }));
const mocked = vi.mocked(backend);

const dns = discipline("networking/dns", "DNS", 250);
const containers = discipline("devops/containers", "Containers", 400);

describe("formatMindStatus", () => {
    it("names the discipline with the most due Recalls, with its Level", () => {
        const quests = [dueQuest("networking/dns/ttl"), dueQuest("networking/dns/resolver"), dueQuest("devops/containers/cgroups")];
        // 250 Logos is Level 2; the curve is 100, then 200, then 300 a level.
        expect(formatMindStatus(quests, [containers, dns], NOW)).toBe("3 recall due · DNS L2");
    });

    it("names the highest-Logos discipline when nothing is due", () => {
        const quests = [quest("networking/dns/ttl", { mastered: true, nextRecallDue: daysFromNow(3) })];
        expect(formatMindStatus(quests, [dns, containers], NOW)).toBe("0 recall due · Containers L3");
    });

    it("breaks a tie in due Recalls by Logos", () => {
        const quests = [dueQuest("networking/dns/ttl"), dueQuest("devops/containers/cgroups")];
        expect(statusDiscipline(quests, [dns, containers], NOW)?.title).toBe("Containers");
    });

    it("does not count a prestiged Quest or one not yet due", () => {
        const quests = [
            quest("networking/dns/a", { mastered: true, prestiged: true, nextRecallDue: daysFromNow(-5) }),
            quest("networking/dns/b", { mastered: true, nextRecallDue: daysFromNow(1) }),
        ];
        expect(formatMindStatus(quests, [dns], NOW)).toBe("0 recall due · DNS L2");
    });

    it("shows only the count before any discipline exists", () => {
        expect(formatMindStatus([], [], NOW)).toBe("0 recall due");
    });

    it("falls back to the slug when a discipline has no title", () => {
        expect(formatMindStatus([], [{ ...dns, title: "" }], NOW)).toBe("0 recall due · dns L2");
    });
});

describe("mindStatusLine", () => {
    afterEach(() => { resetMindStore(); vi.clearAllMocks(); });

    it("reads the graph and formats the line", async () => {
        mocked.getMindGraph.mockResolvedValue({ quests: [], disciplines: [dns] });
        await expect(mindStatusLine()).resolves.toBe("0 recall due · DNS L2");
    });

    it("throws when the read fails", async () => {
        mocked.getMindGraph.mockRejectedValue(new Error("offline"));
        await expect(mindStatusLine()).rejects.toThrow();
    });
});

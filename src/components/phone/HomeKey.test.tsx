import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { RouterProvider, createMemoryRouter } from "react-router";
import { HomeKey } from "./index";
import { useSystemApp } from "../../pages/System/phone/useSystemApp";

// System on a phone, cut down to what the key moves between.
const SystemScreen = () => {
    const { app, open } = useSystemApp();
    return app ? <HomeKey /> : <button type="button" onClick={() => open("library")}>open Library</button>;
};

const show = (entries: string[]) => {
    const router = createMemoryRouter([{ path: "/system", element: <SystemScreen /> }, { path: "/", element: <p>Current</p> }], { initialEntries: entries, initialIndex: entries.length - 1 });
    render(<RouterProvider router={router} />);
    return router;
};

afterEach(cleanup);

describe("the System home key (spec D6)", () => {
    it("steps back to System home when the app was opened from it, so back does not reopen the app", async () => {
        const router = show(["/", "/system"]);
        fireEvent.click(screen.getByRole("button", { name: "open Library" }));
        await act(async () => { fireEvent.click(screen.getByRole("button", { name: "System home" })); });
        expect(router.state.location.search).toBe("");
        expect(router.state.historyAction).toBe("POP");
        // One more back leaves System, as it would from System home.
        await act(async () => { await router.navigate(-1); });
        expect(router.state.location.pathname).toBe("/");
    });

    it("replaces the entry when the app was opened straight from an address", async () => {
        const router = show(["/", "/system?app=library"]);
        await act(async () => { fireEvent.click(screen.getByRole("button", { name: "System home" })); });
        expect(router.state.location.pathname).toBe("/system");
        expect(router.state.location.search).toBe("");
        expect(router.state.historyAction).toBe("REPLACE");
    });
});

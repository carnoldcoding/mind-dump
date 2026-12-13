import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router";
import System from "./index";

// The screen System picks is what is under test, not the screens themselves.
vi.mock("../../context/TrustedDeviceContext", () => ({
    useTrustedDevice: () => ({ trusted: true, loading: false }),
}));
vi.mock("../../components/common/PageHeader", () => ({ default: () => null }));
vi.mock("./Desktop", () => ({ default: () => <p>desktop windows</p> }));
vi.mock("./phone/SystemHome", () => ({
    SystemHome: ({ onOpen }: { onOpen: (app: string) => void }) => (
        <button type="button" onClick={() => onOpen("library")}>System home</button>
    ),
}));
vi.mock("./components/Library/Phone", () => ({ LibraryPhone: () => <p>library on a phone</p> }));
vi.mock("./components/Body/Phone", () => ({ BodyPhone: () => null }));
vi.mock("./components/Mind/Phone", () => ({ MindPhone: () => null }));
vi.mock("./components/Finances/Phone", () => ({ FinancesPhone: () => null }));

// A viewport `width` px wide: a max-width query matches at or under its limit.
const atWidth = (width: number) => vi.stubGlobal("matchMedia", (query: string) => ({
    matches: width <= Number(/max-width:\s*(\d+)px/.exec(query)?.[1] ?? -1),
    addEventListener: () => {},
    removeEventListener: () => {},
}));

let back: () => void = () => {};
const BackProbe = () => {
    const navigate = useNavigate();
    back = () => navigate(-1);
    return null;
};

const show = () => render(
    <MemoryRouter initialEntries={["/system"]}>
        <BackProbe />
        <System />
    </MemoryRouter>,
);

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("System picks the phone or the desktop screen (spec D1, D2, A3)", () => {
    it("mounts the phone screen at 767 px", () => {
        atWidth(767);
        show();
        expect(screen.getByRole("button", { name: "System home" })).toBeTruthy();
        expect(screen.queryByText("desktop windows")).toBeNull();
    });

    it("mounts the desktop at 768 px", () => {
        atWidth(768);
        show();
        expect(screen.getByText("desktop windows")).toBeTruthy();
        expect(screen.queryByRole("button", { name: "System home" })).toBeNull();
    });

    it("comes back to System home from ?app=library on back", () => {
        atWidth(390);
        show();
        fireEvent.click(screen.getByRole("button", { name: "System home" }));
        expect(screen.getByText("library on a phone")).toBeTruthy();
        act(() => back());
        expect(screen.getByRole("button", { name: "System home" })).toBeTruthy();
    });
});

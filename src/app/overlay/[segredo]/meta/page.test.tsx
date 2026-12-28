import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FakeEventSource } from "@/test/fake-event-source";
import { goal } from "@/test/fixtures";
import GoalOverlayPage from "./page";

vi.mock("next/navigation", () => ({ useParams: () => ({ segredo: "a%2Fb" }) }));
beforeEach(() => vi.stubGlobal("EventSource", FakeEventSource));

const emit = (g: unknown) => act(() => FakeEventSource.last.emit("goal", { goal: g }));

describe("GoalOverlayPage", () => {
  it("follows the stream, up and down, and limits only the width of the bar", () => {
    render(<GoalOverlayPage />);
    expect(FakeEventSource.last.url).toBe("/api/v1/overlay/goal/stream?key=a%2Fb");
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    emit(goal({ percentage: 130, reached: true }));
    expect(screen.getByText("130%")).toBeInTheDocument();
    expect(screen.getByText("Meta batida!")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
    emit(goal({ percentage: 90 }));
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "90");
  });

  it("goes empty without a goal and stays connected for the next one", () => {
    render(<GoalOverlayPage />);
    emit(goal());
    emit(null);
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(FakeEventSource.last.readyState).toBe(1);
    emit(goal({ title: "Cadeira" }));
    expect(screen.getByRole("progressbar", { name: "Cadeira" })).toBeInTheDocument();
  });
});

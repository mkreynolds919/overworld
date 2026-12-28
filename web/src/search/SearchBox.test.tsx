// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SearchBox } from "./SearchBox";

const game = { id: 7, display_name: "Okami (2006)", year: 2006, cover_url: null };

vi.mock("./useGameSearch", () => ({
  useGameSearch: () => ({ status: "done", results: [game] }),
}));

describe("SearchBox", () => {
  afterEach(cleanup);

  it("keeps focus in the input when a result is pressed, so the list survives to the click", () => {
    render(<SearchBox onPick={() => {}} />);
    fireEvent.focus(screen.getByRole("searchbox"));
    const result = screen.getByRole("button", { name: /okami/i });
    // fireEvent returns false when the handler called preventDefault
    expect(fireEvent.mouseDown(result)).toBe(false);
  });

  it("picks the tapped game and closes the list", () => {
    const onPick = vi.fn();
    render(<SearchBox onPick={onPick} />);
    fireEvent.focus(screen.getByRole("searchbox"));
    fireEvent.click(screen.getByRole("button", { name: /okami/i }));
    expect(onPick).toHaveBeenCalledWith(game);
    expect(screen.queryByRole("button", { name: /okami/i })).toBeNull();
  });
});

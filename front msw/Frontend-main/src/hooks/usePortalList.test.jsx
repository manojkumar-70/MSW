import PropTypes from "prop-types";
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import usePortalList from "./usePortalList";
import api from "../utils/axios";

vi.mock("../utils/axios", () => ({ default: { get: vi.fn() } }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

it("ignores a stale response and distinguishes failure from an empty list", async () => {
  vi.useFakeTimers();
  let current;
  let finish;
  function Probe({ search }) {
    current = usePortalList("/library/books", "books", { search });
    return null;
  }
  const root = createRoot(document.createElement("div"));
  Probe.propTypes = { search: PropTypes.string };
  const render = async search => {
    act(() => root.render(<Probe search={search} />));
    await act(async () => { await vi.advanceTimersByTimeAsync(210); });
  };
  try {
    api.get.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }))
      .mockResolvedValueOnce({ data: { data: { books: ["New"] } } })
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ data: { data: { books: [] } } });
    await render("old");
    await render("new");
    await act(async () => finish({ data: { data: { books: ["Old"] } } }));
    expect(current.items).toEqual(["New"]);
    await render("offline");
    expect(current.error).toMatch(/retry/i);
    act(() => current.refresh());
    await act(async () => { await vi.advanceTimersByTimeAsync(210); });
    expect(current.error).toBe("");
    expect(current.items).toEqual([]);
  } finally {
    act(() => root.unmount());
    vi.useRealTimers();
  }
});

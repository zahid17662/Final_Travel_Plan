import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useExploreSearch } from "./useExploreSearch";

vi.mock("../services/api", () => ({
  exploreApi: { search: vi.fn() },
}));

import { exploreApi } from "../services/api";

// No React Testing Library in this repo -- same minimal harness as useOnlineStatus.test.tsx:
// render a component that calls the hook and writes its return value onto `latest`.
let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
let latest: ReturnType<typeof useExploreSearch> | undefined;

function Probe({
  destination,
  category,
  enabled = true,
}: {
  destination: string;
  category: "attractions" | "restaurants" | "hotels" | "all";
  enabled?: boolean;
}) {
  latest = useExploreSearch(destination, category, enabled);
  return null;
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  vi.mocked(exploreApi.search).mockReset();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  latest = undefined;
});

describe("useExploreSearch", () => {
  it("starts in a loading state with no items", () => {
    vi.mocked(exploreApi.search).mockReturnValue(new Promise(() => {}));
    act(() => {
      root = createRoot(container);
      root.render(<Probe destination="Dhaka" category="attractions" />);
    });
    expect(latest).toEqual({ items: [], loading: true, error: false });
  });

  it("maps real results to ExploreItem shape once loaded", async () => {
    vi.mocked(exploreApi.search).mockResolvedValue([
      { id: "osm-node-1", name: "Lalbagh Fort", category: "Historic Site", description: "Tagged as historic=fort on OpenStreetMap.", lat: 23.7, lng: 90.4 },
    ]);
    act(() => {
      root = createRoot(container);
      root.render(<Probe destination="Dhaka" category="attractions" />);
    });
    await flush();

    expect(latest).toEqual({
      items: [
        {
          name: "Lalbagh Fort",
          category: "Historic Site",
          description: "Tagged as historic=fort on OpenStreetMap.",
          lat: 23.7,
          lng: 90.4,
        },
      ],
      loading: false,
      error: false,
    });
  });

  it("sets error (not a crash, no fallback to fake data) when the search rejects", async () => {
    vi.mocked(exploreApi.search).mockRejectedValue(new Error("network down"));
    act(() => {
      root = createRoot(container);
      root.render(<Probe destination="Dhaka" category="attractions" />);
    });
    await flush();

    expect(latest).toEqual({ items: [], loading: false, error: true });
  });

  it("merges all three categories when category is 'all'", async () => {
    vi.mocked(exploreApi.search).mockImplementation(async (_destination, category) => {
      if (category === "attractions") return [{ id: "a1", name: "Fort", category: "Historic Site", description: "d", lat: 1, lng: 1 }];
      if (category === "restaurants") return [{ id: "r1", name: "Kabab House", category: "Restaurant", description: "d", lat: 2, lng: 2 }];
      return [{ id: "h1", name: "Grand Hotel", category: "Hotel", description: "d", lat: 3, lng: 3 }];
    });
    act(() => {
      root = createRoot(container);
      root.render(<Probe destination="Dhaka" category="all" />);
    });
    await flush();

    expect(latest?.loading).toBe(false);
    expect(latest?.error).toBe(false);
    expect(latest?.items.map((i) => i.name)).toEqual(["Fort", "Kabab House", "Grand Hotel"]);
  });

  it("does not fetch while disabled (e.g. a closed modal that's still mounted)", async () => {
    act(() => {
      root = createRoot(container);
      root.render(<Probe destination="Dhaka" category="attractions" enabled={false} />);
    });
    await flush();

    expect(exploreApi.search).not.toHaveBeenCalled();
    expect(latest).toEqual({ items: [], loading: false, error: false });
  });

  it("fetches once enabled flips to true", async () => {
    vi.mocked(exploreApi.search).mockResolvedValue([]);
    act(() => {
      root = createRoot(container);
      root.render(<Probe destination="Dhaka" category="attractions" enabled={false} />);
    });
    await flush();
    expect(exploreApi.search).not.toHaveBeenCalled();

    act(() => {
      root.render(<Probe destination="Dhaka" category="attractions" enabled={true} />);
    });
    await flush();

    expect(exploreApi.search).toHaveBeenCalledTimes(1);
  });

  it("re-fetches when destination changes", async () => {
    vi.mocked(exploreApi.search).mockResolvedValue([]);
    act(() => {
      root = createRoot(container);
      root.render(<Probe destination="Dhaka" category="attractions" />);
    });
    await flush();
    act(() => {
      root.render(<Probe destination="Paris" category="attractions" />);
    });
    await flush();

    expect(exploreApi.search).toHaveBeenCalledWith("Dhaka", "attractions");
    expect(exploreApi.search).toHaveBeenCalledWith("Paris", "attractions");
  });
});

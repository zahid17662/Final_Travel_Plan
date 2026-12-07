import { useEffect, useState } from "react";
import type { ExploreSearchResult } from "../services/api";
import { searchNearby } from "../services/placeExplore";

export interface ExploreItem {
  name: string;
  category: string;
  description: string;
  lat: number;
  lng: number;
}

export type ExploreCategory = "attractions" | "restaurants" | "hotels" | "all";

interface ExploreSearchState {
  items: ExploreItem[];
  loading: boolean;
  error: boolean;
}

function toExploreItem(r: ExploreSearchResult): ExploreItem {
  return { name: r.name, category: r.category, description: r.description, lat: r.lat, lng: r.lng };
}

/** Real, live points of interest for a destination (OpenStreetMap, see placeExplore), replacing
 * the old fabricated/templated per-city data. Never falls back to fake data on failure --
 * `error` just leaves the Explore modal in an honest empty state.
 *
 * `enabled` (default true) gates the fetch -- pass the modal's own `open` flag so a modal that
 * stays mounted while merely hidden (as these are) doesn't fire a network request, and a free,
 * rate-limited upstream API (Overpass) isn't hit on every page load. */
export function useExploreSearch(destination: string, category: ExploreCategory, enabled = true): ExploreSearchState {
  const [state, setState] = useState<ExploreSearchState>({ items: [], loading: enabled, error: false });

  useEffect(() => {
    if (!enabled) {
      setState({ items: [], loading: false, error: false });
      return;
    }

    let cancelled = false;
    let timeoutId: number | undefined;
    setState({ items: [], loading: true, error: false });

    const categories = category === "all" ? (["attractions", "restaurants", "hotels"] as const) : [category];
    const searchWithTimeout = Promise.race([
      Promise.all(categories.map((c) => searchNearby(destination, c))),
      new Promise<never>((_, reject) => {
        timeoutId = window.setTimeout(() => reject(new Error("Explore search timed out")), 15000);
      }),
    ]);

    searchWithTimeout
      .then((results) => {
        if (cancelled) return;
        const items = results.flat().map(toExploreItem);
        setState({ items, loading: false, error: false });
      })
      .catch(() => {
        if (cancelled) return;
        setState({ items: [], loading: false, error: true });
      })
      .finally(() => {
        if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      });

    return () => {
      cancelled = true;
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [destination, category, enabled]);

  return state;
}

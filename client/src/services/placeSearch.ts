// Worldwide "Where to?" suggestions. Photon (OpenStreetMap data, free, no key, built for
// search-as-you-type) is called straight from the browser, so suggestions work even while our
// own API is asleep or down. The API's geocoder is the fallback.
import type { Place } from "../data";
import { destinationsApi } from "./api";

const PHOTON_URL = "https://photon.komoot.io/api/";
const TIMEOUT_MS = 6000;
const LIMIT = 8;

type PhotonProps = {
  osm_type?: string;
  osm_id?: number;
  type?: string;
  name?: string;
  city?: string;
  state?: string;
  country?: string;
};

const TYPES: Record<string, Place["type"]> = {
  country: "country",
  state: "region",
  county: "region",
  city: "city",
  district: "city",
  locality: "city",
};

function toPlace(p: PhotonProps): Place | null {
  if (!p.name) return null;
  const type = TYPES[p.type ?? ""] ?? "place";
  const parts = [p.city, p.state, p.country].filter((part): part is string => !!part && part !== p.name);
  const sub = [...new Set(parts)].join(", ") || (type === "country" ? "Country" : "");
  return { id: `osm-${p.osm_type}-${p.osm_id}`, name: p.name, sub, type };
}

async function searchPhoton(term: string): Promise<Place[]> {
  const url = `${PHOTON_URL}?q=${encodeURIComponent(term)}&limit=${LIMIT}&lang=en`;
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Place search failed with status ${response.status}`);
  const body: { features?: { properties: PhotonProps }[] } = await response.json();

  const unique = new Map<string, Place>();
  for (const { properties } of body.features ?? []) {
    const place = toPlace(properties);
    const key = place && `${place.name}|${place.sub}`;
    if (place && key && !unique.has(key)) unique.set(key, place);
  }
  return [...unique.values()];
}

export async function searchPlaces(term: string): Promise<Place[]> {
  try {
    const results = await searchPhoton(term);
    if (results.length) return results;
  } catch (error) {
    console.warn("Photon place search unavailable, trying the API instead.", error);
  }
  try {
    return await destinationsApi.search(term);
  } catch (error) {
    console.warn("API place search unavailable.", error);
    return [];
  }
}

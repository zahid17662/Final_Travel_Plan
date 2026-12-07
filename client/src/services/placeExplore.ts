// Real places near a destination (attractions, restaurants, hotels) from OpenStreetMap, asked
// straight from the browser through Photon so the lists load in a second or two even while our
// own API is asleep or down. The API's explore endpoint is the fallback.
import { exploreApi, type ExploreSearchResult } from "./api";

export type NearbyCategory = "attractions" | "restaurants" | "hotels";

const PHOTON_URL = "https://photon.komoot.io";
const TIMEOUT_MS = 6000;
const RADIUS_KM = 40;
const LIMIT = 20;

const TAGS: Record<NearbyCategory, string[]> = {
  attractions: [
    "tourism:attraction",
    "tourism:museum",
    "tourism:viewpoint",
    "tourism:gallery",
    "tourism:zoo",
    "tourism:theme_park",
    "natural:beach",
    "historic",
  ],
  restaurants: ["amenity:restaurant", "amenity:cafe", "amenity:fast_food"],
  hotels: ["tourism:hotel", "tourism:guest_house", "tourism:hostel", "tourism:apartment"],
};

type PhotonFeature = {
  properties: { osm_type?: string; osm_id?: number; name?: string; osm_key?: string; osm_value?: string };
  geometry: { coordinates: [number, number] };
};

const cache = new Map<string, ExploreSearchResult[]>();
export const clearExploreCache = () => cache.clear();

async function photon(path: string): Promise<PhotonFeature[]> {
  const response = await fetch(`${PHOTON_URL}${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Place lookup failed with status ${response.status}`);
  const body: { features?: PhotonFeature[] } = await response.json();
  return body.features ?? [];
}

const label = (key: string, value: string) =>
  key === "historic" ? "Historic Site" : value.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

async function locate(term: string): Promise<[number, number] | null> {
  // A multi-stop trip is stored as "Kyoto, Osaka": if the whole text matches nothing, use the first stop.
  for (const query of [...new Set([term, term.split(",")[0].trim()])]) {
    const [hit] = await photon(`/api/?q=${encodeURIComponent(query)}&limit=1&lang=en`);
    if (hit) return hit.geometry.coordinates;
  }
  return null;
}

async function searchPhoton(term: string, category: NearbyCategory): Promise<ExploreSearchResult[]> {
  const point = await locate(term);
  if (!point) return [];
  const [lon, lat] = point;
  const tags = TAGS[category].map((tag) => `&osm_tag=${tag}`).join("");
  const features = await photon(`/reverse?lat=${lat}&lon=${lon}&radius=${RADIUS_KM}&limit=${LIMIT * 2}&lang=en${tags}`);

  const unique = new Map<string, ExploreSearchResult>();
  for (const { properties: p, geometry } of features) {
    if (!p.name || !p.osm_key || !p.osm_value || unique.has(p.name.toLowerCase())) continue;
    unique.set(p.name.toLowerCase(), {
      id: `osm-${p.osm_type}-${p.osm_id}`,
      name: p.name,
      category: label(p.osm_key, p.osm_value),
      description: `Tagged as ${p.osm_key}=${p.osm_value} on OpenStreetMap.`,
      lat: geometry.coordinates[1],
      lng: geometry.coordinates[0],
    });
  }
  return [...unique.values()].slice(0, LIMIT);
}

/** Resolves to [] when there is genuinely nothing to show; rejects only when every source failed. */
export async function searchNearby(destination: string, category: NearbyCategory): Promise<ExploreSearchResult[]> {
  const term = destination.trim().replace(/^trip to\s+/i, "");
  if (!term) return [];

  const key = `${category}|${term.toLowerCase()}`;
  const cached = cache.get(key);
  if (cached) return cached;

  let results: ExploreSearchResult[] = [];
  let photonFailed = false;
  try {
    results = await searchPhoton(term, category);
  } catch (error) {
    photonFailed = true;
    console.warn("Photon nearby search unavailable, trying the API instead.", error);
  }

  if (!results.length) {
    try {
      results = await exploreApi.search(term, category);
    } catch (error) {
      if (photonFailed) throw error;
      console.warn("API explore search unavailable.", error);
    }
  }

  if (results.length) cache.set(key, results);
  return results;
}

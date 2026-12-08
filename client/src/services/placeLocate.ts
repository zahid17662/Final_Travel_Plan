// Where to put a trip's pins. Places added by name have no coordinates, so look the destination
// (and then each place near it) up on OpenStreetMap instead of guessing a city.
import { CITY_COORDINATES, type LatLng } from "../data/geo";

const PHOTON_URL = "https://photon.komoot.io/api/";
const TIMEOUT_MS = 6000;
const NEAR_KM = 40;

type Pinnable = { id: string; name: string; lat?: number; lng?: number };
export type PinLocations = { center: LatLng | null; positions: Record<string, LatLng> };

const cache = new Map<string, LatLng | null>();
export const clearPinCache = () => cache.clear();

async function find(query: string, near?: LatLng): Promise<LatLng | null> {
  const bias = near ? `&lat=${near[0]}&lon=${near[1]}` : "";
  const url = `${PHOTON_URL}?q=${encodeURIComponent(query)}&limit=1&lang=en${bias}`;
  if (cache.has(url)) return cache.get(url) ?? null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) return null;
    const body: { features?: { geometry: { coordinates: [number, number] } }[] } = await response.json();
    const coordinates = body.features?.[0]?.geometry.coordinates;
    const point: LatLng | null = coordinates ? [coordinates[1], coordinates[0]] : null;
    cache.set(url, point);
    return point;
  } catch (error) {
    console.warn(`Could not look up "${query}" on the map.`, error);
    return null;
  }
}

const distanceKm = (a: LatLng, b: LatLng) =>
  Math.hypot(a[0] - b[0], (a[1] - b[1]) * Math.cos((a[0] * Math.PI) / 180)) * 111;

/** A stable spot within about 2km of the centre, so unknown places don't stack on one point. */
function around([lat, lng]: LatLng, seed: string): LatLng {
  let hash = 0;
  for (const c of seed) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return [lat + ((hash % 100) - 50) / 3000, lng + (((hash >>> 8) % 100) - 50) / 3000];
}

export async function locatePins(places: Pinnable[], destination: string): Promise<PinLocations> {
  const city = destination.split(",")[0].trim();
  const center = (city ? await find(city) : null) ?? CITY_COORDINATES[city.toLowerCase()] ?? null;

  const entries = await Promise.all(
    places.map(async (place): Promise<[string, LatLng] | null> => {
      if (place.lat !== undefined && place.lng !== undefined && (place.lat !== 0 || place.lng !== 0)) {
        return [place.id, [place.lat, place.lng]];
      }
      if (!center) return null;
      const found = await find(place.name, center);
      return [place.id, found && distanceKm(found, center) <= NEAR_KM ? found : around(center, place.name)];
    }),
  );

  return { center, positions: Object.fromEntries(entries.filter((entry) => entry !== null)) };
}

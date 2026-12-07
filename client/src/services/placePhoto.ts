// A real photo for a place from Wikimedia Commons (free, no key). Only files geotagged close to
// the place are considered, so a common name such as "Radio Tower" can't pull a photo from
// another country. A file named after the place wins; otherwise the photo is flagged `nearby`
// so the UI never presents a neighbourhood shot as the place itself.

export interface PlacePhotoResult {
  url: string;
  page: string; // Commons file page: author and licence
  nearby: boolean;
}

const API_URL = "https://commons.wikimedia.org/w/api.php";
const RADIUS_M = 5000;
const TIMEOUT_MS = 8000;

type CommonsFile = {
  title: string;
  imageinfo?: { mime?: string; thumburl?: string; descriptionurl?: string }[];
};

const cache = new Map<string, Promise<PlacePhotoResult | null>>();
export const clearPhotoCache = () => cache.clear();

const plain = (text: string) => text.toLowerCase().replace(/['’]/g, "");

function namedAfter(fileTitle: string, placeName: string): boolean {
  const words = plain(placeName).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2);
  const title = plain(fileTitle);
  return words.length > 0 && words.every((w) => title.includes(w));
}

// Different places in the same area get different nearby photos, stably across reloads.
const pick = <T>(list: T[], seed: string): T =>
  list[[...seed].reduce((sum, c) => sum + c.charCodeAt(0), 0) % list.length];

async function lookUp(name: string, lat: number, lng: number): Promise<PlacePhotoResult | null> {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    origin: "*",
    generator: "geosearch",
    ggsnamespace: "6",
    ggslimit: "20",
    ggsradius: String(RADIUS_M),
    ggscoord: `${lat}|${lng}`,
    prop: "imageinfo",
    iiprop: "url|mime",
    iiurlwidth: "250",
  });
  const response = await fetch(`${API_URL}?${params}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Photo lookup failed with status ${response.status}`);
  const body: { query?: { pages?: Record<string, CommonsFile> } } = await response.json();

  const photos = Object.values(body.query?.pages ?? {}).filter(
    (f) => f.imageinfo?.[0]?.mime === "image/jpeg" && f.imageinfo[0].thumburl,
  );
  if (!photos.length) return null;

  const named = photos.find((f) => namedAfter(f.title, name));
  const info = (named ?? pick(photos, name)).imageinfo![0];
  return { url: info.thumburl!, page: info.descriptionurl ?? info.thumburl!, nearby: !named };
}

export function findPlacePhoto(name: string, lat: number, lng: number): Promise<PlacePhotoResult | null> {
  const key = `${name}|${lat}|${lng}`;
  let result = cache.get(key);
  if (!result) {
    result = lookUp(name, lat, lng).catch((error) => {
      cache.delete(key);
      console.warn("Photo lookup unavailable.", error);
      return null;
    });
    cache.set(key, result);
  }
  return result;
}

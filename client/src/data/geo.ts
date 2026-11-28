// Comprehensive Geo & Google Maps Integration

export type LatLng = [number, number];

export const CITY_COORDINATES: Record<string, LatLng> = {
  paris: [48.8566, 2.3522],
  london: [51.5074, -0.1278],
  kyoto: [35.0116, 135.7681],
  tokyo: [35.6762, 139.6503],
  lisbon: [38.7223, -9.1393],
  rome: [41.9028, 12.4964],
  roma: [41.9028, 12.4964],
  milan: [45.4642, 9.1900],
  florence: [43.7696, 11.2558],
  venice: [45.4408, 12.3155],
  barcelona: [41.3879, 2.1699],
  reykjavik: [64.1466, -21.9426],
  iceland: [64.1466, -21.9426],
  salvador: [-12.9777, -38.5016],
  taipei: [25.0330, 121.5654],
  ximending: [25.0424, 121.5081],
  amalfi: [40.6340, 14.6027],
  positano: [40.6281, 14.4850],
  "new york": [40.7128, -74.0060],
  "new-york": [40.7128, -74.0060],
  "cox's bazar": [21.4272, 92.0058],
  "coxs bazar": [21.4272, 92.0058],
  "cox bazar": [21.4272, 92.0058],
  "dhaka": [23.8103, 90.4125],
  "chittagong": [22.3569, 91.7832],
  "sylhet": [24.8949, 91.8687],
  "bangladesh": [23.6850, 90.3563],
  bali: [-8.4095, 115.1889],
  berlin: [52.5200, 13.4050],
  toronto: [43.6532, -79.3832],
  "sao paulo": [-23.5505, -46.6333],
  "são paulo": [-23.5505, -46.6333],
  sydney: [-33.8688, 151.2093],
  "mexico city": [19.4326, -99.1332],
  dubai: [25.2048, 55.2708],
  singapore: [1.3521, 103.8198],
};

export const COUNTRY_COORDINATES: Record<string, LatLng> = {
  france: [46.603354, 1.888334],
  "united states": [37.09024, -95.712891],
  "united states of america": [37.09024, -95.712891],
  usa: [37.09024, -95.712891],
  "united kingdom": [55.378051, -3.435973],
  uk: [55.378051, -3.435973],
  japan: [36.204824, 138.252924],
  italy: [41.87194, 12.56738],
  spain: [40.463667, -3.74922],
  germany: [51.165691, 10.451526],
  canada: [56.130366, -106.346771],
  australia: [-25.274398, 133.775136],
  brazil: [-14.235004, -51.92528],
  mexico: [23.634501, -102.552784],
  iceland: [64.963051, -19.020835],
  portugal: [39.399872, -8.224454],
  netherlands: [52.132633, 5.291266],
  switzerland: [46.818188, 8.227512],
  greece: [39.074208, 21.824312],
  indonesia: [-0.789275, 113.921327],
  thailand: [15.870032, 100.992541],
  china: [35.86166, 104.195397],
  india: [20.593684, 78.96288],
  "south korea": [35.907757, 127.766922],
  korea: [35.907757, 127.766922],
  turkey: [38.963745, 35.243322],
  egypt: [26.820553, 30.802498],
  "south africa": [-30.559482, 22.937506],
  argentina: [-38.416097, -63.616672],
  "new zealand": [-40.900557, 174.885971],
  norway: [60.472024, 8.468946],
  sweden: [60.128161, 18.643501],
  denmark: [56.26392, 9.501785],
  finland: [61.92411, 25.748151],
  ireland: [53.142367, -7.692054],
  austria: [47.516231, 14.550072],
  belgium: [50.503887, 4.469936],
  "czech republic": [49.817492, 15.472962],
  czechia: [49.817492, 15.472962],
  poland: [51.919438, 19.145136],
  malaysia: [4.210484, 101.975766],
  vietnam: [14.058324, 108.277199],
  philippines: [12.879721, 121.774017],
  morocco: [31.791702, -7.09262],
  peru: [-9.189967, -75.015152],
  chile: [-35.675147, -71.542969],
  colombia: [4.570868, -74.297333],
  "costa rica": [9.748917, -83.753428],
  croatia: [45.1, 15.2],
  hungary: [47.162494, 19.503304],
  "united arab emirates": [23.424076, 53.847818],
  uae: [23.424076, 53.847818],
  "saudi arabia": [23.885942, 45.079162],
  taiwan: [23.69781, 120.960515],
};

export const LANDMARK_COORDINATES: Record<string, LatLng> = {
  // Cox's Bazar & Bangladesh
  "cox's bazar beach": [21.4272, 91.9700],
  "kolatoli beach": [21.4162, 91.9840],
  "inani beach": [21.1856, 92.0503],
  "himchori": [21.3542, 92.0125],
  "sea beach": [21.4272, 91.9700],
  "sugandha beach": [21.4210, 91.9780],
  "laboni beach": [21.4310, 91.9710],

  // Paris
  "eiffel tower": [48.8584, 2.2945],
  "louvre museum": [48.8606, 2.3376],
  "louvre": [48.8606, 2.3376],
  "montmartre": [48.8867, 2.3431],
  "montmartre & sacre-coeur": [48.8867, 2.3431],
  "sacre-coeur": [48.8867, 2.3431],
  "seine river cruise": [48.8590, 2.2980],
  "musee d'orsay": [48.8599, 2.3266],
  "musée d'orsay": [48.8599, 2.3266],
  "cafe de flore": [48.8542, 2.3325],
  "café de flore": [48.8542, 2.3325],
  "maison seine": [48.8550, 2.3350],
  "le marais": [48.8575, 2.3590],
  "saint-germain": [48.8530, 2.3330],
  "canal saint-martin": [48.8715, 2.3660],

  // London
  "tower bridge": [51.5055, -0.0754],
  "tower of london": [51.5081, -0.0759],
  "british museum": [51.5194, -0.1270],
  "borough market": [51.5055, -0.0910],
  "big ben": [51.5007, -0.1246],
  "hyde park": [51.5073, -0.1657],
  "hyde park & kensington": [51.5073, -0.1657],
  "the larkspur": [51.5120, -0.1200],
  "covent garden": [51.5117, -0.1240],
  "shoreditch": [51.5229, -0.0777],
  "south bank": [51.5064, -0.1165],

  // Kyoto
  "fushimi inari shrine": [34.9671, 135.7727],
  "fushimi inari": [34.9671, 135.7727],
  "kinkaku-ji": [35.0394, 135.7292],
  "arashiyama bamboo grove": [35.0170, 135.6713],
  "arashiyama": [35.0170, 135.6713],
  "nishiki market": [35.0050, 135.7649],
  "gion district": [35.0037, 135.7772],
  "gion": [35.0037, 135.7772],
  "kiyomizu-dera": [34.9949, 135.7850],
  "kamo river inn": [35.0080, 135.7700],
  "ginkaku-ji": [35.0272, 135.7982],

  // Lisbon
  "alfama": [38.7118, -9.1296],
  "belem tower": [38.6916, -9.2160],
  "belém tower": [38.6916, -9.2160],
  "lx factory": [38.7037, -9.1783],
  "tram 28": [38.7110, -9.1360],
  "sintra": [38.7990, -9.3880],

  // Salvador
  "pelourinho": [-12.9718, -38.5108],
  "elevador lacerda": [-12.9739, -38.5126],
  "igreja de sao francisco": [-12.9754, -38.5085],
  "porto da barra": [-13.0042, -38.5323],
  "acaraje da cira": [-13.0110, -38.4900],
  "solar do unhao": [-12.9860, -38.5200],

  // Taipei / Ximending
  "ay-chung flour-rice noodle": [25.0428, 121.5074],
  "ximen red house": [25.0420, 121.5065],
  "hot-star fried chicken": [25.0435, 121.5075],
  "ten ren tea": [25.0440, 121.5080],
  "modern toilet": [25.0448, 121.5061],
  "din tai fung ximen": [25.0415, 121.5090],

  // Italy / Rome / Florence / Venice / Amalfi
  "colosseum": [41.8902, 12.4922],
  "trevi fountain": [41.9009, 12.4833],
  "pantheon": [41.8986, 12.4769],
  "vatican museums": [41.9065, 12.4536],
  "vatican museums & sistine chapel": [41.9065, 12.4536],
  "sistine chapel": [41.9029, 12.4545],
  "roman forum": [41.8925, 12.4853],
  "roman forum & palatine hill": [41.8925, 12.4853],
  "piazza navona": [41.8992, 12.4731],
  "galleria borghese": [41.9142, 12.4922],
  "spanish steps": [41.9060, 12.4828],
  "piazza di spagna": [41.9060, 12.4828],
  "castel sant'angelo": [41.9031, 12.4663],
  "st. peter's basilica": [41.9022, 12.4539],
  "trastevere": [41.8885, 12.4690],
  "roscioli": [41.8943, 12.4735],
  "roscioli salumeria con cucina": [41.8943, 12.4735],
  "da enzo al 29": [41.8872, 12.4770],
  "da enzo": [41.8872, 12.4770],
  "tonnarello": [41.8900, 12.4705],
  "armando al pantheon": [41.8990, 12.4764],
  "trattoria da cesare al casaletto": [41.8706, 12.4385],
  "pasticceria regoli": [41.8966, 12.5028],
  "hotel eden": [41.9066, 12.4878],
  "hotel eden rome": [41.9066, 12.4878],
  "portrait roma": [41.9056, 12.4795],
  "singer palace hotel": [41.8985, 12.4815],
  "the st. regis rome": [41.9035, 12.4947],
  "duomo di firenze": [43.7731, 11.2560],
  "rialto market": [45.4387, 12.3358],
  "burano": [45.4854, 12.4167],
  "positano": [40.6281, 14.4850],
  "path of the gods": [40.6200, 14.5050],
  "amalfi cathedral": [40.6343, 14.6028],
  "ravello gardens": [40.6491, 14.6121],
  "blue cove resort": [40.6320, 14.5980],

  // Iceland / Reykjavik
  "golden circle": [64.2559, -21.1299],
  "blue lagoon": [63.8804, -22.4495],
  "hallgrimskirkja": [64.1417, -21.9266],
  "skogafoss": [63.5320, -19.5114],
  "seljalandsfoss": [63.6156, -19.9886],
  "reynisfjara": [63.4044, -19.0494],
  "thingvellir": [64.2559, -21.1299],
  "geysir": [64.3104, -20.3024],
  "secret lagoon": [64.1373, -20.3093],

  // New York
  "central park": [40.7829, -73.9654],
  "the met": [40.7794, -73.9632],
  "brooklyn bridge": [40.7061, -73.9969],
  "high line": [40.7480, -74.0048],
};

// Deterministic pseudo-offset from a seed string
function getDeterministicOffset(seed: string): [number, number] {
  let hash1 = 0;
  let hash2 = 0;
  for (let i = 0; i < seed.length; i++) {
    hash1 = (hash1 * 31 + seed.charCodeAt(i)) >>> 0;
    hash2 = (hash2 * 37 + seed.charCodeAt(i)) >>> 0;
  }
  // Offset in degrees (~200m to 1.5km spread around city center)
  const latOffset = (((hash1 % 1000) - 500) / 500) * 0.015;
  const lngOffset = (((hash2 % 1000) - 500) / 500) * 0.02;
  return [latOffset, lngOffset];
}

/**
 * Resolves real world [lat, lng] for any place name and destination
 */
export function resolveLocation(
  name: string,
  cityOrDest?: string,
  existing?: { lat?: number; lng?: number; x?: number; y?: number }
): LatLng {
  if (existing?.lat !== undefined && existing?.lng !== undefined && (existing.lat !== 0 || existing.lng !== 0)) {
    return [existing.lat, existing.lng];
  }

  const cleanName = (name || "").trim().toLowerCase();
  if (LANDMARK_COORDINATES[cleanName]) {
    return LANDMARK_COORDINATES[cleanName];
  }

  for (const [key, coords] of Object.entries(LANDMARK_COORDINATES)) {
    if (cleanName.includes(key) || key.includes(cleanName)) {
      return coords;
    }
  }

  if (CITY_COORDINATES[cleanName]) {
    return CITY_COORDINATES[cleanName];
  }

  if (COUNTRY_COORDINATES[cleanName]) {
    return COUNTRY_COORDINATES[cleanName];
  }

  for (const [key, coords] of Object.entries(COUNTRY_COORDINATES)) {
    if (cleanName === key || cleanName.includes(key) || key.includes(cleanName)) {
      return coords;
    }
  }

  const cityKey = (cityOrDest || "").split(",")[0].trim().toLowerCase();
  const cityCenter = CITY_COORDINATES[cityKey] || COUNTRY_COORDINATES[cityKey] || [48.8566, 2.3522]; // Paris fallback default

  if (existing?.x !== undefined && existing?.y !== undefined && (existing.x !== 0 || existing.y !== 0)) {
    // Map existing percentage coordinate into a nice bounding box around the city
    const latSpan = 0.05;
    const lngSpan = 0.07;
    const lat = cityCenter[0] + ((50 - existing.y) / 50) * (latSpan / 2);
    const lng = cityCenter[1] + ((existing.x - 50) / 50) * (lngSpan / 2);
    return [Number(lat.toFixed(6)), Number(lng.toFixed(6))];
  }

  const [dLat, dLng] = getDeterministicOffset(name + cityKey);
  return [
    Number((cityCenter[0] + dLat).toFixed(6)),
    Number((cityCenter[1] + dLng).toFixed(6)),
  ];
}

/**
 * Get City Center coordinates
 */
export function getCityCenter(cityOrDest?: string): LatLng {
  if (!cityOrDest) return [48.8566, 2.3522];
  const key = cityOrDest.split(",")[0].trim().toLowerCase();
  if (CITY_COORDINATES[key]) return CITY_COORDINATES[key];
  for (const [k, v] of Object.entries(CITY_COORDINATES)) {
    if (key.includes(k) || k.includes(key)) return v;
  }
  return [48.8566, 2.3522];
}

/**
 * Generates official Google Maps Search URL
 */
export function getGoogleMapsSearchUrl(name: string, lat?: number, lng?: number, destination?: string): string {
  if (lat !== undefined && lng !== undefined) {
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  }
  const q = `${name}${destination ? " " + destination : ""}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

/**
 * Generates official Google Maps Turn-by-Turn Directions URL
 */
export function getGoogleMapsDirectionsUrl(destName: string, lat?: number, lng?: number): string {
  if (lat !== undefined && lng !== undefined) {
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destName)}`;
}

/**
 * Generates official Google Maps Multi-Stop Itinerary Route URL
 */
export function getGoogleMapsMultiStopUrl(places: { name: string; lat?: number; lng?: number }[]): string {
  if (!places.length) return "https://www.google.com/maps";
  if (places.length === 1) {
    return getGoogleMapsSearchUrl(places[0].name, places[0].lat, places[0].lng);
  }
  const origin = places[0].lat && places[0].lng ? `${places[0].lat},${places[0].lng}` : encodeURIComponent(places[0].name);
  const dest = places[places.length - 1].lat && places[places.length - 1].lng 
    ? `${places[places.length - 1].lat},${places[places.length - 1].lng}` 
    : encodeURIComponent(places[places.length - 1].name);

  const waypoints = places.slice(1, -1).map(p => p.lat && p.lng ? `${p.lat},${p.lng}` : encodeURIComponent(p.name)).join("|");
  return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}${waypoints ? `&waypoints=${waypoints}` : ""}`;
}

/**
 * Google Maps and OpenStreetMap Tile Layers
 */
export const MAP_LAYERS = {
  googleRoadmap: {
    name: "Google Maps",
    url: "https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}",
    attribution: "&copy; Google Maps",
    maxZoom: 20,
  },
  googleSatellite: {
    name: "Google Satellite",
    url: "https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}",
    attribution: "&copy; Google Satellite",
    maxZoom: 20,
  },
  googleTerrain: {
    name: "Google Terrain",
    url: "https://mt1.google.com/vt/lyrs=p&x={x}&y={y}&z={z}",
    attribution: "&copy; Google Terrain",
    maxZoom: 20,
  },
  voyager: {
    name: "Carto Voyager",
    url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
    attribution: "&copy; CARTO &copy; OpenStreetMap",
    maxZoom: 19,
  },
} as const;

export type MapLayerId = keyof typeof MAP_LAYERS;

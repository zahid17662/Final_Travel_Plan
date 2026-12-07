import { useState, useMemo, useRef, useEffect } from "react";
import L from "leaflet";
import Hero from "../components/Hero";
import PlanTripModal from "../components/trip/PlanTripModal";
import { useAuth } from "../context/AuthContext";
import GoogleLeafletMap, { type MapMarker } from "../components/map/GoogleLeafletMap";
import {
  visitedCountries,
  toggleVisited,
  visitedCities,
  toggleVisitedCity,
} from "../data/profile";
import { countryNames } from "./profile/WorldMap";
import { loadTrips } from "../data";
import {
  resolveLocation,
  getGoogleMapsMultiStopUrl,
  getGoogleMapsSearchUrl,
} from "../data/geo";
import {
  Modal,
  Button,
  SearchIcon,
  CloseIcon,
  CheckIcon,
  PlusIcon,
  TargetIcon,
} from "../components/ui";

const img = (id: string, w = 800) => `https://images.unsplash.com/${id}?w=${w}&q=80&fit=crop`;

const trips = [
  { title: "Trip to London", dates: "Oct 2 – 7", places: "4 places", photo: "photo-1549483249-f0b359d1e289" },
  { title: "Trip to Paris", dates: "Sep 26 – 30", places: "13 places", photo: "photo-1585944285854-d06c019aaca3" },
  { title: "Trip to Paris", dates: "Sep 26 – 30", places: "0 places", photo: "photo-1587648415693-4a5362b2ce41" },
];
const guide = { title: "Paris Guide", photo: "photo-1637851058613-95f0d41c3c2f" };
const popular = [
  { title: "Se é sua primeira vez em Salvador", blurb: "Para quem tá vindo pela primeira vez, seu lugar é aqui. Os clássicos que eu recomendo.", author: "Mill e umas Viagens", likes: 0, views: 74, photo: "photo-1569556420157-6030491766d1" },
  { title: "Ximending Food Guide: 30+ Spots", blurb: "My husband and I have visited Ximending 10 times over the years, and these are our picks.", author: "Katherine Woo", likes: 1, views: 257, photo: "photo-1542990254-7174ee186dd1" },
  { title: "ITALY", blurb: "I first visited Italy in November 2024 and did Milan, Rome, Florence, Venice.", author: "Jess Page", likes: 4, views: 877, photo: "photo-1523906921802-b5d2d899e93b" },
];
const footerCols = [
  ["Travel Plan", ["Hotels", "Blog", "Report security issue", "Terms, Privacy policy & Copyright"]],
  ["Guides and resources", ["Trip planners by destination", "Explore cities and countries", "Road trips by destination", "Best places to visit by category"]],
];

const Heart = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" /></svg>;
const Eye = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>;
const Avatar = ({ children = "M" }: { children?: string }) => <span className="grid h-6 w-6 place-items-center rounded-full bg-navy/10 text-[10px] font-semibold">{children}</span>;
const Dots = () => <span className="grid h-7 w-7 place-items-center rounded-full bg-black/45 text-xs text-white backdrop-blur">•••</span>;
const ShareChip = () => <span className="rounded-full bg-black/45 px-3 py-1 text-xs font-semibold text-white backdrop-blur">↪ Share</span>;
const PlanBtn = ({ children, onClick }: { children: string; onClick?: () => void }) => onClick ? <button type="button" onClick={onClick} className="rounded-full bg-navy/5 px-4 py-2 text-xs font-semibold hover:bg-navy/10 transition">+ {children}</button> : <a href="#/home" className="rounded-full bg-navy/5 px-4 py-2 text-xs font-semibold hover:bg-navy/10 transition">+ {children}</a>;

const POPULAR_CITIES = [
  { name: "Paris", country: "France", region: "Europe" },
  { name: "London", country: "United Kingdom", region: "Europe" },
  { name: "Tokyo", country: "Japan", region: "Asia" },
  { name: "Kyoto", country: "Japan", region: "Asia" },
  { name: "Rome", country: "Italy", region: "Europe" },
  { name: "Milan", country: "Italy", region: "Europe" },
  { name: "Florence", country: "Italy", region: "Europe" },
  { name: "Venice", country: "Italy", region: "Europe" },
  { name: "Lisbon", country: "Portugal", region: "Europe" },
  { name: "Barcelona", country: "Spain", region: "Europe" },
  { name: "Madrid", country: "Spain", region: "Europe" },
  { name: "New York", country: "United States of America", region: "North America" },
  { name: "Reykjavik", country: "Iceland", region: "Europe" },
  { name: "Salvador", country: "Brazil", region: "South America" },
  { name: "Sydney", country: "Australia", region: "Oceania" },
  { name: "Dubai", country: "United Arab Emirates", region: "Middle East" },
  { name: "Singapore", country: "Singapore", region: "Asia" },
  { name: "Amsterdam", country: "Netherlands", region: "Europe" },
  { name: "Berlin", country: "Germany", region: "Europe" },
  { name: "Bangkok", country: "Thailand", region: "Asia" },
  { name: "Toronto", country: "Canada", region: "North America" },
  { name: "Seoul", country: "South Korea", region: "Asia" },
  { name: "Cairo", country: "Egypt", region: "Africa" },
  { name: "Buenos Aires", country: "Argentina", region: "South America" },
];

const CITY_TO_COUNTRY: Record<string, string> = {
  Paris: "France",
  London: "United Kingdom",
  Tokyo: "Japan",
  Kyoto: "Japan",
  Rome: "Italy",
  Milan: "Italy",
  Florence: "Italy",
  Venice: "Italy",
  Lisbon: "Portugal",
  Barcelona: "Spain",
  Madrid: "Spain",
  "New York": "United States of America",
  Reykjavik: "Iceland",
  Salvador: "Brazil",
  Sydney: "Australia",
  Dubai: "United Arab Emirates",
  Singapore: "Singapore",
  Amsterdam: "Netherlands",
  Berlin: "Germany",
  Bangkok: "Thailand",
  Toronto: "Canada",
  Seoul: "South Korea",
  Cairo: "Egypt",
  "Buenos Aires": "Argentina",
};

function getTravelRank(countriesCount: number) {
  if (countriesCount === 0) return { title: "Travel Newcomer", emoji: "✋" };
  if (countriesCount <= 3) return { title: "Explorer", emoji: "🧭" };
  if (countriesCount <= 7) return { title: "Globetrotter", emoji: "✈️" };
  if (countriesCount <= 15) return { title: "World Wanderer", emoji: "🌍" };
  return { title: "Seasoned Adventurer", emoji: "🚀" };
}

function AddVisitedModal({
  open,
  onClose,
  visited,
  cities,
  onToggleCountry,
  onToggleCity,
  onSyncTrips,
}: {
  open: boolean;
  onClose: () => void;
  visited: string[];
  cities: string[];
  onToggleCountry: (country: string) => void;
  onToggleCity: (city: string, country?: string) => void;
  onSyncTrips: () => void;
}) {
  const [tab, setTab] = useState<"cities" | "countries" | "my">("cities");
  const [query, setQuery] = useState("");

  const visitedSet = useMemo(() => new Set(visited), [visited]);
  const citiesSet = useMemo(() => new Set(cities), [cities]);

  const filteredCities = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return POPULAR_CITIES;
    return POPULAR_CITIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q)
    );
  }, [query]);

  const filteredCountries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return countryNames;
    return countryNames.filter((c) => c.toLowerCase().includes(q));
  }, [query]);

  const myPlaces = useMemo(() => {
    const items: Array<{ id: string; name: string; type: "country" | "city"; country?: string }> = [];
    cities.forEach((c) => items.push({ id: `city-${c}`, name: c, type: "city", country: CITY_TO_COUNTRY[c] }));
    visited.forEach((c) => items.push({ id: `country-${c}`, name: c, type: "country" }));
    return items;
  }, [visited, cities]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add visited places"
      size="lg"
      footer={
        <div className="flex w-full items-center justify-between">
          <div className="text-xs font-semibold text-navy/60">
            {visited.length} countries · {cities.length} cities marked
          </div>
          <Button onClick={onClose} variant="primary">
            Done
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Search Input */}
        <div className="relative">
          <SearchIcon size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-navy/40" />
          <input
            type="text"
            placeholder="Search countries, cities, or destinations..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-xl border border-navy/15 bg-navy/[0.02] py-2.5 pl-10 pr-4 text-sm font-medium outline-none transition focus:border-navy focus:bg-white"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-navy/40 hover:text-navy"
            >
              <CloseIcon size={14} />
            </button>
          )}
        </div>

        {/* Filters and Sync Button */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy/10 pb-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTab("cities")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                tab === "cities" ? "bg-navy text-white" : "text-navy/70 hover:bg-navy/5"
              }`}
            >
              Popular Cities ({POPULAR_CITIES.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("countries")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                tab === "countries" ? "bg-navy text-white" : "text-navy/70 hover:bg-navy/5"
              }`}
            >
              All Countries ({countryNames.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("my")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                tab === "my" ? "bg-navy text-white" : "text-navy/70 hover:bg-navy/5"
              }`}
            >
              My Places ({myPlaces.length})
            </button>
          </div>

          <button
            type="button"
            onClick={onSyncTrips}
            className="inline-flex items-center gap-1.5 rounded-lg border border-navy/15 bg-white px-2.5 py-1 text-xs font-semibold text-navy hover:bg-navy/5 transition"
            title="Import all destinations from past trips into your travel tracker"
          >
            <span>🔄 Sync past trips</span>
          </button>
        </div>

        {/* Tab 1: Popular Cities */}
        {tab === "cities" && (
          <div className="max-h-[360px] overflow-y-auto space-y-1.5 pr-1">
            {filteredCities.map((c) => {
              const isChecked = citiesSet.has(c.name);
              return (
                <div
                  key={c.name}
                  onClick={() => onToggleCity(c.name, c.country)}
                  className={`flex items-center justify-between rounded-xl p-2.5 transition cursor-pointer border ${
                    isChecked
                      ? "border-ocean-300 bg-ocean-50/60"
                      : "border-transparent hover:bg-navy/[0.03]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`grid h-7 w-7 place-items-center rounded-lg text-xs font-bold ${
                        isChecked ? "bg-ocean-500 text-white" : "bg-navy/5 text-navy/70"
                      }`}
                    >
                      {isChecked ? <CheckIcon size={14} /> : "🏙️"}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-navy">{c.name}</div>
                      <div className="text-xs text-navy/55">
                        {c.country} · {c.region}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                      isChecked
                        ? "bg-navy text-white"
                        : "bg-navy/5 text-navy hover:bg-navy/10"
                    }`}
                  >
                    {isChecked ? "Visited ✓" : "+ Mark visited"}
                  </button>
                </div>
              );
            })}
            {filteredCities.length === 0 && (
              <div className="py-8 text-center text-xs text-navy/50">
                No cities found matching "{query}"
              </div>
            )}
          </div>
        )}

        {/* Tab 2: All Countries */}
        {tab === "countries" && (
          <div className="max-h-[360px] overflow-y-auto space-y-1.5 pr-1">
            {filteredCountries.map((country) => {
              const isChecked = visitedSet.has(country);
              return (
                <div
                  key={country}
                  onClick={() => onToggleCountry(country)}
                  className={`flex items-center justify-between rounded-xl p-2.5 transition cursor-pointer border ${
                    isChecked
                      ? "border-ocean-300 bg-ocean-50/60"
                      : "border-transparent hover:bg-navy/[0.03]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`grid h-7 w-7 place-items-center rounded-lg text-xs font-bold ${
                        isChecked ? "bg-ocean-500 text-white" : "bg-navy/5 text-navy/70"
                      }`}
                    >
                      {isChecked ? <CheckIcon size={14} /> : "📍"}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-navy">{country}</div>
                      <div className="text-xs text-navy/55">Country</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                      isChecked
                        ? "bg-navy text-white"
                        : "bg-navy/5 text-navy hover:bg-navy/10"
                    }`}
                  >
                    {isChecked ? "Visited ✓" : "+ Mark visited"}
                  </button>
                </div>
              );
            })}
            {filteredCountries.length === 0 && (
              <div className="py-8 text-center text-xs text-navy/50">
                No countries found matching "{query}"
              </div>
            )}
          </div>
        )}

        {/* Tab 3: My Visited Places */}
        {tab === "my" && (
          <div className="max-h-[360px] overflow-y-auto space-y-2 pr-1">
            {myPlaces.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm font-semibold text-navy/70">No visited places tracked yet.</p>
                <p className="mt-1 text-xs text-navy/50">
                  Select popular cities or browse countries above to mark destinations you've explored!
                </p>
              </div>
            ) : (
              myPlaces.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl border border-navy/10 bg-white p-2.5 shadow-sm"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-base">{item.type === "city" ? "🏙️" : "📍"}</span>
                    <div>
                      <span className="text-sm font-bold text-navy">{item.name}</span>
                      <span className="ml-2 rounded bg-navy/5 px-1.5 py-0.5 text-[10px] font-semibold text-navy/60 uppercase">
                        {item.type}
                      </span>
                      {item.country && (
                        <div className="text-xs text-navy/50">{item.country}</div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (item.type === "city") onToggleCity(item.name);
                      else onToggleCountry(item.name);
                    }}
                    className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 transition"
                  >
                    Remove
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

function TravelTrackerBanner() {
  const { user } = useAuth();
  const userId = user?.id;
  const [visited, setVisited] = useState<string[]>(() => visitedCountries(userId));
  const [cities, setCities] = useState<string[]>(() => visitedCities(userId));
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    setVisited(visitedCountries(userId));
    setCities(visitedCities(userId));
  }, [userId]);

  const handleToggleCountry = (country: string) => {
    const next = toggleVisited(country, userId);
    setVisited([...next]);
  };

  const handleToggleCity = (cityName: string, countryName?: string) => {
    const nextCities = toggleVisitedCity(cityName, userId);
    setCities([...nextCities]);

    const resolvedCountry = countryName || CITY_TO_COUNTRY[cityName];
    if (resolvedCountry && nextCities.includes(cityName) && !visited.includes(resolvedCountry)) {
      const nextCountries = toggleVisited(resolvedCountry, userId);
      setVisited([...nextCountries]);
    }
  };

  const handleSyncTrips = () => {
    const pastTrips = loadTrips(userId).filter((t) => t.status === "past");
    pastTrips.forEach((t) => {
      const dest = t.destination || "";
      const city = dest.split(",")[0]?.trim();
      const country = dest.split(",").pop()?.trim();
      if (city && !cities.includes(city)) {
        toggleVisitedCity(city, userId);
      }
      if (country && !visited.includes(country)) {
        toggleVisited(country, userId);
      }
    });
    setVisited(visitedCountries(userId));
    setCities(visitedCities(userId));
  };

  const markers = useMemo<MapMarker[]>(() => {
    const list: MapMarker[] = [];

    visited.forEach((c) => {
      const coords = resolveLocation(c);
      list.push({
        id: `country-${c}`,
        name: c,
        lat: coords[0],
        lng: coords[1],
        label: "📍",
        category: "Country",
        note: "Visited country in travel footprint",
      });
    });

    cities.forEach((city) => {
      const coords = resolveLocation(city);
      list.push({
        id: `city-${city}`,
        name: city,
        lat: coords[0],
        lng: coords[1],
        label: "🏙️",
        category: "City",
        note: `Visited city ${CITY_TO_COUNTRY[city] ? `· ${CITY_TO_COUNTRY[city]}` : ""}`,
      });
    });

    return list;
  }, [visited, cities]);

  const selectedMarker = useMemo(() => {
    if (!selectedId) return undefined;
    return markers.find((m) => m.id === selectedId);
  }, [selectedId, markers]);

  const googleMapsUrl = useMemo(() => {
    if (markers.length === 0) return "https://www.google.com/maps";
    return getGoogleMapsMultiStopUrl(markers.map((m) => ({ name: m.name, lat: m.lat, lng: m.lng })));
  }, [markers]);

  const rank = useMemo(() => getTravelRank(visited.length), [visited.length]);

  const handleFitAll = () => {
    if (!mapRef.current) return;
    if (markers.length > 0) {
      const valid = markers.filter((m) => typeof m.lat === "number" && typeof m.lng === "number");
      if (valid.length > 0) {
        const bounds = L.latLngBounds(valid.map((m) => [m.lat, m.lng]));
        mapRef.current.fitBounds(bounds, { padding: [50, 50], maxZoom: 10 });
        return;
      }
    }
    mapRef.current.setView([25, 10], 2);
  };

  return (
    <>
      <AddVisitedModal
        open={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        visited={visited}
        cities={cities}
        onToggleCountry={handleToggleCountry}
        onToggleCity={handleToggleCity}
        onSyncTrips={handleSyncTrips}
      />

      <div className="relative h-[380px] sm:h-[420px] overflow-hidden rounded-2xl shadow-card border border-navy/10 bg-[#cfe6fb]">
        {/* Real Interactive Leaflet Google Map */}
        <div className="absolute inset-0 h-full w-full">
          <GoogleLeafletMap
            center={[26, 12]}
            zoom={2}
            markers={markers}
            selectedId={selectedId}
            onSelectMarker={(id) => setSelectedId(id)}
            showControls={false}
            allowLayerSwitch={true}
            showGoogleLink={false}
            showRouteLines={false}
            onMapReady={(map) => {
              mapRef.current = map;
            }}
          />
        </div>

        {/* Top-Left Stats Badge (Matches user screenshot) */}
        <div className="absolute left-4 top-4 sm:left-5 sm:top-5 z-[450] flex flex-wrap items-center gap-4 sm:gap-6 rounded-xl bg-navy/95 px-5 py-3 sm:px-6 sm:py-4 text-white shadow-xl backdrop-blur-md border border-white/10">
          <div className="text-center">
            <div className="text-2xl font-bold leading-tight">{visited.length}</div>
            <div className="text-[10px] font-bold uppercase tracking-wide text-white/80">Countries</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold leading-tight">{cities.length}</div>
            <div className="text-[10px] font-bold uppercase tracking-wide text-white/80">Cities &amp; regions</div>
          </div>
          <div className="text-base sm:text-lg font-medium flex items-center gap-1.5 border-l border-white/20 pl-4 sm:pl-6">
            <span>{rank.emoji}</span>
            <span>{rank.title}</span>
          </div>
        </div>

        {/* Top-Right Action Buttons */}
        <div className="absolute right-4 top-4 sm:right-5 sm:top-5 z-[450] flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="rounded-full bg-white px-5 py-3 text-sm font-bold text-navy shadow-lg hover:bg-white/95 active:scale-95 transition flex items-center gap-2 border border-navy/10"
          >
            <PlusIcon size={15} />
            Add visited places
          </button>
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open visited places in Google Maps"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-3 text-xs font-bold text-navy shadow-md hover:bg-white hover:text-ocean-600 transition border border-navy/10"
          >
            <span>Google Maps</span>
            <span className="text-[10px]">↗</span>
          </a>
        </div>

        {/* Bottom-Right Zoom Controls (Matches user screenshot) */}
        <div className="absolute bottom-4 right-4 sm:bottom-5 sm:right-5 z-[450] flex flex-col overflow-hidden rounded-lg bg-white text-lg font-bold shadow-xl border border-navy/10 text-navy">
          <button
            type="button"
            title="Zoom in"
            onClick={() => mapRef.current?.zoomIn()}
            className="px-3.5 py-1.5 hover:bg-navy/5 active:bg-navy/10 transition flex items-center justify-center"
          >
            +
          </button>
          <button
            type="button"
            title="Zoom out"
            onClick={() => mapRef.current?.zoomOut()}
            className="border-t border-navy/10 px-3.5 py-1.5 hover:bg-navy/5 active:bg-navy/10 transition flex items-center justify-center"
          >
            −
          </button>
          <button
            type="button"
            title="Fit all places or reset world view"
            onClick={handleFitAll}
            className="border-t border-navy/10 p-2 text-xs hover:bg-navy/5 active:bg-navy/10 transition flex items-center justify-center text-navy/70 hover:text-navy"
          >
            <TargetIcon size={15} />
          </button>
        </div>

        {/* Selected Marker Detail Card */}
        {selectedMarker && (
          <div className="absolute bottom-4 left-4 sm:bottom-5 sm:left-5 z-[450] max-w-xs rounded-xl bg-white p-3.5 shadow-xl border border-navy/10">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-ocean-600">{selectedMarker.category}</div>
                <div className="text-sm font-extrabold text-navy">{selectedMarker.name}</div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(undefined)}
                className="text-navy/40 hover:text-navy"
              >
                <CloseIcon size={13} />
              </button>
            </div>
            <div className="mt-2.5 flex items-center gap-2">
              <a
                href={getGoogleMapsSearchUrl(selectedMarker.name, selectedMarker.lat, selectedMarker.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 rounded-md bg-navy px-2.5 py-1 text-center text-xs font-bold text-white hover:opacity-90 transition"
              >
                Google Maps ↗
              </a>
              <button
                type="button"
                onClick={() => {
                  if (selectedMarker.category === "City") {
                    handleToggleCity(selectedMarker.name);
                  } else {
                    handleToggleCountry(selectedMarker.name);
                  }
                  setSelectedId(undefined);
                }}
                className="rounded-md border border-red-200 px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 transition"
              >
                Remove
              </button>
            </div>
          </div>
        )}

        {/* Empty state hint */}
        {!selectedMarker && visited.length === 0 && cities.length === 0 && (
          <div className="absolute bottom-4 left-4 sm:bottom-5 sm:left-5 z-[450] hidden sm:flex items-center gap-2 rounded-full bg-navy/85 backdrop-blur px-3.5 py-1.5 text-xs font-medium text-white shadow-md border border-white/10">
            <span>💡</span>
            <span>Click <b>"Add visited places"</b> to pin destinations you've explored!</span>
          </div>
        )}
      </div>
    </>
  );
}

export default function Home() {
  const { user } = useAuth();
  const userId = user?.id;
  const [planOpen, setPlanOpen] = useState(false);
  const myTrips = useMemo(() => loadTrips(userId), [userId]);

  return (
    <div className="bg-white">
      <PlanTripModal open={planOpen} onClose={() => setPlanOpen(false)} />
      <Hero variant="home" onPlanTrip={() => setPlanOpen(true)} />

      <section className="mx-auto max-w-6xl px-6 pt-16">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">Recently viewed and upcoming</h2>
          <button type="button" onClick={() => setPlanOpen(true)} className="rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition cursor-pointer">+ Plan new trip</button>
        </div>
        <div className="mt-8 flex items-center justify-between text-sm font-semibold">
          <span>Recently viewed ▾</span><a href="#/trips">See all</a>
        </div>
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {(myTrips.length > 0 ? myTrips.slice(0, 4) : trips).map((t: any, i: number) => (
            <article key={i} className="group">
              <a href={t.id ? `#/trip/${t.id}` : "#/trips"} className="block">
                <div className="relative aspect-[3/2] overflow-hidden rounded-xl bg-navy/5">
                  <img src={img(t.photo)} alt={t.title} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                  <div className="absolute right-3 top-3 flex items-center gap-2"><ShareChip /><Dots /></div>
                </div>
                <h3 className="mt-3 text-base font-bold text-navy group-hover:underline">{t.title}</h3>
                <p className="mt-2 flex items-center gap-2 text-sm text-navy/60"><Avatar />• {t.dates} • {t.places}</p>
              </a>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-16 bg-navy/[0.04]">
        <div className="mx-auto grid max-w-6xl items-end gap-8 px-6 pt-12 lg:grid-cols-[1fr_320px]">
          <div className="pb-12">
            <h2 className="text-2xl font-extrabold tracking-tight">Need a place to stay?</h2>
            <form className="mt-6 flex flex-wrap gap-3" onSubmit={(e) => e.preventDefault()}>
              <label className="min-w-[220px] flex-1 rounded-lg border border-navy/10 bg-white px-4 py-2">
                <span className="block text-xs font-bold">Where</span>
                <input className="w-full bg-transparent text-sm outline-none placeholder:text-navy/40" placeholder="Search destinations" />
              </label>
              <label className="rounded-lg border border-navy/10 bg-white px-4 py-2">
                <span className="block text-xs font-bold">When</span>
                <span className="text-sm">10/26 – 10/27</span>
              </label>
              <label className="rounded-lg border border-navy/10 bg-white px-4 py-2">
                <span className="block text-xs font-bold">Travelers</span>
                <span className="text-sm">1 room · 2 guests</span>
              </label>
              <button className="rounded-full bg-navy px-8 py-3 text-sm font-bold text-white hover:opacity-90 transition">Search</button>
            </form>
          </div>
          <svg className="hidden lg:block" viewBox="0 0 320 180" aria-hidden="true">
            <rect x="90" y="20" width="140" height="150" fill="#1F2B5E" opacity="0.1" />
            <rect x="120" y="0" width="80" height="170" fill="#1F2B5E" opacity="0.12" />
            {Array.from({ length: 4 }).map((_, r) => Array.from({ length: 3 }).map((_, c) => <rect key={`${r}${c}`} x={118 + c * 28} y={20 + r * 28} width="16" height="10" fill="#fff" opacity="0.8" />))}
            <circle cx="60" cy="110" r="32" fill="#1F2B5E" opacity="0.25" /><circle cx="262" cy="110" r="32" fill="#1F2B5E" opacity="0.25" />
            <rect x="40" y="170" width="240" height="10" fill="#1F2B5E" />
          </svg>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16">
        <TravelTrackerBanner />
      </section>

      <section className="mx-auto grid max-w-6xl grid-cols-1 gap-5 px-4 sm:px-6 md:grid-cols-2">
        <div className="min-w-0 rounded-2xl bg-navy/[0.04] p-4 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-extrabold">Your trips</h2><PlanBtn onClick={() => setPlanOpen(true)}>Plan new trip</PlanBtn></div>
          {myTrips.length ? (
            <ul className="mt-6">
              {myTrips.slice(0, 3).map((t) => (
                <li key={t.id} className="flex items-center gap-4 py-4 border-t border-navy/10 first:border-t-0">
                  <a href={`#/trip/${t.id}`} className="block h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-navy/10">
                    <img src={img(t.photo, 200)} alt="" className="h-full w-full object-cover" />
                  </a>
                  <div className="flex-1 min-w-0">
                    <a href={`#/trip/${t.id}`} className="font-bold text-navy hover:underline truncate block">
                      {t.title}
                    </a>
                    <p className="mt-1 flex items-center gap-2 text-xs text-navy/60">
                      <span>• {t.dates}</span>
                      <span>• {t.places}</span>
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" href={`#/trip/${t.id}`}>Open</Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-6 text-sm text-navy/60">
              You haven't planned any trips yet. Click &ldquo;Plan new trip&rdquo; to start your first adventure!
            </p>
          )}
          <div className="mt-4 text-right text-sm font-bold"><a href="#/trips" className="hover:underline text-navy">See all trips →</a></div>
        </div>
        <div className="min-w-0 rounded-2xl bg-navy/[0.04] p-4 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-extrabold">Your guides</h2><PlanBtn>Create new guide</PlanBtn></div>
          <div className="mt-6 flex items-center gap-4 py-4">
            <img src={img(guide.photo, 200)} alt="" className="h-20 w-20 shrink-0 rounded-lg object-cover" />
            <div className="min-w-0 flex-1"><div className="break-words">{guide.title}</div><p className="mt-2 flex items-center gap-4 text-sm text-navy/60"><span className="flex items-center gap-1"><Heart />0</span><span className="flex items-center gap-1"><Eye />0</span></p></div>
            <span className="text-navy/50">↪ &nbsp;•••</span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16">
        <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">Explore</h2>
        <h3 className="mt-8 text-xl font-bold">Popular destinations</h3>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {popular.map((p) => (
            <article key={p.title} className="group">
              <div className="relative aspect-[3/2] overflow-hidden rounded-xl bg-navy/5">
                <img src={img(p.photo)} alt={p.title} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                <div className="absolute right-3 top-3 flex items-center gap-2"><ShareChip /><Dots /></div>
              </div>
              <h4 className="mt-3 truncate text-base">{p.title}</h4>
              <p className="mt-2 line-clamp-2 text-sm text-navy/60">{p.blurb}</p>
              <div className="mt-4 flex items-center gap-2 text-sm">
                <Avatar>{p.author[0]}</Avatar><span className="flex-1 truncate">{p.author}</span>
                <span className="flex items-center gap-1"><Heart />{p.likes}</span><span className="flex items-center gap-1"><Eye />{p.views}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      <footer className="bg-navy/[0.04]">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 text-sm md:grid-cols-4">
          <div>
            <p>Made with ♥ in SF &amp; more</p>
            <p className="mt-2">© {new Date().getFullYear()} Travel Plan Inc.</p>
            <button className="mt-5 rounded-full border border-navy/10 bg-white px-4 py-2 text-xs font-bold">Change language ▾</button>
          </div>
          {footerCols.map(([h, items]) => (
            <div key={h as string}>
              <h4 className="font-bold">{h as string}</h4>
              <ul className="mt-5 space-y-3">{(items as string[]).map((i) => <li key={i}><a href="#/home" className="hover:underline">{i}</a></li>)}</ul>
            </div>
          ))}
          <div>
            <h4 className="font-bold">Get the app</h4>
            <div className="mt-5 flex gap-3">
              <a href="#/home" className="rounded-md bg-navy px-3 py-2 text-xs font-semibold text-white">App Store</a>
              <a href="#/home" className="rounded-md bg-navy px-3 py-2 text-xs font-semibold text-white">Google Play</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

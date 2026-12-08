import { useMemo, useState } from "react";
import {
  CloseIcon,
  PinIcon,
  SearchIcon,
  StarIcon,
  Button,
} from "../../components/ui";
import type { Place } from "./seed";
import GoogleLeafletMap, { type MapMarker } from "../../components/map/GoogleLeafletMap";
import {
  getCityCenter,
  getGoogleMapsDirectionsUrl,
  getGoogleMapsSearchUrl,
  type LatLng,
} from "../../data/geo";
import { usePinLocations } from "../../hooks/usePinLocations";

type Nearby = { id: string; name: string; x: number; y: number; lat?: number; lng?: number };

type Props = {
  places: Place[];
  nearby: Nearby[];
  selectedId?: string;
  hoverId?: string;
  onSelect: (id?: string) => void;
  onAddNearby: (n: Nearby) => void;
  onSearchArea: () => void;
  searching: boolean;
  readOnly?: boolean;
  destination?: string;
};

export default function MapPanel({
  places,
  nearby,
  selectedId,
  hoverId,
  onSelect,
  onAddNearby,
  onSearchArea,
  searching,
  readOnly,
  destination = "London, United Kingdom",
}: Props) {
  const [clickCoords, setClickCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [newPlaceName, setNewPlaceName] = useState("");

  const pins = usePinLocations([...places, ...nearby], destination);
  const centerLat = pins?.center?.[0];
  const centerLng = pins?.center?.[1];
  // Keyed by value: the map re-fits whenever this array changes.
  const cityCenter = useMemo<LatLng>(
    () => (centerLat !== undefined && centerLng !== undefined ? [centerLat, centerLng] : getCityCenter(destination)),
    [centerLat, centerLng, destination],
  );

  // Convert places to MapMarkers; a place still being looked up has no pin yet
  const markers: MapMarker[] = useMemo(() => {
    const list: MapMarker[] = places.flatMap((p, idx) => {
      const at = pins?.positions[p.id];
      if (!at) return [];
      return [{
        id: p.id,
        name: p.name,
        lat: at[0],
        lng: at[1],
        label: idx + 1,
        category: p.category,
        rating: p.rating,
        note: p.note,
        photo: p.photo,
        isNearby: false,
      }];
    });

    nearby.forEach((n) => {
      const at = pins?.positions[n.id];
      if (at) list.push({ id: n.id, name: n.name, lat: at[0], lng: at[1], isNearby: true });
    });

    return list;
  }, [places, nearby, pins]);

  const selected = places.find((p) => p.id === selectedId);
  const selectedMarker = markers.find((m) => m.id === selectedId);

  const handleAddClickedPlace = () => {
    if (!clickCoords || !newPlaceName.trim()) return;
    onAddNearby({
      id: `custom-${Date.now()}`,
      name: newPlaceName.trim(),
      x: 50,
      y: 50,
      lat: clickCoords.lat,
      lng: clickCoords.lng,
    });
    setClickCoords(null);
    setNewPlaceName("");
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-ocean-100">
      {/* Real Interactive Google Leaflet Map */}
      <GoogleLeafletMap
        center={cityCenter}
        markers={markers}
        selectedId={selectedId}
        hoverId={hoverId}
        onSelectMarker={onSelect}
        onAddNearby={(m) => onAddNearby({ id: m.id, name: m.name, x: 50, y: 50, lat: m.lat, lng: m.lng })}
        onMapClick={readOnly ? undefined : (lat, lng) => setClickCoords({ lat, lng })}
        showRouteLines={true}
        showControls={true}
        allowLayerSwitch={true}
        showGoogleLink={true}
        readOnly={readOnly}
      />

      {/* Top Floating Search Area Button */}
      {!readOnly && (
        <div className="absolute left-1/2 top-4 z-[400] -translate-x-1/2 flex items-center gap-2">
          <button
            type="button"
            onClick={onSearchArea}
            disabled={searching}
            className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-xs font-bold text-navy shadow-pop transition hover:bg-surface active:scale-95 disabled:opacity-70"
          >
            <SearchIcon size={14} />
            {searching ? "Searching area…" : "Search this area"}
          </button>
        </div>
      )}

      {/* Click-to-add popover */}
      {clickCoords && !readOnly && (
        <div className="absolute left-1/2 top-16 z-[400] -translate-x-1/2 w-80 rounded-2xl bg-white p-4 shadow-pop border border-navy/10 animate-in fade-in zoom-in-95">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-bold text-navy">Add spot at this location</p>
            <button
              type="button"
              onClick={() => setClickCoords(null)}
              className="grid h-6 w-6 place-items-center rounded-full hover:bg-navy/5 text-navy/60"
            >
              <CloseIcon size={14} />
            </button>
          </div>
          <p className="text-[11px] text-navy/55 mb-2.5">
            {clickCoords.lat.toFixed(4)}, {clickCoords.lng.toFixed(4)}
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              autoFocus
              placeholder="e.g. Secret café, Sunset viewpoint"
              value={newPlaceName}
              onChange={(e) => setNewPlaceName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAddClickedPlace();
              }}
              className="flex-1 rounded-xl border border-navy/20 px-3 py-1.5 text-xs outline-none focus:border-ocean-500"
            />
            <Button size="sm" onClick={handleAddClickedPlace} disabled={!newPlaceName.trim()}>
              Add
            </Button>
          </div>
        </div>
      )}

      {/* Bottom Selected Place Card with Google Maps Connections */}
      {selected && (
        <div className="absolute bottom-24 left-3 right-16 z-[400] max-w-sm rounded-2xl bg-white p-4 text-navy shadow-pop sm:bottom-6 sm:left-4 lg:bottom-6 border border-navy/5">
          <button
            type="button"
            aria-label="Close place card"
            onClick={() => onSelect(undefined)}
            className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full hover:bg-navy/5 text-navy/60"
          >
            <CloseIcon size={14} />
          </button>

          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-navy/55">
            <PinIcon size={12} />
            {selected.category}
          </p>

          <h3 className="mt-1 pr-6 text-base font-bold">
            {places.indexOf(selected) + 1}. {selected.name}
          </h3>

          {selected.rating && (
            <p className="mt-1 inline-flex items-center gap-1 text-sm font-semibold">
              <span className="text-amber-500">
                <StarIcon size={14} />
              </span>
              {selected.rating.toFixed(1)}
            </p>
          )}

          {selected.note && (
            <p className="mt-2 text-xs text-navy/60 line-clamp-2">{selected.note}</p>
          )}

          {/* Direct Google Maps Action Buttons */}
          <div className="mt-3.5 flex flex-wrap items-center gap-2 pt-2 border-t border-navy/10">
            <a
              href={getGoogleMapsSearchUrl(selected.name, selectedMarker?.lat, selectedMarker?.lng, destination)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-surface px-2.5 py-1.5 text-xs font-semibold text-navy hover:bg-navy/10 transition"
            >
              <svg className="h-3.5 w-3.5 text-ocean-500" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
              </svg>
              <span>View in Google Maps</span>
              <svg className="h-3 w-3 text-navy/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </a>

            <a
              href={getGoogleMapsDirectionsUrl(selected.name, selectedMarker?.lat, selectedMarker?.lng)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-ocean-500 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-ocean-600 transition shadow-card"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
              <span>Directions</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

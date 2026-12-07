import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import {
  LayersIcon,
  MinusIcon,
  PlusIcon,
  TargetIcon,
  Toggle,
} from "../ui";
import {
  MAP_LAYERS,
  type LatLng,
  type MapLayerId,
  getGoogleMapsMultiStopUrl,
} from "../../data/geo";

export type MapMarker = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  label?: string | number;
  category?: string;
  rating?: number;
  note?: string;
  price?: number;
  photo?: string;
  isNearby?: boolean;
};

type Props = {
  center?: LatLng;
  zoom?: number;
  markers?: MapMarker[];
  selectedId?: string;
  hoverId?: string;
  onSelectMarker?: (id?: string) => void;
  onAddNearby?: (marker: MapMarker) => void;
  onMapClick?: (lat: number, lng: number) => void;
  showRouteLines?: boolean;
  showControls?: boolean;
  allowLayerSwitch?: boolean;
  showGoogleLink?: boolean;
  className?: string;
  defaultLayer?: MapLayerId;
  readOnly?: boolean;
  onMapReady?: (map: L.Map | null) => void;
};

export default function GoogleLeafletMap({
  center = [48.8566, 2.3522],
  zoom = 13,
  markers = [],
  selectedId,
  hoverId,
  onSelectMarker,
  onAddNearby,
  onMapClick,
  showRouteLines = true,
  showControls = true,
  allowLayerSwitch = true,
  showGoogleLink = true,
  className = "h-full w-full",
  defaultLayer = "googleRoadmap",
  onMapReady,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const fitViewRef = useRef<() => void>(() => {});
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markerGroupRef = useRef<L.LayerGroup | null>(null);
  const polylineRef = useRef<L.Polyline | null>(null);

  const [activeLayer, setActiveLayer] = useState<MapLayerId>(defaultLayer);
  const [layersMenuOpen, setLayersMenuOpen] = useState(false);
  const [routesVisible, setRoutesVisible] = useState(showRouteLines);

  // Initialize Map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: false, // We render our custom styled buttons
      attributionControl: true,
    });

    const tileCfg = MAP_LAYERS[activeLayer];
    const tileLayer = L.tileLayer(tileCfg.url, {
      attribution: tileCfg.attribution,
      maxZoom: tileCfg.maxZoom,
      subdomains: ["a", "b", "c"],
    }).addTo(map);

    const markerGroup = L.layerGroup().addTo(map);

    tileLayerRef.current = tileLayer;
    markerGroupRef.current = markerGroup;
    mapRef.current = map;
    if (onMapReady) {
      onMapReady(map);
    }

    // Handle map clicks
    map.on("click", (e: L.LeafletMouseEvent) => {
      if (onMapClick) {
        onMapClick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      } else if (onSelectMarker) {
        onSelectMarker(undefined);
      }
      setLayersMenuOpen(false);
    });

    // Invalidate size on resize. A map created while hidden (the phone "Show
    // list" view) is 0x0, so fit it to the markers the first time it appears.
    const el = containerRef.current;
    let needsFit = !el.clientWidth || !el.clientHeight;
    const ro = new ResizeObserver(() => {
      map.invalidateSize();
      if (needsFit && el.clientWidth && el.clientHeight) {
        needsFit = false;
        fitViewRef.current();
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      if (onMapReady) {
        onMapReady(null);
      }
    };
  }, []);

  // Update Tile Layer when layer changes
  useEffect(() => {
    if (!mapRef.current || !tileLayerRef.current) return;
    mapRef.current.removeLayer(tileLayerRef.current);

    const tileCfg = MAP_LAYERS[activeLayer];
    const newLayer = L.tileLayer(tileCfg.url, {
      attribution: tileCfg.attribution,
      maxZoom: tileCfg.maxZoom,
      subdomains: ["a", "b", "c"],
    }).addTo(mapRef.current);

    tileLayerRef.current = newLayer;
  }, [activeLayer]);

  // Update Markers & Routes
  useEffect(() => {
    const map = mapRef.current;
    const group = markerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (polylineRef.current) {
      map.removeLayer(polylineRef.current);
      polylineRef.current = null;
    }

    const validMarkers = markers.filter(
      (m) => typeof m.lat === "number" && !isNaN(m.lat) && typeof m.lng === "number" && !isNaN(m.lng)
    );

    const nonNearbyMarkers = validMarkers.filter((m) => !m.isNearby);

    // Draw route polyline
    if (routesVisible && nonNearbyMarkers.length > 1) {
      const latlngs: L.LatLngExpression[] = nonNearbyMarkers.map((m) => [m.lat, m.lng]);
      const line = L.polyline(latlngs, {
        color: "#1F2B5E",
        weight: 3.5,
        opacity: 0.75,
        dashArray: "8, 8",
        lineCap: "round",
        lineJoin: "round",
      }).addTo(map);
      polylineRef.current = line;
    }

    // Add Markers
    validMarkers.forEach((m, idx) => {
      const isSelected = m.id === selectedId;
      const isHovered = m.id === hoverId;

      let iconHtml = "";
      let iconSize: [number, number] = [32, 32];
      let iconAnchor: [number, number] = [16, 16];

      if (m.isNearby) {
        // Nearby suggestion icon
        iconSize = [24, 24];
        iconAnchor = [12, 12];
        iconHtml = `
          <div class="relative group grid h-6 w-6 place-items-center rounded-full border-2 border-navy bg-white text-navy shadow-card transition-transform hover:scale-125 cursor-pointer">
            <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M12 4v16m8-8H4"></path></svg>
            <span class="pointer-events-none absolute left-7 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-navy px-2 py-0.5 text-[11px] font-bold text-white shadow-pop opacity-0 group-hover:opacity-100 transition-opacity z-50">${m.name}</span>
          </div>
        `;
      } else if (m.price !== undefined) {
        // Price pill icon (like hotels)
        iconSize = [64, 28];
        iconAnchor = [32, 14];
        iconHtml = `
          <div class="rounded-full px-3 py-1 text-xs font-extrabold shadow-card ring-2 ring-white transition-all transform cursor-pointer ${
            isSelected || isHovered
              ? "bg-ocean-500 text-white scale-110 shadow-pop"
              : "bg-white text-navy hover:scale-105"
          }">
            $${m.price}
          </div>
        `;
      } else {
        // Standard numbered place marker
        const displayLabel = m.label !== undefined ? m.label : idx + 1;
        const sizeClass = isSelected || isHovered ? "h-10 w-10 text-sm ring-4 ring-ocean-300" : "h-8 w-8 text-xs ring-2 ring-white";
        const bgClass = isSelected || isHovered ? "bg-ocean-500 text-white shadow-pop scale-110" : "bg-navy text-white shadow-card hover:scale-110";

        iconSize = isSelected || isHovered ? [40, 40] : [32, 32];
        iconAnchor = isSelected || isHovered ? [20, 20] : [16, 16];

        iconHtml = `
          <div class="grid place-items-center rounded-full font-bold transition-all cursor-pointer ${sizeClass} ${bgClass}">
            ${displayLabel}
          </div>
        `;
      }

      const customIcon = L.divIcon({
        className: "custom-leaflet-marker",
        html: iconHtml,
        iconSize,
        iconAnchor,
      });

      const marker = L.marker([m.lat, m.lng], {
        icon: customIcon,
        zIndexOffset: isSelected ? 1000 : isHovered ? 900 : 100,
      });

      marker.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        if (m.isNearby && onAddNearby) {
          onAddNearby(m);
        } else if (onSelectMarker) {
          onSelectMarker(m.id);
        }
      });

      if (m.name) {
        marker.bindTooltip(
          `<b>${m.name}</b>${m.note ? `<br/><span style="opacity:0.85">${m.note}</span>` : ""}`,
          { direction: "top", offset: [0, -iconAnchor[1] - 4] }
        );
      }

      marker.addTo(group);
    });
  }, [markers, selectedId, hoverId, routesVisible]);

  // Center/Fly to selected marker or fit bounds
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (selectedId) {
      const match = markers.find((m) => m.id === selectedId);
      if (match && typeof match.lat === "number" && typeof match.lng === "number") {
        map.flyTo([match.lat, match.lng], Math.max(map.getZoom(), 15), {
          duration: 0.8,
        });
        return;
      }
    }
  }, [selectedId]);

  // Initial bounds fit
  const fitView = () => {
    const map = mapRef.current;
    if (!map) return;

    const valid = markers.filter((m) => !m.isNearby && typeof m.lat === "number" && typeof m.lng === "number");
    if (valid.length > 1) {
      const bounds = L.latLngBounds(valid.map((m) => [m.lat, m.lng]));
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
    } else if (valid.length === 1) {
      map.setView([valid[0].lat, valid[0].lng], 14);
    } else if (center) {
      map.setView(center, zoom);
    }
  };
  fitViewRef.current = fitView;
  useEffect(fitView, [center]);

  const fitAllMarkers = () => {
    const map = mapRef.current;
    if (!map) return;
    const valid = markers.filter((m) => !m.isNearby && typeof m.lat === "number" && typeof m.lng === "number");
    if (valid.length > 1) {
      const bounds = L.latLngBounds(valid.map((m) => [m.lat, m.lng]));
      map.fitBounds(bounds, { padding: [60, 60], maxZoom: 16 });
    } else if (valid.length === 1) {
      map.flyTo([valid[0].lat, valid[0].lng], 15);
    } else {
      map.flyTo(center, zoom);
    }
  };

  const btnClass =
    "grid h-10 w-10 place-items-center bg-white text-navy shadow-card transition hover:bg-surface focus-visible:outline-2 focus-visible:outline-navy active:scale-95 disabled:opacity-40";

  const googleMultiStopUrl = getGoogleMapsMultiStopUrl(markers.filter((m) => !m.isNearby));

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* Map Container */}
      <div ref={containerRef} className="h-full w-full select-none" />

      {/* Google Maps Connected Brand Banner */}
      {showGoogleLink && (
        <a
          href={googleMultiStopUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="Open itinerary route in Google Maps"
          className="absolute bottom-3 left-3 z-[400] flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-bold text-navy shadow-card backdrop-blur transition hover:bg-white hover:shadow-pop"
        >
          <svg className="h-3.5 w-3.5 text-ocean-500" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
          </svg>
          <span>Google Maps</span>
          <svg className="h-3 w-3 text-navy/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>
      )}

      {/* Top Right Layers Switcher */}
      {allowLayerSwitch && (
        <div className="absolute right-3 top-3 z-[400] sm:right-4 sm:top-4">
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={layersMenuOpen}
            onClick={() => setLayersMenuOpen((o) => !o)}
            className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-2.5 text-xs font-bold text-navy shadow-pop hover:bg-surface"
          >
            <LayersIcon size={14} />
            <span className="hidden sm:inline">Map layers</span>
          </button>

          {layersMenuOpen && (
            <div
              role="dialog"
              aria-label="Map layers"
              className="absolute right-0 mt-2 w-64 space-y-4 rounded-2xl bg-white p-4 text-navy shadow-pop z-50 border border-navy/5"
            >
              <div>
                <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-navy/50">Base map</p>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(MAP_LAYERS) as MapLayerId[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveLayer(id)}
                      className={`rounded-xl border p-2 text-left text-xs font-bold transition ${
                        activeLayer === id
                          ? "border-ocean-500 bg-ocean-100/50 text-navy"
                          : "border-navy/10 hover:border-navy/30 bg-surface/50 text-navy/70"
                      }`}
                    >
                      {MAP_LAYERS[id].name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-navy/10 pt-3 space-y-2">
                <Toggle
                  checked={routesVisible}
                  onChange={setRoutesVisible}
                  label="Route lines"
                  description="Connect itinerary places in order"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bottom Right Zoom & Center Controls */}
      {showControls && (
        <div className="absolute bottom-24 right-3 z-[400] flex flex-col overflow-hidden rounded-2xl shadow-pop sm:bottom-6 sm:right-4 lg:bottom-6">
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => mapRef.current?.zoomIn()}
            className={`${btnClass} border-b border-navy/10`}
          >
            <PlusIcon size={18} />
          </button>
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => mapRef.current?.zoomOut()}
            className={`${btnClass} border-b border-navy/10`}
          >
            <MinusIcon size={18} />
          </button>
          <button
            type="button"
            aria-label="Fit all places"
            title="Fit all places"
            onClick={fitAllMarkers}
            className={btnClass}
          >
            <TargetIcon size={18} />
          </button>
        </div>
      )}
    </div>
  );
}

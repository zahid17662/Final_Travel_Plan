import { useMemo } from "react";
import GoogleLeafletMap, { type MapMarker } from "../../components/map/GoogleLeafletMap";
import { getCityCenter, getGoogleMapsSearchUrl, resolveLocation } from "../../data/geo";
import { PinIcon } from "../../components/ui";

type Pin = { id: string; name: string; x: number; y: number; lat?: number; lng?: number };

export default function GuideMap({
  pins,
  selected,
  onSelect,
  label,
}: {
  pins: Pin[];
  selected?: string;
  onSelect: (id: string) => void;
  label: string;
}) {
  const center = useMemo(() => getCityCenter(label), [label]);

  const markers: MapMarker[] = useMemo(() => {
    return pins.map((p, idx) => {
      const [lat, lng] = resolveLocation(p.name, label, p);
      return {
        id: p.id,
        name: p.name,
        lat,
        lng,
        label: idx + 1,
      };
    });
  }, [pins, label]);

  const selectedMarker = markers.find((m) => m.id === selected);

  return (
    <div className="relative h-full min-h-[18rem] w-full overflow-hidden rounded-3xl bg-ocean-100 shadow-card">
      <GoogleLeafletMap
        center={center}
        markers={markers}
        selectedId={selected}
        onSelectMarker={(id) => {
          if (id) onSelect(id);
        }}
        showRouteLines={false}
        showControls={true}
        allowLayerSwitch={true}
        showGoogleLink={true}
      />

      <div className="absolute bottom-3 left-3 z-[400] flex items-center gap-2">
        <p className="inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1 text-[11px] font-semibold text-navy shadow-card backdrop-blur">
          <PinIcon size={12} />
          {label}
        </p>

        {selectedMarker && (
          <a
            href={getGoogleMapsSearchUrl(selectedMarker.name, selectedMarker.lat, selectedMarker.lng, label)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full bg-navy px-2.5 py-1 text-[11px] font-bold text-white shadow-pop transition hover:bg-navy-900"
          >
            <span>Open in Google Maps</span>
            <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
          </a>
        )}
      </div>
    </div>
  );
}

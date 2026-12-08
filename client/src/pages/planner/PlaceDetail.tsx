import { useState } from "react";
import { Badge, Button, PinIcon, Modal, Select, StarIcon } from "../../components/ui";
import { ClockIcon } from "./glyphs";
import { placeInfo } from "./itineraryData";
import { unsplash } from "../../components/ui";
import GoogleLeafletMap from "../../components/map/GoogleLeafletMap";
import { getGoogleMapsSearchUrl } from "../../data/geo";
import { usePinLocations } from "../../hooks/usePinLocations";

export type Candidate = { id?: string; name: string; category: string; rating?: number; x: number; y: number; day?: number; lat?: number; lng?: number };

function MiniMap({ name, city, lat: savedLat, lng: savedLng }: { name: string; city: string; lat?: number; lng?: number }) {
  const pins = usePinLocations([{ id: "detail", name, lat: savedLat, lng: savedLng }], city);
  const at = pins?.positions.detail;
  if (!at) {
    return (
      <div className="grid h-44 w-full place-items-center rounded-2xl bg-ocean-100 text-xs font-semibold text-navy/60">
        {pins ? "Couldn't find this place on the map." : "Finding it on the map…"}
      </div>
    );
  }
  const [lat, lng] = at;
  return (
    <div className="relative h-44 w-full overflow-hidden rounded-2xl bg-ocean-100 shadow-card">
      <GoogleLeafletMap
        center={[lat, lng]}
        zoom={15}
        markers={[{ id: "detail", name, lat, lng }]}
        showRouteLines={false}
        showControls={true}
        allowLayerSwitch={true}
        showGoogleLink={true}
      />
      <div className="absolute bottom-2.5 left-2.5 z-[400]">
        <a
          href={getGoogleMapsSearchUrl(name || "Location", lat, lng, city)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-navy shadow-pop transition hover:bg-white"
        >
          <svg className="h-3.5 w-3.5 text-ocean-500" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
          </svg>
          <span>Open in Google Maps</span>
          <svg className="h-3 w-3 text-navy/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>
      </div>
    </div>
  );
}

export default function PlaceDetail({ place, city, days, onClose, onSubmit }: {
  place: Candidate; city: string; days: number; onClose: () => void; onSubmit: (day: number | undefined) => void;
}) {
  const info = placeInfo(place.name, place.category, city);
  const [photo, setPhoto] = useState(0);
  const [day, setDay] = useState(place.day ? String(place.day) : "1");
  const inTrip = !!place.id;
  const opts = [...Array.from({ length: days }, (_, i) => ({ value: String(i + 1), label: `Day ${i + 1}` })), ...(inTrip ? [{ value: "0", label: "Unscheduled" }] : [])];
  return (
    <Modal open onClose={onClose} size="lg" title={place.name}
      footer={<>
        <Select aria-label="Add to trip day" className="w-40" value={day} onChange={(e) => setDay(e.target.value)} options={opts} />
        <Button onClick={() => { onSubmit(day === "0" ? undefined : Number(day)); onClose(); }}>{inTrip ? "Move to day" : "Add to trip day"}</Button>
      </>}>
      <div className="space-y-6">
        <div>
          <img src={unsplash(info.photos[photo], 1000)} alt={`${place.name}, photo ${photo + 1}`} className="aspect-[16/9] w-full rounded-2xl object-cover" />
          <div className="mt-2 grid grid-cols-4 gap-2">
            {info.photos.map((p, i) => (
              <button key={p} type="button" aria-label={`Show photo ${i + 1}`} aria-pressed={i === photo} onClick={() => setPhoto(i)} className={`overflow-hidden rounded-xl ring-offset-2 ${i === photo ? "ring-2 ring-navy" : "opacity-75 hover:opacity-100"}`}>
                <img src={unsplash(p, 300)} alt="" className="aspect-[4/3] w-full object-cover" loading="lazy" />
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="ocean">{place.category}</Badge>
          {place.rating && <span className="inline-flex items-center gap-1 text-sm font-semibold"><span className="text-amber-500"><StarIcon size={14} /></span>{place.rating.toFixed(1)} <span className="font-normal text-navy/55">· {info.reviews.length * 128} reviews</span></span>}
        </div>
        <p className="text-sm leading-relaxed text-navy/80">{info.desc}</p>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="flex gap-2"><dt className="mt-0.5 text-navy/55"><PinIcon size={16} /><span className="sr-only">Address</span></dt><dd>{info.address}</dd></div>
          <div className="flex gap-2"><dt className="mt-0.5 text-navy/55"><ClockIcon size={16} /><span className="sr-only">Hours</span></dt><dd>{info.hours}</dd></div>
        </dl>
        <MiniMap name={place.name} city={city} lat={place.lat} lng={place.lng} />
        <section aria-label="Reviews">
          <h3 className="mb-3 text-sm font-extrabold">Reviews</h3>
          <ul className="space-y-3">
            {info.reviews.map((r) => (
              <li key={r.author} className="rounded-2xl bg-surface p-4 text-sm">
                <div className="flex items-center justify-between"><strong>{r.author}</strong><span className="inline-flex items-center gap-1 text-xs font-semibold"><span className="text-amber-500"><StarIcon size={12} /></span>{r.rating.toFixed(1)}</span></div>
                <p className="mt-1 text-navy/75">{r.text}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Modal>
  );
}

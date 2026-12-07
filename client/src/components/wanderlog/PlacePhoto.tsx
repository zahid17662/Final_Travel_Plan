import { useEffect, useState } from "react";
import { findPlacePhoto, type PlacePhotoResult } from "../../services/placePhoto";

const BOX = "w-16 h-16 sm:w-20 sm:h-20 rounded-xl shrink-0";

/** Thumbnail for an explore card. Keeps the pin until (and unless) a real photo is found. */
export default function PlacePhoto({ name, lat, lng }: { name: string; lat?: number; lng?: number }) {
  const [photo, setPhoto] = useState<PlacePhotoResult | null>(null);

  useEffect(() => {
    setPhoto(null);
    if (lat === undefined || lng === undefined) return;
    let active = true;
    findPlacePhoto(name, lat, lng).then((result) => {
      if (active) setPhoto(result);
    });
    return () => {
      active = false;
    };
  }, [name, lat, lng]);

  if (!photo) {
    return <div className={`${BOX} bg-ocean-50 text-ocean-700 flex items-center justify-center text-2xl`}>📍</div>;
  }

  return (
    <a
      href={photo.page}
      target="_blank"
      rel="noreferrer"
      title={`${photo.nearby ? "Photo taken nearby" : name} · Wikimedia Commons (author and licence)`}
      className={`${BOX} relative block overflow-hidden bg-ocean-50`}
    >
      <img
        src={photo.url}
        alt={photo.nearby ? `Near ${name}` : name}
        loading="lazy"
        onError={() => setPhoto(null)}
        className="h-full w-full object-cover"
      />
      {photo.nearby && (
        <span className="absolute inset-x-0 bottom-0 bg-black/55 text-center text-[9px] font-semibold text-white">Nearby</span>
      )}
    </a>
  );
}

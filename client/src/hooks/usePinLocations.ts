import { useEffect, useState } from "react";
import { locatePins, type PinLocations } from "../services/placeLocate";

type Pinnable = Parameters<typeof locatePins>[0][number];

/** Map positions for the given places; null until the first lookup finishes. */
export function usePinLocations(places: Pinnable[], destination: string): PinLocations | null {
  const [pins, setPins] = useState<PinLocations | null>(null);
  // Only look up again when something that affects a position changes, not on note edits.
  const key = JSON.stringify(places.map(({ id, name, lat, lng }) => [id, name, lat, lng]));

  useEffect(() => {
    let active = true;
    locatePins(places, destination).then((result) => {
      if (active) setPins(result);
    });
    return () => {
      active = false;
    };
  }, [key, destination]);

  return pins;
}

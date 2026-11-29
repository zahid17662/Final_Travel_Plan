import { useOnlineStatus } from "../../hooks/useOnlineStatus";

export default function OfflineBanner() {
  const online = useOnlineStatus();
  if (online) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-sm rounded-2xl bg-navy px-4 py-3 text-center text-xs font-semibold text-white shadow-pop sm:bottom-5"
    >
      You're offline — showing your last-saved trip data.
    </div>
  );
}

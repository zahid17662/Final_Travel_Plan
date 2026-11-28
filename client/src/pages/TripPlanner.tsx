import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AvatarGroup, Badge, Button, CalendarIcon, Dropdown, EmptyState, Input, Modal, PlusIcon, Select, ShareIcon, Tabs, ToastProvider, Toggle,
  unsplash, useToast,
} from "../components/ui";
import { currentUser, loadTrips, persistTrips, saveTrip, trips as defaultTrips } from "../data";
import { useAuth } from "../context/AuthContext";
import { loadShare, saveShare } from "./planner/collab";
import type { Share } from "./planner/collab";
import { CommentsProvider } from "./planner/comments";
import { EditingPill, EditingProvider, PresenceBar, useSimulatedPresence } from "./planner/Presence";
import ShareModal from "./planner/ShareModal";
import type { Trip } from "../data";
import MapPanel from "./planner/MapPanel";
import { Overview } from "./planner/panes";
import Budget from "./planner/Budget";
import Checklist from "./planner/Checklist";
import Notes from "./planner/Notes";
import Reservations from "./planner/Reservations";
import Itinerary from "./planner/Itinerary";
import { hashPos, nearbyIdeas, seedDoc, uid } from "./planner/seed";
import type { Doc, Place } from "./planner/seed";
import { useHistory } from "./planner/useHistory";
import { useLiveCollab } from "./planner/useLiveCollab";
import { DayRegistry, placeFromBackend } from "./planner/sync/backendAdapter";
import { applyOp, diffDoc, reconcileId, revertOp } from "./planner/sync/docOps";
import { loadDocFromBackend } from "./planner/sync/loadDoc";
import { persistOp } from "./planner/sync/persistOps";
import { backendEventToOp } from "./planner/sync/remoteEvents";
import { placesApi } from "../services/api";

// Wanderlog Components & Modals
import { AiAssistantModal } from "../components/wanderlog/AiAssistantModal";
import {
  AttractionsModal,
  RestaurantsModal,
  HotelsSearchModal,
  BrowseAllModal,
  getDestinationData,
} from "../components/wanderlog/ExploreModals";
import { GetAppModal } from "../components/wanderlog/GetAppModal";
import { SupportModal } from "../components/wanderlog/SupportModal";
import {
  ManageHotelsModal,
  LanguageModal,
  HistoryModal,
  TrashModal,
} from "../components/wanderlog/WanderlogModals";
import { recordHistory, moveToTrash } from "../services/wanderlogStore";

const tabItems = ["Overview", "Itinerary", "Reservations", "Budget", "Notes", "Checklist"].map((l) => ({ id: l.toLowerCase(), label: l }));

function Planner({ initial }: { initial: Trip }) {
  const navigate = useNavigate();
  const { show } = useToast();
  const { user } = useAuth();
  const userId = user?.id;
  const [trip, setTrip] = useState(initial);
  const key = `tp_plan_${trip.id}`;
  const { doc, set: historySet, undo, redo, canUndo, canRedo } = useHistory<Doc>(() => {
    try { const raw = localStorage.getItem(key); if (raw) return JSON.parse(raw) as Doc; } catch { /* ignore */ }
    return { ...seedDoc(initial) };
  });
  // Local cache stays an OFFLINE-READ fallback only; the backend (when reachable) is the
  // source of truth -- see the hydration effect below.
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(doc)); } catch { /* ignore */ } }, [doc, key]);

  const updateTrip = useCallback((patch: Partial<Trip>) => {
    setTrip((t) => { const n = { ...t, ...patch }; persistTrips(loadTrips(userId).map((x) => (x.id === n.id ? n : x)), userId); return n; });
  }, [userId]);

  // ---------------- Backend sync ----------------
  // backendReadyRef guards against persisting/diffing against the seed doc before the real
  // data has loaded (or on a trip the backend doesn't know about, e.g. an offline/demo trip):
  // only once hydration succeeds does every `set(...)` call below start pushing to the API.
  const dayRegistryRef = useRef(new DayRegistry());
  const knownServerIdsRef = useRef<Set<string>>(new Set());
  const backendReadyRef = useRef(false);
  const persistQueueRef = useRef<Promise<void>>(Promise.resolve());
  // Tracks the last doc value the sync effect below has already diffed, so that effect (not
  // the state-updater passed to historySet) is the one and only place side effects happen.
  // React may invoke a state updater function more than once per commit (StrictMode's
  // double-invoke in development, among other cases), and a state updater must stay pure --
  // scheduling network calls from inside one fired the same "add a place" twice in testing.
  const lastSyncedDocRef = useRef(doc);

  useEffect(() => {
    let cancelled = false;
    backendReadyRef.current = false;
    (async () => {
      const hydrated = await loadDocFromBackend(trip.id, doc);
      if (cancelled || !hydrated) return;
      dayRegistryRef.current = hydrated.registry;
      knownServerIdsRef.current = hydrated.knownIds;
      // Marked as already-synced *before* backendReadyRef flips on, so the sync effect's
      // diff against this hydration swap is a no-op instead of re-creating everything.
      lastSyncedDocRef.current = hydrated.doc;
      historySet(() => hydrated.doc);
      backendReadyRef.current = true;
    })();
    return () => { cancelled = true; };
    // Re-hydrates only when switching trips; `doc` here is intentionally the seed snapshot
    // captured at mount, not a reactive dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip.id]);

  // Applies a correction (revert-on-failure / id-reconciliation) that must NOT be re-diffed
  // and re-persisted by the sync effect above -- it records the result as already-synced
  // inside the same updater that produces it, since historySet's functional update is the
  // only place that sees the doc value this correction actually lands on.
  const applyCorrection = useCallback((fn: (d: Doc) => Doc) => {
    historySet((d) => {
      const updated = fn(d);
      lastSyncedDocRef.current = updated;
      return updated;
    });
  }, [historySet]);

  const runSyncBatch = useCallback(async (ops: ReturnType<typeof diffDoc>, prevDoc: Doc, nextDoc: Doc) => {
    for (const op of ops) {
      const result = await persistOp(trip.id, op, nextDoc, dayRegistryRef.current, knownServerIdsRef.current);
      if (!result.ok) {
        show({ title: "Couldn't save a change", description: result.error, tone: "error" });
        const reverted = revertOp(op, prevDoc);
        if (reverted) applyCorrection((d) => applyOp(d, reverted));
      } else if (result.idChange) {
        applyCorrection((d) => reconcileId(d, result.idChange!.from, result.idChange!.to));
      }
    }
  }, [trip.id, show, applyCorrection]);

  useEffect(() => {
    const prevDoc = lastSyncedDocRef.current;
    lastSyncedDocRef.current = doc;
    if (prevDoc === doc || !backendReadyRef.current) return;
    const ops = diffDoc(prevDoc, doc);
    if (ops.length === 0) return;
    persistQueueRef.current = persistQueueRef.current.then(() => runSyncBatch(ops, prevDoc, doc));
  }, [doc, runSyncBatch]);

  const set = historySet;

  // Backend route optimizer (nearest-neighbor over real lat/lng, positions persisted
  // server-side). Returns null when the day isn't backed yet or the call fails, so the
  // caller (Itinerary's "Optimize route" button) falls back to the local heuristic.
  const optimizeRouteRemote = useCallback(async (dayNumber: number, localItems: Place[]): Promise<Place[] | null> => {
    if (!backendReadyRef.current) return null;
    const dayId = dayRegistryRef.current.idFor(dayNumber);
    if (!dayId) return null;
    try {
      const result = await placesApi.optimizeRoute(trip.id, dayId);
      const byId = new Map(localItems.map((p) => [p.id, p]));
      return result.places.map((p: any) => placeFromBackend(p, dayNumber, byId.get(p.id)));
    } catch {
      return null;
    }
  }, [trip.id]);

  const [tab, setTab] = useState("overview");
  const [mobile, setMobile] = useState<"list" | "map">("list");
  const [selectedId, setSelectedId] = useState<string>();
  const [hoverId, setHoverId] = useState<string>();
  const [nearby, setNearby] = useState<{ id: string; name: string; x: number; y: number }[]>([]);
  const [searching, setSearching] = useState(false);
  const [offline, setOffline] = useState<"idle" | "loading" | "ready">("idle");
  const [modal, setModal] = useState<null | "share" | "invite" | "settings" | "dates" | "cover">(null);
  const [title, setTitle] = useState(trip.title);
  const [comments, setComments] = useState(true); const [notify, setNotify] = useState(false);
  const [dates, setDates] = useState(trip.dates);
  const [showDescInput, setShowDescInput] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const carouselRef = useRef<HTMLDivElement>(null);

  // Wanderlog Sidebar & Modals state
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [overviewAccordion, setOverviewAccordion] = useState(true);
  const [itineraryAccordion, setItineraryAccordion] = useState(true);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [attractionsModalOpen, setAttractionsModalOpen] = useState(false);
  const [restaurantsModalOpen, setRestaurantsModalOpen] = useState(false);
  const [hotelsModalOpen, setHotelsModalOpen] = useState(false);
  const [browseAllModalOpen, setBrowseAllModalOpen] = useState(false);
  const [getAppModalOpen, setGetAppModalOpen] = useState(false);
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [manageHotelsOpen, setManageHotelsOpen] = useState(false);
  const [languageModalOpen, setLanguageModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [trashModalOpen, setTrashModalOpen] = useState(false);

  const [share, setShareState] = useState<Share>(() => loadShare(initial));
  const setShare = useCallback((fn: (s: Share) => Share) => setShareState(fn), []);
  const shareMounted = useRef(false);
  useEffect(() => {
    saveShare(trip.id, share);
    if (!shareMounted.current) { shareMounted.current = true; return; }
    const collaborators = share.members.filter((m) => m.role !== "owner").map((m) => m.name);
    const privacy = share.public ? "Public" : share.link ? "Friends" : "Private";
    setTrip((t) => { const n = { ...t, collaborators, privacy }; persistTrips(loadTrips(userId).map((x) => (x.id === n.id ? n : x)), userId); return n; });
  }, [share, trip.id, userId]);
  const travelers = share.members.map((m) => m.name);
  const others = share.members.filter((m) => m.role !== "owner");
  const { online, editing } = useSimulatedPresence(others, doc.places);

  const { connected: wsConnected } = useLiveCollab({
    tripId: trip.id,
    userName: user?.name || currentUser.name,
    onEvent: (event) => {
      // Broadcasts fire for the REST-caller's own other tabs too, and every DocOp here sets
      // absolute values, so re-applying one this tab already has is always a harmless no-op.
      if (backendReadyRef.current) {
        const mapped = backendEventToOp(event, dayRegistryRef.current);
        if (mapped) {
          const ops = Array.isArray(mapped) ? mapped : [mapped];
          applyCorrection((d) => ops.reduce((acc, op) => applyOp(acc, op), d));
          const known = knownServerIdsRef.current;
          for (const op of ops) {
            switch (op.kind) {
              case "place/upsert": known.add(op.place.id); break;
              case "place/delete": known.delete(op.id); break;
              case "expense/upsert": known.add(op.expense.id); break;
              case "expense/delete": known.delete(op.id); break;
              case "reservation/upsert": known.add(op.reservation.id); break;
              case "reservation/delete": known.delete(op.id); break;
              case "checklist/upsert": known.add(op.item.id); break;
              case "checklist/delete": known.delete(op.id); break;
            }
          }
        }
      }
      if (event.type === "place_added" && event.place) {
        show({ title: "Live Sync", description: `${event.actor || "Collaborator"} added ${event.place.name}`, tone: "info" });
      } else if (event.type === "route_optimized") {
        show({ title: "Route Updated", description: `${event.actor || "Collaborator"} optimized day route`, tone: "success" });
      }
    },
  });

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "z") return;
      const t = e.target as HTMLElement;
      if (/INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
      e.preventDefault(); if (e.shiftKey) redo(); else undo();
    };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [undo, redo]);

  const changeTab = (id: string) => { setTab(id); scroller.current?.scrollTo({ top: 0, behavior: "smooth" }); };
  const select = (id?: string) => {
    setSelectedId(id);
    if (id) {
      if (tab !== "overview" && tab !== "itinerary") setTab("overview");
      requestAnimationFrame(() => document.getElementById(`place-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" }));
    }
  };

  const addPlace = (name: string, pos: { x: number; y: number; lat?: number; lng?: number } = hashPos(name), category = "Activity") =>
    set((d) => ({ ...d, places: [...d.places, { id: uid(), name, category, note: "", x: pos.x, y: pos.y, lat: pos.lat, lng: pos.lng }] }));

  const addMultiplePlaces = (newPlaces: Place[]) => {
    set((d) => ({ ...d, places: [...d.places, ...newPlaces] }));
  };

  const searchArea = () => {
    setSearching(true);
    setTimeout(() => {
      const base = Date.now().toString();
      setNearby(nearbyIdeas.map((n, i) => ({ id: `n-${base}-${i}`, name: n, ...hashPos(n + base + i) })));
      setSearching(false); show({ title: "Found 4 places nearby", description: "Tap a dot on the map to add it." });
    }, 700);
  };

  const commitTitle = () => {
    const v = title.trim() || trip.title; setTitle(v);
    if (v !== trip.title) { updateTrip({ title: v }); set((d) => ({ ...d, title: v })); }
  };

  // Generate itinerary days list for sidebar
  const daysList = Array.from({ length: Math.max(doc.days || 5, 5) }).map((_, idx) => {
    const startStr = trip.start || "2026-11-04";
    const [y, m, d] = startStr.split("-").map(Number);
    const dateObj = new Date(y || 2026, (m || 11) - 1, (d || 4) + idx);
    const label = dateObj.toLocaleDateString("en-US", { weekday: "short", month: "numeric", day: "numeric" });
    return { dayNum: idx + 1, label };
  });

  const scrollCarousel = (offset: number) => {
    if (carouselRef.current) {
      carouselRef.current.scrollBy({ left: offset, behavior: "smooth" });
    }
  };

  const handleDeleteTrip = () => {
    if (window.confirm(`Move “${trip.title}” to trash?`)) {
      moveToTrash(trip);
      show({ title: "Moved to Trash", description: `“${trip.title}” was moved to trash.`, tone: "info" });
      navigate("/trips");
    }
  };

  const common = { doc, set, selectedId, onSelect: select, onHover: setHoverId, onAdd: (n: string) => addPlace(n) };
  const pane = {
    overview: <Overview {...common} onSeeReservations={() => changeTab("reservations")} />,
    itinerary: <Itinerary doc={doc} set={set} start={trip.start} city={(trip.destination || "").split(",")[0]} selectedId={selectedId} onSelect={select} onHover={setHoverId} optimizeRouteRemote={optimizeRouteRemote} />,
    reservations: <Reservations doc={doc} set={set} tripId={trip.id} />,
    budget: <Budget doc={doc} set={set} travelers={travelers} />,
    notes: <Notes doc={doc} set={set} />,
    checklist: <Checklist doc={doc} set={set} />,
  }[tab as "overview" | "itinerary" | "reservations" | "budget" | "notes" | "checklist"] ?? null;

  return (
    <CommentsProvider tripId={trip.id} enabled={comments} seed={doc.places[0] && others.length ? { placeId: doc.places[0].id, place: doc.places[0].name, by: others[0].name, replyBy: (others[1] ?? others[0]).name } : undefined}>
    <EditingProvider value={editing}>
    <div className="flex h-dvh flex-col bg-surface text-navy antialiased">
      {/* 1. Wanderlog Modals */}
      <AiAssistantModal open={aiModalOpen} onClose={() => setAiModalOpen(false)} destination={trip.destination} onAddPlaces={addMultiplePlaces} />
      <AttractionsModal open={attractionsModalOpen} onClose={() => setAttractionsModalOpen(false)} destination={trip.destination} title={trip.title} existingPlaces={doc.places} onAddPlace={(p) => set((d) => ({ ...d, places: [...d.places, p] }))} />
      <RestaurantsModal open={restaurantsModalOpen} onClose={() => setRestaurantsModalOpen(false)} destination={trip.destination} title={trip.title} existingPlaces={doc.places} onAddPlace={(p) => set((d) => ({ ...d, places: [...d.places, p] }))} />
      <HotelsSearchModal open={hotelsModalOpen} onClose={() => setHotelsModalOpen(false)} destination={trip.destination} title={trip.title} existingPlaces={doc.places} onAddPlace={(p) => set((d) => ({ ...d, places: [...d.places, p] }))} />
      <BrowseAllModal open={browseAllModalOpen} onClose={() => setBrowseAllModalOpen(false)} destination={trip.destination} title={trip.title} existingPlaces={doc.places} onAddPlace={(p) => set((d) => ({ ...d, places: [...d.places, p] }))} />
      <GetAppModal open={getAppModalOpen} onClose={() => setGetAppModalOpen(false)} />
      <SupportModal open={supportModalOpen} onClose={() => setSupportModalOpen(false)} />
      <ManageHotelsModal open={manageHotelsOpen} onClose={() => setManageHotelsOpen(false)} />
      <LanguageModal open={languageModalOpen} onClose={() => setLanguageModalOpen(false)} />
      <HistoryModal open={historyModalOpen} onClose={() => setHistoryModalOpen(false)} />
      <TrashModal open={trashModalOpen} onClose={() => setTrashModalOpen(false)} />

      {/* 2. Wanderlog Top Bar (Matching Screenshot 1) */}
      <header className="z-30 flex h-14 shrink-0 items-center justify-between border-b border-navy/10 bg-white px-3 sm:px-6 shadow-xs">
        {/* Left: Wanderlog Icon, SAVED, Undo, Redo */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Link to="/trips" title="Back to all trips" className="flex items-center gap-2 text-[#ff5a5f] hover:opacity-85 transition">
            <svg className="h-6 w-6 shrink-0" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
            </svg>
            <span className="hidden sm:inline font-black tracking-tight text-sm text-[#ff5a5f]">wanderlog</span>
          </Link>

          <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded">
            SAVED
          </span>

          <div className="hidden sm:flex items-center gap-1 ml-1 text-navy/70">
            <button
              type="button"
              onClick={undo}
              disabled={!canUndo}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded hover:bg-navy/5 disabled:opacity-30 transition"
              title="Undo (Ctrl+Z)"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a5 5 0 0 1 5 5v2m-15-7l4-4m-4 4l4 4" /></svg>
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={!canRedo}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded hover:bg-navy/5 disabled:opacity-30 transition"
              title="Redo (Ctrl+Shift+Z)"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M21 10H11a5 5 0 0 0-5 5v2m15-7l-4-4m4 4l-4 4" /></svg>
              <span>Redo</span>
            </button>
          </div>
        </div>

        {/* Center: Dropdown "Trip plan ▾" View Selector */}
        <div className="flex items-center gap-2">
          <Dropdown
            align="left"
            trigger={
              <span className="inline-flex items-center gap-1.5 rounded-full border border-navy/15 bg-white px-3.5 py-1.5 text-xs font-bold text-navy hover:bg-navy/5 cursor-pointer shadow-xs">
                <span>📋 Trip plan</span>
                <span className="text-navy/50 text-[10px]">▾</span>
              </span>
            }
            items={[
              { label: "🗺️ Overview & Places", onSelect: () => changeTab("overview") },
              { label: "📅 Itinerary", onSelect: () => changeTab("itinerary") },
              { label: "🏨 Reservations", onSelect: () => changeTab("reservations") },
              { label: "💰 Budget & Expenses", onSelect: () => changeTab("budget") },
              { label: "📝 Notes & Tips", onSelect: () => changeTab("notes") },
              { label: "✅ Packing Checklist", onSelect: () => changeTab("checklist") },
            ]}
          />
          <PresenceBar you={currentUser.name} others={others} online={online} />
        </div>

        {/* Right: Share, Get app, and "..." More Menu */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setModal("share")}
            className="inline-flex items-center gap-1.5 rounded-full bg-black px-3.5 py-1.5 text-xs font-bold text-white hover:bg-neutral-800 transition shadow-sm"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 1 1 0-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 1 0 5.367-2.684 3 3 0 0 0-5.367 2.684zm0 9.316a3 3 0 1 0 5.368 2.684 3 3 0 0 0-5.368-2.684z" /></svg>
            <span>Share</span>
          </button>

          <button
            type="button"
            onClick={() => setGetAppModalOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-navy/20 bg-white px-3.5 py-1.5 text-xs font-bold text-navy hover:bg-navy/5 transition shadow-xs"
          >
            <svg className="w-3.5 h-3.5 text-navy/70" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="5" y="2" width="14" height="20" rx="2" ry="2" /><line x1="12" y1="18" x2="12.01" y2="18" /></svg>
            <span>Get app</span>
          </button>

          <Dropdown
            align="right"
            trigger={
              <span className="grid h-8 w-8 place-items-center rounded-full hover:bg-navy/5 text-navy/70 cursor-pointer" title="More options">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /><circle cx="5" cy="12" r="2" /></svg>
              </span>
            }
            items={[
              { label: "🪄 AI Assistant", onSelect: () => setAiModalOpen(true) },
              { label: "🏨 Manage hotels", onSelect: () => setManageHotelsOpen(true) },
              { label: "文A Language & currency", onSelect: () => setLanguageModalOpen(true) },
              { label: "🕒 History", onSelect: () => setHistoryModalOpen(true) },
              { label: "⚙️ Trip settings", onSelect: () => setModal("settings") },
              { label: "📱 Get mobile app", onSelect: () => setGetAppModalOpen(true) },
              { label: "🎧 Support & feedback", onSelect: () => setSupportModalOpen(true) },
              { label: "🗑️ Move to trash", danger: true, onSelect: handleDeleteTrip },
            ]}
          />
        </div>
      </header>

      {/* 3. Main Workspace: Sidebar + Middle Content + Right Map */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT COLLAPSIBLE SIDEBAR (Exact Match to Screenshot 1) */}
        {sidebarOpen ? (
          <aside className="hidden md:flex w-60 shrink-0 flex-col justify-between border-r border-navy/10 bg-white p-3 z-20 overflow-y-auto">
            <div className="space-y-4">
              {/* Gradient AI Assistant Button */}
              <button
                type="button"
                onClick={() => setAiModalOpen(true)}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff4d6d] via-[#a855f7] to-[#6366f1] px-4 py-2.5 text-xs font-bold text-white shadow-md hover:opacity-95 transition active:scale-[0.98]"
              >
                <span className="text-sm">🪄</span>
                <span>AI Assistant</span>
              </button>

              {/* Accordion: Overview */}
              <div>
                <button
                  type="button"
                  onClick={() => setOverviewAccordion(!overviewAccordion)}
                  className="w-full flex items-center justify-between rounded-lg bg-navy px-3 py-2 text-xs font-bold uppercase tracking-wider text-white shadow-xs"
                >
                  <span className="flex items-center gap-1.5">
                    <span>{overviewAccordion ? "▾" : "▸"}</span>
                    <span>Overview</span>
                  </span>
                </button>

                {overviewAccordion && (
                  <div className="mt-1 space-y-0.5 pl-3 border-l border-navy/10 ml-2 py-1">
                    <button
                      type="button"
                      onClick={() => { changeTab("overview"); scroller.current?.scrollTo({ top: 220, behavior: "smooth" }); }}
                      className={`w-full text-left px-2 py-1.5 text-xs font-semibold rounded-md transition ${tab === "overview" ? "text-[#ff5a5f] bg-[#ff5a5f]/10" : "text-navy/70 hover:bg-navy/5"}`}
                    >
                      Explore
                    </button>
                    <button
                      type="button"
                      onClick={() => changeTab("notes")}
                      className={`w-full text-left px-2 py-1.5 text-xs font-semibold rounded-md transition ${tab === "notes" ? "text-[#ff5a5f] bg-[#ff5a5f]/10" : "text-navy/70 hover:bg-navy/5"}`}
                    >
                      Notes
                    </button>
                    <button
                      type="button"
                      onClick={() => { changeTab("overview"); select(doc.places[0]?.id); }}
                      className="w-full text-left px-2 py-1.5 text-xs font-semibold text-navy/70 hover:bg-navy/5 rounded-md transition"
                    >
                      Places to visit
                    </button>
                    <button
                      type="button"
                      onClick={() => changeTab("reservations")}
                      className={`w-full text-left px-2 py-1.5 text-xs font-semibold rounded-md transition ${tab === "reservations" ? "text-[#ff5a5f] bg-[#ff5a5f]/10" : "text-navy/70 hover:bg-navy/5"}`}
                    >
                      Reservations
                    </button>
                  </div>
                )}
              </div>

              {/* Accordion: Itinerary */}
              <div>
                <button
                  type="button"
                  onClick={() => setItineraryAccordion(!itineraryAccordion)}
                  className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-xs font-bold uppercase tracking-wider text-navy/75 hover:bg-navy/5 transition"
                >
                  <span className="flex items-center gap-1.5">
                    <span>{itineraryAccordion ? "▾" : "▸"}</span>
                    <span>Itinerary</span>
                  </span>
                  <span className="text-[10px] text-navy/50">{daysList.length} days</span>
                </button>

                {itineraryAccordion && (
                  <div className="mt-1 space-y-0.5 pl-3 border-l border-navy/10 ml-2 py-1">
                    {daysList.map((d) => (
                      <button
                        key={d.dayNum}
                        type="button"
                        onClick={() => {
                          changeTab("itinerary");
                          requestAnimationFrame(() => {
                            document.getElementById(`day-${d.dayNum}`)?.scrollIntoView({ behavior: "smooth" });
                          });
                        }}
                        className="w-full text-left px-2 py-1.5 text-xs font-semibold text-navy/70 hover:text-navy hover:bg-navy/5 rounded-md transition flex items-center justify-between"
                      >
                        <span>{d.label}</span>
                        <span className="text-[10px] text-navy/40">Day {d.dayNum}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Sidebar Bottom: Support and Collapse */}
            <div className="border-t border-navy/10 pt-3 space-y-1">
              <button
                type="button"
                onClick={() => setSupportModalOpen(true)}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-navy/70 hover:text-navy hover:bg-navy/5 rounded-lg transition"
              >
                <span>🎧</span>
                <span>Support</span>
              </button>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-navy/50 hover:text-navy hover:bg-navy/5 rounded-lg transition"
              >
                <span>«</span>
                <span>Hide sidebar</span>
              </button>
            </div>
          </aside>
        ) : (
          /* Sidebar Collapsed Button */
          <div className="hidden md:block absolute left-2 top-2 z-20">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white border border-navy/15 px-3 py-1.5 text-xs font-bold text-navy shadow-md hover:bg-navy/5 transition"
              title="Show sidebar"
            >
              <span>»</span>
              <span>Show sidebar</span>
            </button>
          </div>
        )}

        {/* MIDDLE PANE: Cover Photo, Floating Title Card, Explore Carousel, Places (Matching Screenshot 1) */}
        <div ref={scroller} className={`min-h-0 flex-1 overflow-y-auto ${mobile === "map" ? "hidden" : "block"} lg:w-[48%] lg:flex-none`}>
          {/* Cover Header */}
          <header className="relative">
            <div className="relative h-48 sm:h-64 w-full overflow-hidden bg-navy-900">
              <img
                src={unsplash(trip.photo, 1400)}
                alt={trip.title}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/20" />
              
              <div className="absolute right-4 top-4 flex items-center gap-2">
                <EditingPill editing={editing} />
                <button
                  type="button"
                  onClick={() => setModal("cover")}
                  className="grid h-9 w-9 place-items-center rounded-full bg-black/50 text-white backdrop-blur hover:bg-black/70 transition shadow-sm"
                  title="Change cover photo"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                </button>
              </div>
            </div>

            {/* Overlapping Floating White Card (Exact Wanderlog Screenshot 1) */}
            <div className="relative z-10 mx-4 sm:mx-6 -mt-16 sm:-mt-20 rounded-2xl sm:rounded-3xl bg-white p-5 sm:p-6 shadow-xl border border-navy/5 transition">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <input
                    aria-label="Trip title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    onBlur={commitTitle}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                      if (e.key === "Escape") { setTitle(trip.title); e.currentTarget.blur(); }
                    }}
                    className="w-full text-2xl sm:text-3xl font-extrabold text-navy outline-none bg-transparent hover:bg-navy/5 focus:bg-navy/5 rounded px-1 transition"
                  />
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => { setDates(trip.dates); setModal("dates"); }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-navy/5 hover:bg-navy/10 px-3 py-1.5 text-xs font-semibold text-navy/70 transition"
                    >
                      <CalendarIcon size={14} />
                      <span>{trip.dates || "11/4 - 11/11"}</span>
                    </button>
                  </div>
                </div>

                {/* Floating Card Right Actions: "T" Note button & "👤+" Invite button */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowDescInput(!showDescInput)}
                    className="grid h-9 w-9 place-items-center rounded-full bg-navy/5 text-xs font-bold text-navy hover:bg-navy/10 transition"
                    title="Add description or notes"
                  >
                    T
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal("invite")}
                    className="grid h-9 w-9 place-items-center rounded-full bg-navy/5 text-xs font-bold text-navy hover:bg-navy/10 transition"
                    title="Invite collaborators"
                  >
                    <svg className="w-4 h-4 text-navy/80" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>
                  </button>
                </div>
              </div>

              {showDescInput && (
                <div className="mt-3 pt-3 border-t border-navy/10 animate-in fade-in">
                  <textarea
                    rows={2}
                    placeholder="Add general description notes for this trip…"
                    defaultValue={doc.overview}
                    onBlur={(e) => set((d) => ({ ...d, overview: e.target.value }))}
                    className="w-full rounded-xl border border-navy/10 p-2.5 text-xs text-navy outline-none focus:border-ocean-500"
                  />
                </div>
              )}
            </div>
          </header>

          {/* EXPLORE SECTION (Exact Match to Screenshot 1) */}
          <section className="px-4 sm:px-6 pt-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-extrabold text-navy flex items-center gap-1.5 cursor-pointer" onClick={() => setBrowseAllModalOpen(true)}>
                <span>▾ Explore</span>
              </h3>
              <button
                type="button"
                onClick={() => setBrowseAllModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#ff5a5f] hover:bg-[#e0484d] px-4 py-1.5 text-xs font-bold text-white shadow-sm transition active:scale-95"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                <span>Browse all</span>
              </button>
            </div>

            {/* Horizontal Scrollable Carousel */}
            {(() => {
              const destData = getDestinationData(trip.destination, trip.title);
              const destCity = destData.cityName;
              const attractionImg = destData.attractions[0]?.photo || "photo-1507525428034-b723cf961d3e";
              const restaurantImg = destData.restaurants[0]?.photo || "photo-1555396273-367ea4eb4db5";
              const hotelImg = destData.hotels[0]?.photo || "photo-1566073771259-6a8506099945";

              return (
                <div className="relative group">
                  <div
                    ref={carouselRef}
                    className="flex gap-3.5 overflow-x-auto pb-3 pt-1 scrollbar-none snap-x snap-mandatory"
                  >
                    {/* Card 1: Best Attractions */}
                    <div
                      onClick={() => setAttractionsModalOpen(true)}
                      className="w-60 sm:w-64 shrink-0 rounded-2xl bg-white border border-navy/10 overflow-hidden shadow-xs hover:shadow-card transition cursor-pointer snap-start flex flex-col"
                    >
                      <div className="h-32 w-full overflow-hidden bg-navy/5 relative">
                        <img
                          src={unsplash(attractionImg, 500)}
                          alt={`Best attractions in ${destCity}`}
                          className="h-full w-full object-cover transition duration-500 hover:scale-105"
                        />
                      </div>
                      <div className="p-3.5 flex-1 flex flex-col justify-between">
                        <div>
                          <h4 className="text-xs font-extrabold text-navy">Best attractions in {destCity}</h4>
                          <p className="text-[11px] text-navy/50 mt-1">Most often-seen on the web</p>
                        </div>
                        <div className="mt-3 flex items-center gap-1.5 text-[10px] font-bold text-[#ff5a5f]">
                          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>
                          <span>Wanderlog</span>
                        </div>
                      </div>
                    </div>

                    {/* Card 2: Best Restaurants */}
                    <div
                      onClick={() => setRestaurantsModalOpen(true)}
                      className="w-60 sm:w-64 shrink-0 rounded-2xl bg-white border border-navy/10 overflow-hidden shadow-xs hover:shadow-card transition cursor-pointer snap-start flex flex-col"
                    >
                      <div className="h-32 w-full overflow-hidden bg-navy/5 relative">
                        <img
                          src={unsplash(restaurantImg, 500)}
                          alt={`Best restaurants in ${destCity}`}
                          className="h-full w-full object-cover transition duration-500 hover:scale-105"
                        />
                      </div>
                      <div className="p-3.5 flex-1 flex flex-col justify-between">
                        <div>
                          <h4 className="text-xs font-extrabold text-navy">Best restaurants in {destCity}</h4>
                          <p className="text-[11px] text-navy/50 mt-1">Most often-seen on the web</p>
                        </div>
                        <div className="mt-3 flex items-center gap-1.5 text-[10px] font-bold text-[#ff5a5f]">
                          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>
                          <span>Wanderlog</span>
                        </div>
                      </div>
                    </div>

                    {/* Card 3: Transparent Hotels */}
                    <div
                      onClick={() => setHotelsModalOpen(true)}
                      className="w-60 sm:w-64 shrink-0 rounded-2xl bg-white border border-navy/10 overflow-hidden shadow-xs hover:shadow-card transition cursor-pointer snap-start flex flex-col"
                    >
                      <div className="h-32 w-full overflow-hidden bg-navy/5 relative">
                        <img
                          src={unsplash(hotelImg, 500)}
                          alt={`Search hotels in ${destCity}`}
                          className="h-full w-full object-cover transition duration-500 hover:scale-105"
                        />
                      </div>
                      <div className="p-3.5 flex-1 flex flex-col justify-between">
                        <div>
                          <h4 className="text-xs font-extrabold text-navy">Search hotels in {destCity}</h4>
                          <p className="text-[11px] text-navy/50 mt-1">Unlike most sites, we don't sort based on commissions</p>
                        </div>
                        <div className="mt-3 flex items-center gap-1.5 text-[10px] font-bold text-[#ff5a5f]">
                          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>
                          <span>Wanderlog</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Scroll Arrow Button */}
                  <button
                    type="button"
                    onClick={() => scrollCarousel(260)}
                    className="absolute -right-2 top-1/2 -translate-y-1/2 grid h-8 w-8 place-items-center rounded-full bg-white shadow-pop text-navy/70 hover:text-navy hover:scale-105 transition"
                    title="Scroll next"
                  >
                    ›
                  </button>
                </div>
              );
            })()}
          </section>

          {/* Sticky Tab Navigator */}
          <div className="sticky top-0 z-20 border-b border-navy/10 bg-surface/95 px-4 sm:px-6 backdrop-blur mt-4">
            <Tabs items={tabItems} value={tab} onChange={changeTab} />
          </div>

          {/* Tab Pane Body */}
          <main className="px-4 py-6 pb-28 sm:px-6 lg:pb-10">{pane}</main>
        </div>

        {/* RIGHT PANE: Interactive Google Leaflet Map (Matching Screenshot 1) */}
        <aside aria-label="Map" className={`relative z-0 min-h-0 flex-1 p-0 lg:block lg:w-[52%] lg:flex-none ${mobile === "list" ? "hidden" : ""}`}>
          <MapPanel
            destination={trip.destination}
            places={doc.places}
            nearby={nearby}
            selectedId={selectedId}
            hoverId={hoverId}
            onSelect={select}
            onSearchArea={searchArea}
            searching={searching}
            onAddNearby={(n) => {
              addPlace(n.name, { x: n.x, y: n.y, lat: n.lat, lng: n.lng }, "Suggestion");
              setNearby((l) => l.filter((x) => x.id !== n.id));
              show({ title: `Added ${n.name}` });
            }}
          />
        </aside>

        {/* Mobile View Toggle */}
        <button
          type="button"
          onClick={() => setMobile(mobile === "list" ? "map" : "list")}
          className="fixed bottom-6 left-1/2 z-30 -translate-x-1/2 rounded-full bg-navy px-6 py-3 text-sm font-bold text-white shadow-pop lg:hidden"
        >
          {mobile === "list" ? "Show map" : "Show list"}
        </button>
      </div>

      {/* Share & Invite Modals */}
      {(modal === "share" || modal === "invite") && (
        <ShareModal
          share={share}
          setShare={setShare}
          tripId={trip.id}
          tripTitle={trip.title}
          focusInvite={modal === "invite"}
          onClose={() => setModal(null)}
        />
      )}

      {/* Trip Settings Modal */}
      <Modal
        open={modal === "settings"}
        onClose={() => setModal(null)}
        title="Trip settings"
        footer={<Button onClick={() => setModal(null)}>Done</Button>}
      >
        <div className="space-y-5">
          <Select
            label="Currency"
            value={doc.currency ?? "USD"}
            onChange={(e) => set((d) => ({ ...d, currency: e.target.value }))}
            options={["USD", "BDT", "EUR", "GBP", "JPY", "CAD", "AUD"].map((c) => ({ value: c, label: c }))}
          />
          <Toggle checked={comments} onChange={setComments} label="Allow comments" description="Travelers can comment on places." />
          <Toggle checked={notify} onChange={setNotify} label="Email me about changes" />
          <div className="pt-2 border-t border-navy/10">
            <Button variant="secondary" className="!bg-red-50 !text-red-700 !border-red-200 hover:!bg-red-100" size="sm" onClick={() => { setModal(null); handleDeleteTrip(); }}>
              Move trip to trash
            </Button>
          </div>
        </div>
      </Modal>

      {/* Trip Dates Modal */}
      <Modal
        open={modal === "dates"}
        onClose={() => setModal(null)}
        title="Trip dates"
        footer={
          <>
            <Button variant="ghost" onClick={() => setModal(null)}>Cancel</Button>
            <Button onClick={() => { updateTrip({ dates: dates.trim() }); setModal(null); }}>Save</Button>
          </>
        }
      >
        <Input label="Dates" placeholder="e.g. Nov 4 – 11" value={dates} onChange={(e) => setDates(e.target.value)} />
      </Modal>

      {/* Cover Photo Picker Modal */}
      <Modal
        open={modal === "cover"}
        onClose={() => setModal(null)}
        title="Choose cover photo"
        size="md"
        footer={<Button onClick={() => setModal(null)}>Done</Button>}
      >
        <div className="space-y-4">
          <p className="text-xs text-navy/60">Select a high-resolution cover photo for your trip:</p>
          <div className="grid grid-cols-2 gap-3 max-h-[360px] overflow-y-auto">
            {[
              "photo-1507525428034-b723cf961d3e", // Cox's Bazar beach
              "photo-1510414842594-a61c69b5ae57", // Inani coral beach
              "photo-1469854523086-cc02fe5d8800", // Marine drive coast
              "photo-1549483249-f0b359d1e289", // London
              "photo-1493976040374-85c8e12f0c0e", // Kyoto
              "photo-1585944285854-d06c019aaca3", // Paris
            ].map((photoId) => (
              <div
                key={photoId}
                onClick={() => {
                  updateTrip({ photo: photoId });
                  setModal(null);
                  show({ title: "Cover photo updated!" });
                }}
                className="group relative aspect-[16/9] rounded-xl overflow-hidden cursor-pointer border-2 border-transparent hover:border-[#ff5a5f] transition shadow-xs"
              >
                <img src={unsplash(photoId, 400)} alt="" className="h-full w-full object-cover transition group-hover:scale-105" />
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </div>
    </EditingProvider>
    </CommentsProvider>
  );
}

export default function TripPlanner() {
  const { id } = useParams();
  const { user } = useAuth();
  const userId = user?.id;

  const [trip, setTrip] = useState<Trip | null>(() => {
    if (!id) return null;
    const all = loadTrips(userId);
    return all.find((t) => t.id === id) ?? null;
  });
  const [loading, setLoading] = useState(!trip);

  useEffect(() => {
    if (!id) return;
    const all = loadTrips(userId);
    const local = all.find((t) => t.id === id);
    if (local) {
      setTrip(local);
      setLoading(false);
      recordHistory(
        {
          tripId: local.id,
          title: local.title,
          destination: local.destination,
          action: "Viewed trip & itinerary",
        },
        userId
      );
      return;
    }

    // Dynamic fallback so clicking ANY trip ID ALWAYS loads properly and never shows a blank/missing screen
    const lowId = id.toLowerCase();
    const isCox = lowId.includes("cox");
    const isRome = lowId.includes("rome") || lowId.includes("roma");
    const isParis = lowId.includes("paris");
    const isLondon = lowId.includes("london");
    const isKyoto = lowId.includes("kyoto");
    const isTokyo = lowId.includes("tokyo");
    const isNy = lowId.includes("new-york") || lowId.includes("nyc");

    const cleanTitle = id.replace(/^(trip-?)+/i, "").replace(/[-_]/g, " ").trim();
    const displayCity = isCox
      ? "Cox's Bazar"
      : isRome
      ? "Rome"
      : isParis
      ? "Paris"
      : isLondon
      ? "London"
      : isKyoto
      ? "Kyoto"
      : isTokyo
      ? "Tokyo"
      : isNy
      ? "New York"
      : cleanTitle ? cleanTitle.replace(/\b\w/g, (c) => c.toUpperCase()) : "Rome";

    const fallbackTitle = `Trip to ${displayCity}`;
    const fallbackDest = isCox
      ? "Cox's Bazar, Bangladesh"
      : isRome
      ? "Rome, Italy"
      : isParis
      ? "Paris, France"
      : isLondon
      ? "London, United Kingdom"
      : isKyoto
      ? "Kyoto, Japan"
      : isTokyo
      ? "Tokyo, Japan"
      : isNy
      ? "New York, USA"
      : `${displayCity}`;

    const fallbackPhoto = isRome
      ? "photo-1552832230-c0197dd311b5"
      : isParis
      ? "photo-1502602898657-3e91760cbb34"
      : isLondon
      ? "photo-1513635269975-59663e0ac1ad"
      : isKyoto
      ? "photo-1493976040374-85c8e12f0c0e"
      : isTokyo
      ? "photo-1503899036084-c55cdd92da26"
      : isNy
      ? "photo-1496442226666-8d4d0e62e6e9"
      : isCox
      ? "photo-1507525428034-b723cf961d3e"
      : "photo-1469854523086-cc02fe5d8800";

    const newTrip: Trip = {
      id,
      userId,
      title: fallbackTitle,
      destination: fallbackDest,
      dates: "Nov 4 – 11",
      start: "2026-11-04",
      places: "6 places",
      photo: fallbackPhoto,
      status: "upcoming",
      collaborators: [user?.name || "Traveler"],
    };
    saveTrip(newTrip, userId);
    setTrip(newTrip);
    setLoading(false);
    recordHistory(
      {
        tripId: newTrip.id,
        title: newTrip.title,
        destination: newTrip.destination,
        action: "Viewed trip & itinerary",
      },
      userId
    );
  }, [id, userId]);

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center bg-surface p-6 text-navy">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#ff5a5f] border-t-transparent" />
          <p className="text-xs font-semibold text-navy/60">Opening your trip…</p>
        </div>
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="grid min-h-dvh place-items-center bg-surface p-6 text-navy">
        <EmptyState title="We couldn't find that trip" description="It may have been moved to trash." action={<Button href="#/trips">Back to trips</Button>} />
      </div>
    );
  }

  return <ToastProvider><Planner key={trip.id} initial={trip} /></ToastProvider>;
}

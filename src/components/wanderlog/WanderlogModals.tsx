import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Input, Modal, Select, useToast } from "../ui";
import {
  getHistory,
  clearHistory,
  getTrash,
  restoreFromTrash,
  deletePermanently,
  emptyTrash,
  getManagedHotels,
  addManagedHotel,
  deleteManagedHotel,
  getLocalePreferences,
  setLocalePreferences,
  type HistoryItem,
  type TrashItem,
  type ManagedHotel,
  type LocalePrefs,
} from "../../services/wanderlogStore";

// ==========================================
// 1. MANAGE HOTELS MODAL
// ==========================================
export function ManageHotelsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [hotels, setHotels] = useState<ManagedHotel[]>([]);
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  // Form state
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [price, setPrice] = useState("120");

  const reload = () => {
    setHotels(getManagedHotels());
  };

  useEffect(() => {
    if (open) {
      reload();
      setShowAdd(false);
      setSearch("");
    }
  }, [open]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !city.trim()) {
      toast.show({ title: "Missing fields", description: "Please enter hotel name and city.", tone: "error" });
      return;
    }

    addManagedHotel({
      name: name.trim(),
      city: city.trim(),
      checkIn: checkIn || new Date().toISOString().slice(0, 10),
      checkOut: checkOut || new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10),
      confirmation: confirmation.trim() || `RES-${Math.floor(10000 + Math.random() * 90000)}`,
      price: parseFloat(price) || 120,
      status: "confirmed",
    });

    toast.show({ title: "Hotel added", description: `Added ${name} to your bookings.`, tone: "success" });
    setName("");
    setCity("");
    setCheckIn("");
    setCheckOut("");
    setConfirmation("");
    setShowAdd(false);
    reload();
  };

  const handleDelete = (id: string, hotelName: string) => {
    deleteManagedHotel(id);
    toast.show({ title: "Booking removed", description: `Removed ${hotelName}.`, tone: "info" });
    reload();
  };

  const filtered = hotels.filter(
    (h) => h.name.toLowerCase().includes(search.toLowerCase()) || h.city.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Manage Hotels & Accommodations"
      size="lg"
      footer={
        <div className="flex w-full items-center justify-between">
          <Button
            variant="ghost"
            onClick={() => {
              onClose();
              navigate("/hotels");
            }}
          >
            Explore & book more hotels →
          </Button>
          <Button onClick={onClose}>Done</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <Input
            placeholder="Filter by hotel or city…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1"
          />
          <Button
            variant={showAdd ? "ghost" : "primary"}
            onClick={() => setShowAdd(!showAdd)}
          >
            {showAdd ? "Cancel" : "+ Add hotel"}
          </Button>
        </div>

        {/* Add Hotel Form */}
        {showAdd && (
          <form onSubmit={handleAdd} className="space-y-3 rounded-2xl bg-[#f8fafd] p-4 border border-navy/10">
            <h4 className="text-xs font-bold uppercase tracking-wider text-navy">Add Hotel Reservation</h4>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Hotel name" placeholder="e.g. Sayeman Beach Resort" value={name} onChange={(e) => setName(e.target.value)} required />
              <Input label="City / Destination" placeholder="e.g. Cox's Bazar" value={city} onChange={(e) => setCity(e.target.value)} required />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Input label="Check-in" type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
              <Input label="Check-out" type="date" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
              <Input label="Price/night ($)" type="number" value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
            <Input label="Confirmation code (optional)" placeholder="e.g. SAYE-88219" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />
            <div className="flex justify-end pt-1">
              <Button type="submit">Save hotel booking</Button>
            </div>
          </form>
        )}

        {/* Hotel Cards List */}
        <div className="max-h-[380px] overflow-y-auto space-y-2.5 pr-1">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-navy/50">
              No hotels found. Add your first hotel booking above or browse hotels.
            </div>
          ) : (
            filtered.map((h) => (
              <div key={h.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy/10 bg-white p-3.5 shadow-sm hover:shadow-card transition">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ocean-100 text-ocean-700 font-bold">
                    🏨
                  </div>
                  <div>
                    <h5 className="text-sm font-bold text-navy">{h.name}</h5>
                    <p className="text-xs text-navy/60">
                      📍 {h.city} · 📅 {h.checkIn} to {h.checkOut}
                    </p>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-navy/50">
                      <span className="font-mono bg-navy/5 px-1.5 py-0.5 rounded text-navy/70">Conf: {h.confirmation}</span>
                      <span>·</span>
                      <span className="font-semibold text-emerald-700">${h.price}/night</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-emerald-50 text-emerald-700 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                    {h.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(h.id, h.name)}
                    className="p-1.5 text-navy/40 hover:text-red-600 transition"
                    title="Remove reservation"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
}

// ==========================================
// 2. LANGUAGE & PREFERENCES MODAL
// ==========================================
export function LanguageModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [prefs, setPrefs] = useState<LocalePrefs>(getLocalePreferences());

  useEffect(() => {
    if (open) {
      setPrefs(getLocalePreferences());
    }
  }, [open]);

  const handleSave = () => {
    setLocalePreferences(prefs);
    toast.show({
      title: "Preferences Saved",
      description: `Language set to ${prefs.language.toUpperCase()} (${prefs.currency}).`,
      tone: "success",
    });
    onClose();
  };

  const languages = [
    { value: "en", label: "English (US)" },
    { value: "en-gb", label: "English (UK)" },
    { value: "es", label: "Español (Spanish)" },
    { value: "fr", label: "Français (French)" },
    { value: "de", label: "Deutsch (German)" },
    { value: "it", label: "Italiano (Italian)" },
    { value: "ja", label: "日本語 (Japanese)" },
    { value: "bn", label: "বাংলা (Bengali)" },
  ];

  const currencies = [
    { value: "USD", label: "USD ($) - US Dollar" },
    { value: "EUR", label: "EUR (€) - Euro" },
    { value: "GBP", label: "GBP (£) - British Pound" },
    { value: "JPY", label: "JPY (¥) - Japanese Yen" },
    { value: "BDT", label: "BDT (৳) - Bangladeshi Taka" },
    { value: "CAD", label: "CAD ($) - Canadian Dollar" },
    { value: "AUD", label: "AUD ($) - Australian Dollar" },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Language & Regional Settings"
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave}>Save changes</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Select
          label="Display Language"
          value={prefs.language}
          onChange={(e) => setPrefs({ ...prefs, language: e.target.value })}
          options={languages}
        />

        <Select
          label="Preferred Currency"
          value={prefs.currency}
          onChange={(e) => setPrefs({ ...prefs, currency: e.target.value })}
          options={currencies}
        />

        <div className="grid gap-3 sm:grid-cols-2 pt-2">
          <Select
            label="Distance Units"
            value={prefs.distanceUnit}
            onChange={(e) => setPrefs({ ...prefs, distanceUnit: e.target.value as "km" | "mi" })}
            options={[
              { value: "km", label: "Kilometers (km)" },
              { value: "mi", label: "Miles (mi)" },
            ]}
          />
          <Select
            label="Temperature"
            value={prefs.temperatureUnit}
            onChange={(e) => setPrefs({ ...prefs, temperatureUnit: e.target.value as "c" | "f" })}
            options={[
              { value: "c", label: "Celsius (°C)" },
              { value: "f", label: "Fahrenheit (°F)" },
            ]}
          />
        </div>
      </div>
    </Modal>
  );
}

// ==========================================
// 3. HISTORY MODAL
// ==========================================
export function HistoryModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [items, setItems] = useState<HistoryItem[]>([]);

  useEffect(() => {
    if (open) setItems(getHistory());
  }, [open]);

  const handleClear = () => {
    clearHistory();
    setItems([]);
    toast.show({ title: "History cleared", description: "Your browsing log was reset.", tone: "info" });
  };

  const timeAgo = (ts: number) => {
    const s = Math.floor((Date.now() - ts) / 1000);
    if (s < 60) return "Just now";
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    return `${Math.floor(s / 86400)}d ago`;
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Trip & Activity History"
      size="md"
      footer={
        <div className="flex w-full items-center justify-between">
          <button
            type="button"
            onClick={handleClear}
            disabled={items.length === 0}
            className="text-xs text-red-600 hover:underline disabled:opacity-40"
          >
            Clear history
          </button>
          <Button onClick={onClose}>Close</Button>
        </div>
      }
    >
      <div className="max-h-[400px] overflow-y-auto space-y-2 pr-1">
        {items.length === 0 ? (
          <div className="p-8 text-center text-xs text-navy/50">
            No history yet. As you view and plan trips, your activity will show here.
          </div>
        ) : (
          items.map((it) => (
            <div
              key={it.id}
              onClick={() => {
                onClose();
                navigate(`/trip/${it.tripId}`);
              }}
              className="flex items-center justify-between gap-3 p-3 rounded-xl border border-navy/10 bg-white hover:bg-navy/[0.02] cursor-pointer transition shadow-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-navy truncate hover:underline">{it.title}</span>
                  <span className="text-[10px] text-navy/50 shrink-0">📍 {it.destination}</span>
                </div>
                <p className="text-xs text-navy/60 mt-0.5">{it.action}</p>
              </div>
              <span className="text-[11px] font-semibold text-navy/40 shrink-0">{timeAgo(it.timestamp)}</span>
            </div>
          ))
        )}
      </div>
    </Modal>
  );
}

// ==========================================
// 4. TRASH MODAL
// ==========================================
export function TrashModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [trash, setTrash] = useState<TrashItem[]>([]);

  const reload = () => setTrash(getTrash());

  useEffect(() => {
    if (open) reload();
  }, [open]);

  const handleRestore = (id: string, title: string) => {
    const restored = restoreFromTrash(id);
    if (restored) {
      toast.show({
        title: "Trip Restored",
        description: `“${title}” is back in your active trips!`,
        tone: "success",
      });
      reload();
    }
  };

  const handleDeletePermanent = (id: string) => {
    deletePermanently(id);
    toast.show({ title: "Deleted", description: "Trip deleted permanently.", tone: "info" });
    reload();
  };

  const handleEmptyTrash = () => {
    emptyTrash();
    toast.show({ title: "Trash Emptied", description: "All deleted trips removed permanently.", tone: "info" });
    reload();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Trash (Deleted Trips)"
      size="md"
      footer={
        <div className="flex w-full items-center justify-between">
          <button
            type="button"
            onClick={handleEmptyTrash}
            disabled={trash.length === 0}
            className="text-xs text-red-600 hover:underline disabled:opacity-40"
          >
            Empty trash
          </button>
          <Button onClick={onClose}>Done</Button>
        </div>
      }
    >
      <div className="max-h-[400px] overflow-y-auto space-y-2.5 pr-1">
        {trash.length === 0 ? (
          <div className="p-8 text-center text-xs text-navy/50">
            🗑️ Trash is empty. Deleted trips will be held here until permanently removed.
          </div>
        ) : (
          trash.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-navy/10 bg-white shadow-xs"
            >
              <div className="min-w-0 flex-1">
                <h5 className="font-bold text-sm text-navy truncate">{t.title}</h5>
                <p className="text-xs text-navy/60">{t.destination} · {t.dates}</p>
              </div>

              <div className="flex items-center gap-2">
                <Button size="sm" variant="secondary" onClick={() => handleRestore(t.id, t.title)}>
                  Restore
                </Button>
                <button
                  type="button"
                  onClick={() => handleDeletePermanent(t.id)}
                  className="p-1.5 text-xs text-red-600 hover:text-red-800"
                  title="Delete permanently"
                >
                  ✕
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </Modal>
  );
}

import { useState } from "react";
import { Button, Modal, useToast } from "../ui";
import type { Place } from "../../pages/planner/seed";
import { uid } from "../../pages/planner/seed";
import { resolveLocation } from "../../data/geo";
import { aiAssistApi, type AiSuggestion } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { buildBasicGuide } from "../../services/tripAssistant";

interface AiAssistantModalProps {
  open: boolean;
  onClose: () => void;
  tripId: string;
  destination: string;
  existingPlaces?: { name: string; category?: string }[];
  onAddPlaces: (places: Place[]) => void;
}

export function AiAssistantModal({
  open,
  onClose,
  tripId,
  destination,
  existingPlaces,
  onAddPlaces,
}: AiAssistantModalProps) {
  const toast = useToast();
  const { ensureBackendAuth } = useAuth();
  const [prompt, setPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [response, setResponse] = useState<string | null>(null);
  const [suggestedPlaces, setSuggestedPlaces] = useState<AiSuggestion[]>([]);
  const [basicGuide, setBasicGuide] = useState(false);

  const cityName = (destination || "your destination").split(",")[0].trim() || "your destination";

  const handleGenerate = async (customPrompt?: string) => {
    if (generating) return;
    const text = (customPrompt ?? prompt).trim();
    if (!text) return;

    setGenerating(true);
    setAuthRequired(false);
    setResponse(null);
    setSuggestedPlaces([]);
    setBasicGuide(false);

    const fallbackContext = {
      destination: destination || cityName,
      existingPlaces,
    };

    try {
      let result;
      try {
        result = await aiAssistApi.assist(tripId, text, fallbackContext);
      } catch (firstErr) {
        if ((firstErr as { status?: number })?.status === 401) {
          localStorage.removeItem("tp_auth_token");
          const synced = await ensureBackendAuth();
          if (synced) {
            result = await aiAssistApi.assist(tripId, text, fallbackContext);
          } else {
            throw firstErr;
          }
        } else {
          throw firstErr;
        }
      }
      setResponse(result.message);
      setSuggestedPlaces(result.suggestions);
    } catch (err) {
      console.warn("AI server unavailable, building a basic guide instead.", err);
      if ((err as { status?: number })?.status === 401) setAuthRequired(true);
      try {
        const guide = await buildBasicGuide(text, destination || cityName, existingPlaces);
        setResponse(guide.message);
        setSuggestedPlaces(guide.suggestions);
        setBasicGuide(true);
      } catch (guideErr) {
        console.warn("Basic guide unavailable.", guideErr);
        toast.show({
          title: "AI Assistant unavailable",
          description: "Couldn't reach the AI server or the map service. Check your connection and try again.",
          tone: "error",
        });
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleAddAll = () => {
    const newPlaces: Place[] = suggestedPlaces.map((sp) => {
      const [lat, lng] = sp.lat !== undefined && sp.lng !== undefined ? [sp.lat, sp.lng] : resolveLocation(sp.name, destination);
      return {
        id: uid(),
        name: sp.name,
        category: sp.category,
        rating: sp.rating,
        note: sp.note,
        x: 50,
        y: 50,
        lat,
        lng,
      };
    });

    onAddPlaces(newPlaces);
    toast.show({
      title: "Places Added!",
      description: `Added ${newPlaces.length} ${basicGuide ? "suggested" : "AI-recommended"} places to your trip.`,
      tone: "success",
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="🪄 Wanderlog AI Assistant"
      size="lg"
      footer={
        <div className="flex w-full items-center justify-between">
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
          {suggestedPlaces.length > 0 && (
            <Button onClick={handleAddAll} className="bg-gradient-to-r from-rose-500 to-purple-600 text-white border-0 shadow-md">
              + Add all {suggestedPlaces.length} places to trip
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        {/* Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-rose-500/10 via-purple-500/10 to-indigo-500/10 p-4 border border-purple-200/50">
          <h4 className="text-sm font-bold text-navy flex items-center gap-2">
            <span>✨</span> Intelligent Itinerary & Place Finder
          </h4>
          <p className="mt-1 text-xs text-navy/70">
            Ask AI to generate a day-by-day plan, recommend food spots, or curate must-see sights in {cityName}.
          </p>
        </div>

        {/* Quick prompt chips */}
        <div className="flex flex-wrap gap-2">
          {[
            `Plan 3-day itinerary for ${cityName}`,
            `Best food & dining spots in ${cityName}`,
            `Top sights & scenic viewpoints in ${cityName}`,
            `Packing checklist for ${cityName}`,
          ].map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              disabled={generating}
              onClick={() => {
                setPrompt(suggestion);
                handleGenerate(suggestion);
              }}
              className="rounded-full bg-navy/5 px-3 py-1.5 text-xs font-semibold text-navy/80 hover:bg-navy/10 hover:text-navy disabled:opacity-50 transition"
            >
              🪄 {suggestion}
            </button>
          ))}
        </div>

        {/* Input box */}
        <div className="flex gap-2">
          <input
            type="text"
            placeholder={`Ask AI anything about ${cityName}…`}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleGenerate();
            }}
            className="flex-1 rounded-xl border border-navy/20 px-3.5 py-2.5 text-xs outline-none focus:border-purple-500"
          />
          <Button
            onClick={() => handleGenerate()}
            disabled={generating || !prompt.trim()}
            className="bg-gradient-to-r from-rose-500 to-purple-600 text-white border-0"
          >
            {generating ? "Thinking…" : "Ask AI"}
          </Button>
        </div>

        {/* Response */}
        {authRequired && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <span>Your current session isn&apos;t authenticated with the backend server yet.</span>
            <a href="#/login" onClick={onClose} className="shrink-0 font-bold underline hover:text-amber-700">
              Sign in again →
            </a>
          </div>
        )}

        {generating && (
          <div className="flex items-center justify-center p-8 text-center text-xs text-purple-700 font-semibold animate-pulse">
            <span className="mr-2">🪄</span> Exploring the best of {cityName}…
          </div>
        )}

        {response && (
          <div className="space-y-3 rounded-2xl bg-[#fafbfe] p-4 border border-navy/10 animate-in fade-in">
            {basicGuide && (
              <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900">
                Basic guide from map data, not AI. The AI server couldn&apos;t be reached.
              </p>
            )}
            <div className="text-xs whitespace-pre-line text-navy/80 leading-relaxed font-medium">
              {response}
            </div>

            {suggestedPlaces.length > 0 && (
              <div className="mt-4 pt-3 border-t border-navy/10">
                <p className="text-xs font-bold text-navy uppercase tracking-wider mb-2.5">
                  Suggested Highlights ({suggestedPlaces.length}):
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {suggestedPlaces.map((sp) => (
                    <div
                      key={sp.name}
                      className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-white border border-navy/10 shadow-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-bold text-xs text-navy block truncate">{sp.name}</span>
                        <span className="text-[10px] text-ocean-700 font-semibold">{sp.category}{sp.rating !== undefined && ` · ★ ${sp.rating}`}</span>
                        <p className="text-[11px] text-navy/60 line-clamp-1 mt-0.5">{sp.note}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

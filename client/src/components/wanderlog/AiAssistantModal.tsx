import { useState } from "react";
import { Button, Modal, useToast } from "../ui";
import type { Place } from "../../pages/planner/seed";
import { uid } from "../../pages/planner/seed";
import { resolveLocation } from "../../data/geo";
import { getDestinationData } from "./ExploreModals";

interface AiAssistantModalProps {
  open: boolean;
  onClose: () => void;
  destination: string;
  onAddPlaces: (places: Place[]) => void;
}

interface SuggestionItem {
  name: string;
  category: string;
  rating: number;
  note: string;
}

export function AiAssistantModal({ open, onClose, destination, onAddPlaces }: AiAssistantModalProps) {
  const toast = useToast();
  const [prompt, setPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [response, setResponse] = useState<string | null>(null);
  const [suggestedPlaces, setSuggestedPlaces] = useState<SuggestionItem[]>([]);

  const destData = getDestinationData(destination);
  const cityName = destData.cityName;

  const handleGenerate = (customPrompt?: string) => {
    const text = customPrompt || prompt;
    if (!text.trim() && !customPrompt) return;

    setGenerating(true);
    setResponse(null);

    setTimeout(() => {
      setGenerating(false);

      const items: SuggestionItem[] = [
        ...destData.attractions.slice(0, 3).map((a) => ({
          name: a.name,
          category: a.category,
          rating: a.rating,
          note: a.description,
        })),
        ...destData.restaurants.slice(0, 2).map((r) => ({
          name: r.name,
          category: r.category,
          rating: r.rating,
          note: r.description,
        })),
      ];

      setResponse(
        `Here is your smart AI itinerary & guide for ${cityName}:\n\n` +
          `• Day 1 Morning: Explore the iconic highlights around ${items[0]?.name || "the historic center"}.\n` +
          `• Day 1 Lunch & Afternoon: Head over to ${items[3]?.name || "a local culinary spot"} for authentic cuisine, then visit ${items[1]?.name || "nearby cultural landmarks"}.\n` +
          `• Day 2 Highlights: Spend sunset and evening discovering ${items[2]?.name || "scenic viewpoints"} and dine at ${items[4]?.name || "top-rated local spots"}.\n\n` +
          `AI has prepared ${items.length} top recommendations ready to add directly to your itinerary.`
      );
      setSuggestedPlaces(items);
    }, 700);
  };

  const handleAddAll = () => {
    const newPlaces: Place[] = suggestedPlaces.map((sp) => {
      const [lat, lng] = resolveLocation(sp.name, destination);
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
      description: `Added ${newPlaces.length} AI-recommended places to your trip.`,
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
              onClick={() => {
                setPrompt(suggestion);
                handleGenerate(suggestion);
              }}
              className="rounded-full bg-navy/5 px-3 py-1.5 text-xs font-semibold text-navy/80 hover:bg-navy/10 hover:text-navy transition"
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
        {generating && (
          <div className="flex items-center justify-center p-8 text-center text-xs text-purple-700 font-semibold animate-pulse">
            <span className="mr-2">🪄</span> Exploring the best of {cityName}…
          </div>
        )}

        {response && (
          <div className="space-y-3 rounded-2xl bg-[#fafbfe] p-4 border border-navy/10 animate-in fade-in">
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
                        <span className="text-[10px] text-ocean-700 font-semibold">{sp.category} · ★ {sp.rating}</span>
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

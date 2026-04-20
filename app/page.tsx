"use client";

import { useEffect, useState } from "react";
import { FiPlus, FiTrash2 } from "react-icons/fi";
import {
  acceptRecommendation,
  addPreference,
  deletePreference,
  getMealRecommendation,
  getPreferences,
  logManualMeal,
} from "@/actions";

const initialFamily = [
  { name: "Mom", value: "mom" },
  { name: "Dad", value: "dad" },
  { name: "Me", value: "me" },
  { name: "Wife", value: "wife" },
];

type Recommendation = {
  dish: string;
  reason: string;
};

type PreferenceEntry = {
  id: number;
  content: string;
};

export default function Home() {
  const [activeTab, setActiveTab] = useState<"meal-picker" | "food-journal">("meal-picker");

  // P0 input fields
  const [mood, setMood] = useState("Feeling good");
  const [mealType, setMealType] = useState("Breakfast");
  const [specificReq, setSpecificReq] = useState("");
  const [familyOptions, setFamilyOptions] = useState(initialFamily);
  const [selectedMembers, setSelectedMembers] = useState<string[]>(["me", "wife"]);

  // UI state
  const [showAddNew, setShowAddNew] = useState(false);
  const [newMember, setNewMember] = useState("");
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [selectedRecommendationIdx, setSelectedRecommendationIdx] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mealError, setMealError] = useState<string | null>(null);
  const [mealSuccessMessage, setMealSuccessMessage] = useState<string | null>(null);
  const [showManualLog, setShowManualLog] = useState(false);
  const [manualMealInput, setManualMealInput] = useState("");
  const [manualLogLoading, setManualLogLoading] = useState(false);
  const [manualLogMessage, setManualLogMessage] = useState<string | null>(null);

  // Food Journal state
  const [journalInput, setJournalInput] = useState("");
  const [preferences, setPreferences] = useState<PreferenceEntry[]>([]);
  const [journalLoading, setJournalLoading] = useState(false);
  const [journalSaving, setJournalSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [journalError, setJournalError] = useState<string | null>(null);
  const [journalSuccessMessage, setJournalSuccessMessage] = useState<string | null>(null);

  const loadPreferences = async () => {
    setJournalLoading(true);
    setJournalError(null);
    try {
      const rows = await getPreferences();
      setPreferences(rows);
    } catch (err) {
      setJournalError(err instanceof Error ? err.message : "Failed to load food journal.");
    } finally {
      setJournalLoading(false);
    }
  };

  useEffect(() => {
    void loadPreferences();
  }, []);

  const toggleMember = (member: string) => {
    setSelectedMembers((prev) =>
      prev.includes(member) ? prev.filter((m) => m !== member) : [...prev, member]
    );
  };

  const handleAddFamilyMember = () => {
    const trimmed = newMember.trim();
    if (!trimmed) return;

    const exists = familyOptions.some((f) => f.name.toLowerCase() === trimmed.toLowerCase());
    if (!exists) {
      const value = trimmed.toLowerCase().replace(/\s+/g, "_");
      const name = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
      setFamilyOptions((prev) => [...prev, { name, value }]);
      setSelectedMembers((prev) => [...prev, value]);
    }

    setNewMember("");
    setShowAddNew(false);
  };

  const fetchRecommendation = async () => {
    setLoading(true);
    setMealError(null);
    setMealSuccessMessage(null);

    try {
      const result = await getMealRecommendation({
        mood,
        mealType,
        familyMembers: selectedMembers,
        requirements: specificReq,
      });

      setRecommendations(result);
      setSelectedRecommendationIdx(0);
    } catch (err) {
      setRecommendations([]);
      setMealError(err instanceof Error ? err.message : "Failed to get recommendation.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetchRecommendation();
  };

  const handleRegenerate = async () => {
    await fetchRecommendation();
  };

  const handleAccept = async (dishName: string) => {
    if (!dishName) return;

    setSaving(true);
    setMealError(null);
    setMealSuccessMessage(null);

    try {
      await acceptRecommendation(dishName, mealType, selectedMembers);
      setRecommendations([]);
      setMealSuccessMessage("Saved to your food history!");
    } catch (err) {
      setMealError(err instanceof Error ? err.message : "Failed to save recommendation.");
    } finally {
      setSaving(false);
    }
  };

  const handleManualMealLog = async () => {
    const dishName = manualMealInput.trim();
    if (!dishName) return;

    setManualLogLoading(true);
    setMealError(null);
    setManualLogMessage(null);
    try {
      await logManualMeal(dishName, mealType, selectedMembers);
      setManualMealInput("");
      setManualLogMessage("History Updated");
      setShowManualLog(false);
    } catch (err) {
      setMealError(err instanceof Error ? err.message : "Failed to log meal.");
    } finally {
      setManualLogLoading(false);
    }
  };

  const handleSaveJournal = async () => {
    const content = journalInput.trim();
    if (!content) return;

    setJournalSaving(true);
    setJournalError(null);
    setJournalSuccessMessage(null);
    try {
      await addPreference(content);
      setJournalInput("");
      setJournalSuccessMessage("Saved to your food journal!");
      await loadPreferences();
    } catch (err) {
      setJournalError(err instanceof Error ? err.message : "Failed to save preference.");
    } finally {
      setJournalSaving(false);
    }
  };

  const handleDeletePreference = async (id: number) => {
    setDeletingId(id);
    setJournalError(null);
    setJournalSuccessMessage(null);
    try {
      await deletePreference(id);
      setJournalSuccessMessage("Preference removed.");
      await loadPreferences();
    } catch (err) {
      setJournalError(err instanceof Error ? err.message : "Failed to delete preference.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <main className="min-h-screen w-full flex flex-col items-center justify-center px-2 py-4 bg-gradient-to-br from-violet-800 via-fuchsia-700 to-emerald-700 animate-gradient-x relative">
      <div className="absolute top-0 left-0 w-full h-full opacity-30 bg-[radial-gradient(ellipse_at_bottom_left,_var(--tw-gradient-stops))] from-emerald-200/40 via-indigo-400/20 to-transparent pointer-events-none animate-pulse z-0"></div>
      <div className="w-full max-w-3xl z-10 bg-black/90 backdrop-blur-xl rounded-2xl shadow-2xl border border-violet-800/40 p-6 md:p-10">
        <h1 className="text-4xl md:text-5xl font-extrabold bg-gradient-to-br from-emerald-300 to-fuchsia-300 bg-clip-text text-transparent mb-8 text-center tracking-tight drop-shadow-lg select-none">
          🍽️ <span className="font-lightext-violet-100">Family Meal Picker</span>
        </h1>

        <div className="mb-8 flex gap-3 rounded-xl border border-fuchsia-800/40 bg-black/30 p-2">
          <button
            type="button"
            onClick={() => setActiveTab("meal-picker")}
            className={`flex-1 rounded-lg px-4 py-2 text-sm md:text-base font-semibold transition ${
              activeTab === "meal-picker"
                ? "bg-gradient-to-r from-fuchsia-600 to-emerald-500 text-white shadow"
                : "text-fuchsia-200 hover:bg-fuchsia-900/30"
            }`}
          >
            Meal Picker
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("food-journal")}
            className={`flex-1 rounded-lg px-4 py-2 text-sm md:text-base font-semibold transition ${
              activeTab === "food-journal"
                ? "bg-gradient-to-r from-fuchsia-600 to-emerald-500 text-white shadow"
                : "text-fuchsia-200 hover:bg-fuchsia-900/30"
            }`}
          >
            Food Journal
          </button>
        </div>

        {activeTab === "meal-picker" ? (
          <>
            <form onSubmit={handleSubmit} className="space-y-7 text-gray-100">
              <div>
                <label htmlFor="mood" className="block mb-2 font-semibold text-fuchsia-100">
                  Mood <span className="text-xs text-emerald-300">(optional)</span>
                </label>
                <input
                  id="mood"
                  type="text"
                  value={mood}
                  onChange={(e) => setMood(e.target.value)}
                  placeholder="Feeling good"
                  className="w-full px-4 py-3 rounded-lg bg-gradient-to-r from-fuchsia-900/40 to-emerald-900/50 text-fuchsia-100 placeholder-fuchsia-400 border border-fuchsia-700 focus:outline-none focus:ring-2 focus:ring-emerald-400 text-lg transition-shadow"
                />
              </div>

              <div>
                <label htmlFor="mealType" className="block mb-2 font-semibold text-violet-100">
                  Meal Type
                </label>
                <select
                  id="mealType"
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg bg-gradient-to-r from-emerald-900/40 to-fuchsia-900/60 text-emerald-100 border border-emerald-700 focus:outline-none focus:ring-2 focus:ring-fuchsia-400 text-lg transition-shadow"
                >
                  <option>Breakfast</option>
                  <option>Lunch</option>
                  <option>Dinner</option>
                </select>
              </div>

              <div>
                <span className="block mb-2 font-semibold text-emerald-100">Family Members</span>
                <div className="flex flex-wrap gap-3 items-center">
                  {familyOptions.map((option) => (
                    <label
                      key={option.value}
                      className="flex items-center font-medium bg-gradient-to-br from-violet-900/90 to-fuchsia-900/80 text-emerald-200 px-3 py-1 rounded-md shadow hover:from-violet-700/90 hover:to-emerald-700/80 transition-colors cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedMembers.includes(option.value)}
                        onChange={() => toggleMember(option.value)}
                        className="accent-fuchsia-400 w-4 h-4 rounded lg:mr-2 mr-1 focus:ring-emerald-200"
                      />
                      <span className="pl-1">{option.name}</span>
                    </label>
                  ))}

                  <button
                    type="button"
                    aria-label="Add new family member"
                    className="flex items-center px-3 py-1 rounded-md border border-fuchsia-600 bg-black/50 hover:bg-fuchsia-900/70 text-fuchsia-200 ml-2 space-x-1 transition"
                    onClick={() => setShowAddNew(true)}
                  >
                    <FiPlus size={18} />
                    <span>Add New</span>
                  </button>
                </div>

                {showAddNew && (
                  <div className="flex flex-col sm:flex-row gap-2 mt-3 animate-fade-in">
                    <input
                      autoFocus
                      type="text"
                      value={newMember}
                      onChange={(e) => setNewMember(e.target.value)}
                      placeholder="Enter name..."
                      className="flex-1 px-3 py-2 rounded-md bg-black/60 border border-fuchsia-700 text-fuchsia-200 focus:outline-none focus:ring-emerald-400"
                      maxLength={24}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddFamilyMember();
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="bg-fuchsia-500 hover:bg-emerald-600 text-white rounded-md px-4 py-2 font-semibold transition"
                      onClick={handleAddFamilyMember}
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      className="bg-gray-800 text-fuchsia-200 rounded-md px-3 py-2 transition hover:bg-gray-900"
                      onClick={() => {
                        setShowAddNew(false);
                        setNewMember("");
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="specificRequirements" className="block mb-2 font-semibold text-emerald-100">
                  Specific Requirements <span className="text-xs text-fuchsia-300">(optional)</span>
                </label>
                <textarea
                  id="specificRequirements"
                  value={specificReq}
                  onChange={(e) => setSpecificReq(e.target.value)}
                  rows={4}
                  placeholder='E.g. "I have a fever", "No potatoes today", "Prefer spicy"'
                  className="w-full px-4 py-3 rounded-lg bg-gradient-to-br from-emerald-900/40 to-fuchsia-900/30 text-emerald-100 placeholder-emerald-300 border border-emerald-700 focus:outline-none focus:ring-2 focus:ring-fuchsia-400 text-lg transition-shadow resize-none"
                />
              </div>

              <div className="flex flex-col md:flex-row gap-4 items-stretch mt-2">
                <button
                  type="submit"
                  disabled={loading || saving}
                  className="flex-1 py-3 bg-gradient-to-br from-fuchsia-600/90 to-emerald-500/90 hover:from-fuchsia-500 hover:to-emerald-400 text-white rounded-xl font-semibold text-xl transition-colors shadow-lg focus:outline-none focus:ring-2 focus:ring-fuchsia-300 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {loading ? "Loading..." : "Get Recommendation"}
                </button>

                {recommendations.length > 0 && (
                  <button
                    type="button"
                    onClick={handleRegenerate}
                    disabled={loading || saving}
                    className="flex-1 py-3 bg-gradient-to-br from-indigo-700/90 to-fuchsia-600/80 hover:from-indigo-600 hover:to-fuchsia-500 text-white rounded-xl font-semibold text-xl transition-colors shadow-lg focus:outline-none focus:ring-2 focus:ring-violet-400 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {loading ? "Loading..." : "Regenerate"}
                  </button>
                )}
              </div>
            </form>

            <div className="mt-12 bg-gradient-to-br from-violet-900/50 to-emerald-800/40 rounded-xl p-7 min-h-[120px] border border-fuchsia-800/30 shadow-inner">
              {mealSuccessMessage && (
                <p className="mb-4 text-emerald-300 font-semibold text-center animate-fade-in">
                  {mealSuccessMessage}
                </p>
              )}
              {manualLogMessage && (
                <p className="mb-4 text-emerald-300 font-semibold text-center animate-fade-in">
                  {manualLogMessage}
                </p>
              )}

              {mealError ? (
                <p className="text-rose-300 font-medium text-center">{mealError}</p>
              ) : recommendations.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-in">
                  {recommendations.map((rec, idx) => (
                    <div
                      key={`${rec.dish}-${idx}`}
                      onClick={() => setSelectedRecommendationIdx(idx)}
                      className={`text-left bg-black/30 rounded-lg border p-5 transition ${
                        selectedRecommendationIdx === idx
                          ? "border-emerald-400 ring-2 ring-emerald-400/40"
                          : "border-emerald-500/30 hover:border-fuchsia-400/60"
                      } cursor-pointer`}
                    >
                      <p className="text-emerald-300 text-sm uppercase tracking-wide font-semibold mb-2">
                        Option {idx + 1}
                      </p>
                      <h2 className="text-fuchsia-100 text-xl font-bold mb-2">{rec.dish}</h2>
                      <p className="text-fuchsia-200 leading-relaxed mb-4">{rec.reason}</p>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleAccept(rec.dish);
                          }}
                          disabled={saving || loading}
                          className={`px-4 py-2 rounded-lg bg-gradient-to-br from-emerald-500/90 to-fuchsia-600/90 hover:from-emerald-400 hover:to-fuchsia-500 text-white font-semibold transition-colors shadow ${
                            saving || loading ? "opacity-60 cursor-not-allowed" : ""
                          }`}
                        >
                          {saving ? "Accepting..." : "Accept this Meal"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <span className="text-fuchsia-400 italic text-center transition-all block">
                  Recommendations will show up here.
                  <br />
                  Let&apos;s make your next meal magical! 🪄
                </span>
              )}
            </div>
            <div className="mt-4">
              <button
                type="button"
                onClick={() => {
                  setShowManualLog((prev) => !prev);
                  setManualLogMessage(null);
                }}
                className="text-sm text-fuchsia-300 underline underline-offset-4 hover:text-emerald-300 transition"
              >
                Ate something else?
              </button>
              {showManualLog && (
                <div className="mt-3 p-4 rounded-lg border border-fuchsia-800/40 bg-black/30 animate-fade-in">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={manualMealInput}
                      onChange={(e) => setManualMealInput(e.target.value)}
                      placeholder="What did you eat?"
                      className="flex-1 px-3 py-2 rounded-md bg-gradient-to-r from-fuchsia-900/40 to-emerald-900/40 text-fuchsia-100 placeholder-fuchsia-300 border border-fuchsia-700 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                    />
                    <button
                      type="button"
                      onClick={handleManualMealLog}
                      disabled={manualLogLoading || !manualMealInput.trim()}
                      className="px-4 py-2 rounded-md bg-gradient-to-br from-emerald-500/90 to-fuchsia-600/90 hover:from-emerald-400 hover:to-fuchsia-500 text-white font-semibold transition disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {manualLogLoading ? "Logging..." : "Log Meal"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <section className="text-gray-100 animate-fade-in">
            <div className="bg-gradient-to-br from-violet-900/40 to-emerald-900/30 rounded-xl border border-fuchsia-800/30 p-5 md:p-6">
              <label htmlFor="journalInput" className="block mb-2 font-semibold text-fuchsia-100">
                Food Preference Journal
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  id="journalInput"
                  type="text"
                  value={journalInput}
                  onChange={(e) => setJournalInput(e.target.value)}
                  placeholder="Add any food preferences here in plain english"
                  className="flex-1 px-4 py-3 rounded-lg bg-gradient-to-r from-fuchsia-900/40 to-emerald-900/50 text-fuchsia-100 placeholder-fuchsia-300 border border-fuchsia-700 focus:outline-none focus:ring-2 focus:ring-emerald-400 transition-shadow"
                />
                <button
                  type="button"
                  onClick={handleSaveJournal}
                  disabled={journalSaving || !journalInput.trim()}
                  className="px-5 py-3 bg-gradient-to-br from-fuchsia-600/90 to-emerald-500/90 hover:from-fuchsia-500 hover:to-emerald-400 text-white rounded-xl font-semibold transition-colors shadow-lg focus:outline-none focus:ring-2 focus:ring-fuchsia-300 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {journalSaving ? "Saving..." : "Save to Journal"}
                </button>
              </div>
              {journalSuccessMessage && <p className="text-emerald-300 text-sm mt-3">{journalSuccessMessage}</p>}
              {journalError && <p className="text-rose-300 text-sm mt-3">{journalError}</p>}
            </div>

            <div className="mt-6 bg-gradient-to-br from-violet-900/50 to-emerald-800/40 rounded-xl border border-fuchsia-800/30 p-5 md:p-6">
              <h2 className="text-xl font-bold text-emerald-200 mb-4">Saved Preferences</h2>
              {journalLoading ? (
                <p className="text-fuchsia-300">Loading journal...</p>
              ) : preferences.length === 0 ? (
                <p className="text-fuchsia-400 italic">No entries yet. Add your first preference above.</p>
              ) : (
                <ul className="space-y-2">
                  {preferences.map((pref) => (
                    <li
                      key={pref.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-emerald-700/40 bg-black/30 px-4 py-3"
                    >
                      <span className="text-fuchsia-100 break-words">{pref.content}</span>
                      <button
                        type="button"
                        onClick={() => handleDeletePreference(pref.id)}
                        disabled={deletingId === pref.id}
                        className="shrink-0 inline-flex items-center justify-center h-8 w-8 rounded-md border border-rose-500/60 text-rose-300 hover:bg-rose-900/40 transition disabled:opacity-60"
                        aria-label={`Delete preference ${pref.content}`}
                        title="Delete preference"
                      >
                        <FiTrash2 size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}
      </div>

      <style jsx global>{`
        @keyframes gradient-x {
          0%,
          100% {
            background-position: 0% 50%;
          }
          50% {
            background-position: 100% 50%;
          }
        }
        .animate-gradient-x {
          background-size: 200% 200%;
          animation: gradient-x 19s ease-in-out infinite;
        }
        .animate-fade-in {
          animation: fadeIn 0.5s;
        }
        @keyframes fadeIn {
          0% {
            opacity: 0;
          }
          100% {
            opacity: 1;
          }
        }
      `}</style>
    </main>
  );
}
"use server";

import { createClient } from "@supabase/supabase-js";
import { GoogleGenerativeAI } from "@google/generative-ai";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Our action takes parameters describing the current context for Gemini.
export async function getMealRecommendation({
  mood,
  mealType,
  familyMembers,
  requirements,
}: {
  mood: string;
  mealType: string;
  familyMembers: string[]; // array of strings
  requirements: string;
}): Promise<Array<{ dish: string; reason: string }>> {
  // Fetch preferences
  const { data: preferences, error: prefError } = await supabase
    .from("preferences")
    .select("*");
  if (prefError) {
    throw new Error(`Could not fetch family preferences: ${prefError.message}`);
  }

  // Fetch meal history for the last 2 days
  const twoDaysAgo = new Date();
  twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
  const { data: mealHistory, error: historyError } = await supabase
    .from("meal_history")
    .select("*")
    .gte("created_at", twoDaysAgo.toISOString().slice(0, 10));
  if (historyError) {
    throw new Error(`Could not fetch meal history: ${historyError.message}`);
  }

  // Production-ready formatting for Gemini
  const preferencesList =
    preferences && preferences.length
      ? preferences
          .map((pref: any) => {
            if (typeof pref.content === "string" && pref.content.trim()) {
              return `• ${pref.content.trim()}`;
            }
            return null;
          })
          .filter(Boolean)
          .join("\n")
      : "None";

  const dishNames =
    mealHistory && mealHistory.length
      ? mealHistory
          .map((m: any) => (m.dish_name ? m.dish_name : ""))
          .filter((d: string) => d)
          .join(", ")
      : "None";

  const familyMembersStr = familyMembers.length
    ? familyMembers.join(", ")
    : "Unknown";

  // Set up Gemini
  const genAI = new GoogleGenerativeAI(process.env.GOOGLE_GENERATIVE_AI_API_KEY!);
  const model = genAI.getGenerativeModel({
    model: "gemini-3-flash-preview",
  });

  // Updated prompt: Request 3 recommendations in a parsable list using '1.', '2.', '3.' etc.
  const prompt = `
You are a chef for a modern Indian family focused on good health with variety. Their baseline diet is Indian cuisine. However, the family enjoys variety and other cuisines from time to time. Use this as the 'default' meal style unless the user specifies otherwise.

Family Preferences (use as a baseline, but override them if there are current specific requirements that conflict):
${preferencesList}

History (dishes eaten in the last 2 days—do NOT suggest these unless the 'Specific Requirements' show the user asks for them):
${dishNames}

Current Mood: "${mood}"
Meal Type: "${mealType}"
Family Members for this meal: ${familyMembersStr}
Specific Requirements: "${requirements}"

Suggest 3 distinct meal options that fit the above criteria. For each, provide:
- Dish: <dish name>
- Reason: <brief, 2-sentence reason>

Format your response exactly as follows:
1. Dish: <dish name>
   Reason: <reason>
2. Dish: <dish name>
   Reason: <reason>
3. Dish: <dish name>
   Reason: <reason>
`;

  let geminiResult: string;
  try {
    const result = await model.generateContent(prompt);
    geminiResult = result.response.text();
  } catch (err: any) {
    throw new Error("Error connecting to Gemini: " + err.message);
  }

  // Parse 3 recommendations from Gemini
  // We'll match "1. Dish: ... Reason: ..." etc.
  type Rec = { dish: string; reason: string };

  const regex = /\d+\.\s*Dish:\s*(.+?)\s*Reason:\s*([^]+?)(?=(?:\n\d+\.|$))/g;
  // This regex matches each block starting with e.g. "1. Dish: ..." until the next enumeration or end of string.

  const recommendations: Rec[] = [];
  let match;
  while ((match = regex.exec(geminiResult)) !== null) {
    let dish = match[1].trim();
    let reason = match[2].trim();
    // A little cleanup for multiline or extra whitespace
    reason = reason.replace(/^\-+\s*/, "").replace(/\n+/g, " ").replace(/\s+/g, " ").trim();
    if (dish && reason) {
      recommendations.push({ dish, reason });
    }
  }

  // Fallback: If the above parsing fails (e.g., Gemini does a bulleted or non-enumerated list)
  if (recommendations.length < 3) {
    // Try splitting by lines and manually inferring at least 3
    const lines = geminiResult.split("\n").map(l => l.trim()).filter(Boolean);
    let curr: Partial<Rec> = {};
    for (const line of lines) {
      // Try to match dish
      const dishMatch = /Dish\s*:\s*(.+)/i.exec(line);
      if (dishMatch) {
        if (curr.dish || curr.reason) {
          // Push previous
          if (curr.dish && curr.reason) {
            recommendations.push({ dish: curr.dish, reason: curr.reason });
          }
          curr = {};
        }
        curr.dish = dishMatch[1].trim();
        continue;
      }
      // Try to match reason
      const reasonMatch = /Reason\s*:\s*(.+)/i.exec(line);
      if (reasonMatch && curr.dish && !curr.reason) {
        curr.reason = reasonMatch[1].trim();
        continue;
      }
    }
    // Push last if valid
    if (curr.dish && curr.reason) {
      recommendations.push({ dish: curr.dish, reason: curr.reason });
    }
    // Truncate to 3 results
    if (recommendations.length > 3) {
      recommendations.length = 3;
    }
  }

  // Final fallback: If nothing valid, at least return non-empty lines as dishes with a generic reason
  if (recommendations.length < 3) {
    const fallbackLines = geminiResult
      .split("\n")
      .map(l => l.trim())
      .filter(Boolean)
      .filter(l => !/^(\d+\.)?\s*Dish\s*:/.test(l) && !/^Reason\s*:/.test(l));
    for (let i = 0; i < Math.min(3, fallbackLines.length); i++) {
      recommendations.push({
        dish: fallbackLines[i],
        reason: "No reason provided.",
      });
    }
    if (recommendations.length > 3) recommendations.length = 3;
  }

  // Ensure exactly 3 with sensible values
  while (recommendations.length < 3) {
    recommendations.push({ dish: "Unknown dish", reason: "No reason provided." });
  }

  return recommendations;
}

/**
 * Inserts an accepted meal recommendation into the meal_history table.
 * @param dishName The name of the dish to insert (string)
 * @param mealType The type of the meal (string)
 * @param participants An array of participants/usernames (string[])
 * @returns The inserted row, or throws on error.
 */
export async function acceptRecommendation(
  dishName: string,
  mealType: string,
  participants: string[]
) {
  const { data, error } = await supabase
    .from("meal_history")
    .insert([
      {
        dish_name: dishName,
        meal_type: mealType,
        participants: Array.isArray(participants)
          ? participants.map(String)
          : [],
        // removed created_at, handled by DB
      },
    ])
    .select()
    .single();

  if (error) {
    throw new Error("Could not accept recommendation: " + error.message);
  }

  return data;
}

import { revalidatePath } from "next/cache";

/**
 * Inserts a new preference into the preferences table.
 * @param content The content of the preference
 * @returns The inserted row, or throws on error.
 */
export async function addPreference(content: string) {
  const { data, error } = await supabase
    .from("preferences")
    .insert([{ content }])
    .select()
    .single();

  if (error) {
    throw new Error("Could not add preference: " + error.message);
  }

  revalidatePath("/");
  return data;
}

/**
 * Deletes a preference by id from the preferences table.
 * @param id The id of the preference to delete
 * @returns The deleted row, or throws on error.
 */
export async function deletePreference(id: number) {
  const { data, error } = await supabase
    .from("preferences")
    .delete()
    .eq("id", id)
    .select()
    .single();

  if (error) {
    throw new Error("Could not delete preference: " + error.message);
  }

  revalidatePath("/");
  return data;
}

/**
 * Fetches all preferences for the Food Journal tab.
 */
export async function getPreferences() {
  const { data, error } = await supabase
    .from("preferences")
    .select("id, content")
    .order("id", { ascending: false });

  if (error) {
    throw new Error("Could not load preferences: " + error.message);
  }

  return data ?? [];
}

/**
 * Logs a manual meal entry to the meal_history table.
 * @param dishName The name of the dish
 * @param mealType The type of meal (Breakfast/Lunch/Dinner)
 * @param participants An array of participant names or IDs
 */
export async function logManualMeal(
  dishName: string,
  mealType: string,
  participants: string[]
) {
  const { data, error } = await supabase
    .from("meal_history")
    .insert([
      {
        dish: dishName,
        meal_type: mealType,
        participants,
        // you may want to add more fields such as created_at, etc.
      },
    ])
    .select()
    .single();

  if (error) {
    throw new Error("Could not log manual meal: " + error.message);
  }

  revalidatePath("/");
  return data;
}
import { revalidateTag, unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { CATEGORIES, HIDDEN_BATTERIES, HIDDEN_CATEGORIES } from "./categories";

/**
 * Which batteries the student portal shows: a switch per battery, flipped
 * from the admin panel and kept in the portal settings. Until the admin
 * has flipped anything, the built-in list of batteries under test applies.
 *
 * Read from the shared cache, since every student page asks; emptied the
 * moment the admin flips a switch.
 */
const TAG = "portal-settings";
const KEY = "hidden_batteries";

/** The last answer the database gave, kept for a moment it cannot be asked. */
let lastHidden: number[] | null = null;

export async function hiddenBatteries(): Promise<number[]> {
  try {
    lastHidden = await unstable_cache(
      async () => {
        const { data, error } = await createAdminClient().from("portal_settings").select("value").eq("key", KEY).maybeSingle();
        // A table that was never created is an answer (nothing has been flipped): kept like any other.
        if (error && missingTable(error)) return [...HIDDEN_BATTERIES];
        // Not kept: a moment's failure must not decide the student pages for five minutes.
        if (error) throw new Error(error.message);
        if (!data) return [...HIDDEN_BATTERIES];
        const value = data.value as unknown;
        return Array.isArray(value) ? value.map(Number).filter((n) => Number.isInteger(n)) : [...HIDDEN_BATTERIES];
      },
      ["hidden-batteries"],
      { tags: [TAG], revalidate: 300 },
    )();
    return lastHidden;
  } catch {
    // A missing service key or a failed read must not break a student page: the last
    // answer this server had stands, or else the built-in list.
    return lastHidden ?? [...HIDDEN_BATTERIES];
  }
}

/** The portal settings table is not there at all (a database from before it): PostgREST's and Postgres's own codes for it. */
function missingTable(error: { code?: string; message?: string }): boolean {
  return error.code === "42P01" || error.code === "PGRST205" || /relation .* does not exist|schema cache/i.test(error.message ?? "");
}

/**
 * The same list read from the database this minute, for a check that must
 * not rest on a kept or a stand-in answer: a failed read is thrown. No row
 * yet: the built-in list, as above.
 */
export async function readHiddenBatteries(): Promise<number[]> {
  // Read as a list: an answer with no body at all then shows as no list, not as "no row".
  const { data, error } = await createAdminClient().from("portal_settings").select("value").eq("key", KEY).limit(1);
  if (error) throw new Error(`Could not read which tests are hidden from students: ${error.message}`);
  if (!Array.isArray(data)) throw new Error("Could not read which tests are hidden from students: the answer held no list");
  if (data.length === 0) return [...HIDDEN_BATTERIES];
  const value = (data[0] as { value?: unknown }).value;
  return Array.isArray(value) ? value.map(Number).filter((n) => Number.isInteger(n)) : [...HIDDEN_BATTERIES];
}

/** True when a category is open to students: its battery is not hidden, and the kind itself is not kept off the portal. */
export function openToStudents(categoryId: string | null | undefined, hidden: readonly number[]): boolean {
  const category = CATEGORIES.find((c) => c.id === categoryId);
  if (!category) return true;
  return !hidden.includes(category.battery) && !HIDDEN_CATEGORIES.includes(category.id);
}

/** Hides or shows one battery on the student portal. Admin only; the caller checks. */
export async function setBatteryHidden(battery: number, hidden: boolean): Promise<void> {
  // Read from the database itself: a list rebuilt from a fallback would hide or show other tests along with this one.
  const current = await readHiddenBatteries();
  const next = hidden
    ? [...new Set([...current, battery])].sort()
    : current.filter((b) => b !== battery);
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("portal_settings")
    .upsert({ key: KEY, value: next, updated_at: new Date().toISOString() });
  if (error) {
    throw new Error(
      /relation .* does not exist|schema cache|PGRST205/i.test(error.message)
        ? "The portal settings table does not exist yet — run the latest watch-table-schema.sql, then try again."
        : error.message,
    );
  }
  revalidateTag(TAG);
}

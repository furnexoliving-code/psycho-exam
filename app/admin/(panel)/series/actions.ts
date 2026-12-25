"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { attempt, type SaveState } from "@/lib/admin-result";
import { requireAdmin } from "@/lib/auth";
import { logAction } from "@/lib/audit";
import { fromIndianLocalInput } from "@/lib/format-time";
import { createAdminClient } from "@/lib/supabase/admin";
import { packagesChanged } from "@/lib/packages";
import * as series from "@/lib/series/admin";
import { planRows, rowsWas } from "@/lib/series/panel";
import { moveCheck, readinessMark } from "@/lib/series/move-check";
import { SERIES_VERSION, loadSeriesTree, seriesChanged, seriesCheck, seriesVersion } from "@/lib/series/store";
import { AS_COOKIE, PREVIEW_COOKIE } from "@/lib/series/student";
import { saveSeriesSettings, seriesSettings } from "@/lib/settings";
import type { SeriesAudience, SeriesKind, SeriesStatus, TestKind } from "@/lib/series/types";

const BASE = "/admin/series";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function text(fd: FormData, name: string, max = 200): string {
  return String(fd.get(name) ?? "").trim().slice(0, max);
}

function id(fd: FormData, name: string): string {
  const v = String(fd.get(name) ?? "");
  if (!UUID.test(v)) throw new Error("The page is out of date: reload it and try again");
  return v;
}

function ids(fd: FormData, name: string): string[] {
  return [...new Set(fd.getAll(name).map(String).filter((v) => UUID.test(v)))];
}

/** The page of a series, to send the admin back to; the slug comes from the form and is only ever a slug. */
function pageOf(fd: FormData): string {
  const slug = text(fd, "series_slug", 80);
  return /^[a-z0-9-]+$/.test(slug) ? `${BASE}/${slug}` : BASE;
}

function refresh(fd: FormData): void {
  revalidatePath(BASE);
  revalidatePath(pageOf(fd));
  revalidatePath("/admin/bank");
}

// ---------------------------------------------------------------------------
// The list of series
// ---------------------------------------------------------------------------

export async function createSeriesAction(_prev: SaveState | null, fd: FormData): Promise<SaveState> {
  return attempt("Series", async () => {
    await requireAdmin(BASE);
    const name = text(fd, "name", 120);
    const kind = text(fd, "kind", 10) as SeriesKind;
    const slug = await series.createSeries({ name, nameHi: text(fd, "name_hi", 120), heading: text(fd, "heading", 80), kind });
    await logAction("Series created", `${name} (${slug})`);
    revalidatePath(BASE);
    redirect(`${BASE}/${slug}?saved=${encodeURIComponent(`${name} created as a draft. Add its tests, then make it live.`)}`);
  });
}

/**
 * The switch that moves the student pages from the old way (by the kind of
 * package) onto the series set here, and the admin's own look beforehand.
 * Nothing is deleted either way: going back shows the old pages again.
 */
export async function studentPagesAction(_prev: SaveState | null, fd: FormData): Promise<SaveState> {
  return attempt("Student pages", async () => {
    await requireAdmin(BASE);
    const what = text(fd, "do", 12);
    const jar = await cookies();
    const cookie = { path: "/", sameSite: "lax" as const, httpOnly: true, secure: process.env.NODE_ENV === "production" };
    if (what === "preview") {
      // Eight hours, on this browser alone: the admin's own pages read the series; nobody else's change.
      jar.set(PREVIEW_COOKIE, "1", { ...cookie, maxAge: 60 * 60 * 8 });
      redirect("/dashboard");
    }
    if (what === "preview-off") {
      jar.delete(PREVIEW_COOKIE);
      jar.delete(AS_COOKIE);
    } else if (what === "live") {
      if (((await seriesVersion()) ?? 0) < SERIES_VERSION) throw new Error("Run supabase/series.sql again in the Supabase SQL editor first");
      // The button carries the mark of the page it was pressed on. The move goes through only while the
      // checks still find what that page showed: a test published, a status changed or an opening day
      // gone by since then is put before the admin first.
      const tree = await loadSeriesTree();
      const [check, move] = await Promise.all([seriesCheck(), tree ? moveCheck(tree) : null]);
      // Never moved blind: a check that cannot be made holds the move back.
      if (!check || !move) throw new Error("nothing was moved. What the move would change could not be worked out just now: open this page again in a minute and try once more");
      if (readinessMark(check, move) !== text(fd, "seen", 40)) {
        revalidatePath(BASE);
        throw new Error("nothing was moved. What the move would change is no longer what this page showed. Read the list at the bottom of the page again, then press the button once more");
      }
      await saveSeriesSettings({ students: true });
      // The check read the database itself; the student pages read copies kept for a few minutes.
      // From the first minute they must show what the check saw.
      seriesChanged();
      jar.delete(PREVIEW_COOKIE);
      await logAction("Student pages", "Moved to the test series");
    } else if (what === "back") {
      await saveSeriesSettings({ students: false });
      await logAction("Student pages", "Back to the old way");
    } else {
      throw new Error("Unknown button");
    }
    revalidatePath(BASE);
  });
}

/** One button on a series' card: up, down, away (put away), back (bring back), copy. */
export async function seriesCardAction(_prev: SaveState | null, fd: FormData): Promise<SaveState> {
  return attempt("Series", async () => {
    await requireAdmin(BASE);
    const seriesId = id(fd, "series");
    const what = text(fd, "do", 10);
    const name = text(fd, "series_name", 120);
    if (what === "up" || what === "down") {
      await series.moveSeries(seriesId, what === "up" ? -1 : 1);
      revalidatePath(BASE);
      return "moved";
    }
    if (what === "away" || what === "back") {
      await series.archiveSeries(seriesId, what === "away");
      await logAction(what === "away" ? "Series put away" : "Series brought back", name);
      refresh(fd);
      return what === "away" ? "put away: its tests and results are kept" : "brought back as a draft";
    }
    if (what === "copy") {
      const copyName = text(fd, "copy_name", 120);
      const slug = await series.duplicateSeries(seriesId, copyName);
      await logAction("Series copied", `${name} → ${copyName} (${slug})`);
      revalidatePath(BASE);
      redirect(`${BASE}/${slug}?saved=${encodeURIComponent(`${copyName} made as a copy, in draft. Opening days and packages were not copied.`)}`);
    }
    throw new Error("Unknown button");
  });
}

export async function saveSeriesAction(_prev: SaveState | null, fd: FormData): Promise<SaveState> {
  return attempt("Series", async () => {
    await requireAdmin(BASE);
    const seriesId = id(fd, "series");
    const name = text(fd, "name", 120);
    if (!name) throw new Error("The name cannot be blank");
    const status = text(fd, "status", 10) as SeriesStatus;
    if (!["draft", "soon", "live"].includes(status)) throw new Error("Choose draft, coming soon or live");
    const audience: SeriesAudience = fd.get("own") === "on" ? "own" : "everyone";
    await series.saveSeries(seriesId, { name, nameHi: text(fd, "name_hi", 120), heading: text(fd, "heading", 80), status, audience, note: text(fd, "note", 300), noteHi: text(fd, "note_hi", 300) });
    await logAction("Series saved", `${name} · ${status}${audience === "own" ? " · only its students" : ""}`);
    refresh(fd);
    const said = status === "live" ? "saved and live" : status === "soon" ? "saved, shown as coming soon" : "saved as a draft";
    // On the old way the student pages read no series: the status is kept, and shows once they move.
    return (await seriesSettings()).students ? said : `${said}. Student pages still work the old way, so students see no change yet`;
  });
}

// ---------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------

/** add, save, up, down, away, back: one section at a time. */
export async function sectionAction(_prev: SaveState | null, fd: FormData): Promise<SaveState> {
  return attempt("Section", async () => {
    await requireAdmin(BASE);
    const what = text(fd, "do", 10);
    if (what === "add") {
      const name = text(fd, "name", 80);
      await series.addSection(id(fd, "series"), { name, nameHi: text(fd, "name_hi", 80), holds: text(fd, "holds", 10) as TestKind });
      await logAction("Section added", `${name} in ${text(fd, "series_name", 120)}`);
      refresh(fd);
      return `${name} added`;
    }
    const sectionId = id(fd, "section");
    if (what === "save") {
      const name = text(fd, "name", 80);
      if (!name) throw new Error("The name cannot be blank");
      await series.saveSection(sectionId, { name, nameHi: text(fd, "name_hi", 80), isFree: fd.get("is_free") === "on" });
      await logAction("Section saved", `${name}${fd.get("is_free") === "on" ? " · whole section free" : ""}`);
      refresh(fd);
      return "saved";
    }
    if (what === "up" || what === "down") {
      await series.moveSection(sectionId, what === "up" ? -1 : 1);
      refresh(fd);
      return "moved";
    }
    if (what === "away" || what === "back") {
      await series.archiveSection(sectionId, what === "away");
      await logAction(what === "away" ? "Section put away" : "Section brought back", text(fd, "name", 80));
      refresh(fd);
      return what === "away" ? "put away: its tests stay in it" : "brought back";
    }
    throw new Error("Unknown button");
  });
}

// ---------------------------------------------------------------------------
// The tests of one section
// ---------------------------------------------------------------------------

/**
 * The table of a section: every press saves what was typed in the rows
 * (names, opening days, free ticks, places), then does the button's own
 * work on the ticked rows, so nothing typed is lost to a button, and a
 * row sent to another section goes as it was just typed.
 */
export async function rowsAction(_prev: SaveState | null, fd: FormData): Promise<SaveState> {
  return attempt("Tests", async () => {
    await requireAdmin(BASE);
    const plan = planRows(
      (name) => (typeof fd.get(name) === "string" ? (fd.get(name) as string) : null),
      (name) => fd.getAll(name).map(String),
      rowsWas(String(fd.get("was") ?? "")),
    );
    const done: string[] = [];
    const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

    try {
      for (const r of plan.renames) await series.renameTest(r.id, r.title, r.titleHi);
      if (plan.renames.length) done.push(`${count(plan.renames.length, "name", "names")} saved`);

      let dated = 0;
      for (const group of plan.opens) dated += await series.setOpens(group.ids, fromIndianLocalInput(group.typed));
      if (dated) done.push(`${count(dated, "opening day", "opening days")} saved`);

      const freed = (plan.toFree.length ? await series.setFree(plan.toFree, true) : 0) + (plan.toPaid.length ? await series.setFree(plan.toPaid, false) : 0);
      if (freed) done.push(`${count(freed, "free mark", "free marks")} changed`);

      if (plan.moves.length) done.push(`${await series.placeTests(plan.moves)} moved`);
      if (plan.arrow) {
        await series.moveTest(plan.arrow.id, plan.arrow.to);
        done.push("moved one place");
      }

      if (plan.refuse) throw new Error(plan.refuse);
      if (plan.bulk) {
        const { work, ids: picked } = plan.bulk;
        if (work === "free" || work === "paid") {
          done.push(`${await series.setFree(picked, work === "free")} made ${work === "free" ? "free" : "paid"}`);
        } else if (work === "opens") {
          done.push(`${await series.setOpens(picked, fromIndianLocalInput(plan.bulkOpens))} given an opening day`);
        } else if (work === "clear") {
          done.push(`${await series.setOpens(picked, null)} opened now`);
        } else if (work === "copy" || work === "move") {
          const sent = await series.sendTests(id(fd, "section"), picked, plan.sendTo, work === "move");
          const n = work === "move" ? sent.left : sent.arrived;
          if (n) await logAction(work === "move" ? "Tests moved to another section" : "Tests copied to another section", `${n} from ${text(fd, "section_name", 80)} (${text(fd, "series_name", 120)}) to ${sent.to}`);
          done.push(
            [
              `${n} ${work === "move" ? "moved" : "copied"} to ${sent.to}`,
              sent.already ? `${sent.already} ${sent.already === 1 ? "was" : "were"} there already` : "",
              sent.refused ? `${sent.refused} could not be placed there` : "",
              sent.ownMark ? `${sent.ownMark} ${sent.ownMark === 1 ? "keeps the free mark it has" : "keep the free mark they have"} in that series` : "",
            ]
              .filter(Boolean)
              .join(" · "),
          );
        } else {
          const n = await series.removeTests(picked);
          await logAction("Tests taken out of a section", `${n} from ${text(fd, "section_name", 80)} (${text(fd, "series_name", 120)})`);
          done.push(`${n} taken out of this section`);
        }
      }
    } catch (error) {
      // What was saved before the failure stays saved: say so, and show the page as it now is.
      refresh(fd);
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(done.length ? `${message} (before that: ${done.join(" · ")})` : message);
    }

    refresh(fd);
    return done.length ? done.join(" · ") : "nothing had changed";
  });
}

/** The picker's "Add": the ticked tests go to the end of the section. */
export async function addTestsAction(_prev: SaveState | null, fd: FormData): Promise<SaveState> {
  return attempt("Tests", async () => {
    await requireAdmin(BASE);
    const picked = ids(fd, "ids");
    if (!picked.length) throw new Error("Tick the tests to add first");
    const placed = await series.addTests(id(fd, "section"), picked);
    await logAction("Tests added to a section", `${placed} to ${text(fd, "section_name", 80)} (${text(fd, "series_name", 120)})`);
    refresh(fd);
    const sec = text(fd, "section_slug", 80);
    redirect(`${pageOf(fd)}?sec=${encodeURIComponent(sec)}&saved=${encodeURIComponent(`${placed} ${placed === 1 ? "test" : "tests"} added to ${text(fd, "section_name", 80)}`)}`);
  });
}

/** From the test bank: one test into one section. */
export async function placeAction(_prev: SaveState | null, fd: FormData): Promise<SaveState> {
  return attempt("Test", async () => {
    await requireAdmin("/admin/bank");
    const placed = await series.addTests(id(fd, "section"), [id(fd, "test")]);
    if (!placed) throw new Error("It is already in that section, or the section holds another kind of test");
    await logAction("Test added to a section", text(fd, "test_name", 160));
    revalidatePath("/admin/bank");
    revalidatePath(BASE, "layout");
    return "added";
  });
}

// ---------------------------------------------------------------------------
// Packages
// ---------------------------------------------------------------------------

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

function packageFields(fd: FormData) {
  const name = text(fd, "name", 120);
  if (!name) throw new Error("The name cannot be blank");
  const price = Number(fd.get("price_inr"));
  if (!Number.isInteger(price) || price < 0) throw new Error("The price must be a whole number of rupees (0 or more)");
  const mrpRaw = text(fd, "mrp_inr", 12);
  const mrp = mrpRaw === "" ? null : Number(mrpRaw);
  if (mrp !== null && (!Number.isInteger(mrp) || mrp < 0)) throw new Error("The MRP must be a whole number of rupees, or blank");
  const daysRaw = text(fd, "validity_days", 8);
  const days = daysRaw === "" ? null : Number(daysRaw);
  if (days !== null && (!Number.isInteger(days) || days < 1)) throw new Error("Validity must be a number of days, or blank");
  const till = text(fd, "valid_till", 10);
  if (till && !/^\d{4}-\d{2}-\d{2}$/.test(till)) throw new Error("The last day is not a date");
  return {
    basic: {
      name,
      name_hi: text(fd, "name_hi", 120),
      price_inr: price,
      mrp_inr: mrp,
      validity_days: days,
      description: text(fd, "description", 600),
      is_published: fd.get("is_published") === "on",
      sort_order: Number(fd.get("sort_order") ?? 0) || 0,
    },
    validTill: till || null,
  };
}

/** create or save: a package's price, validity and the sections it opens. */
export async function packageAction(_prev: SaveState | null, fd: FormData): Promise<SaveState> {
  return attempt("Package", async () => {
    await requireAdmin(BASE);
    const what = text(fd, "do", 10);
    const { basic, validTill } = packageFields(fd);
    const sections = ids(fd, "sections");
    const supabase = createAdminClient();
    const seriesId = id(fd, "series");
    const seriesSlug = text(fd, "series_slug", 80);

    let packageId: string;
    if (what === "create") {
      const tree = await loadSeriesTree();
      if (!tree?.some((s) => s.id === seriesId && s.slug === seriesSlug)) throw new Error("That series no longer exists");
      const slug = slugify(`${seriesSlug}-${basic.name}`) || `package-${Date.now()}`;
      // Custom to begin with: the database then says what kind the ticked sections make it.
      // And off sale to begin with: it goes on sale below, once what it opens is saved,
      // so a failure half way can never leave a package on sale that opens nothing.
      const { data, error } = await supabase.from("packages").insert({ slug, exam: seriesSlug, kind: "custom", ...basic, is_published: false }).select("id").single();
      if (error) throw new Error(/duplicate/i.test(error.message) ? `A package with the address "${slug}" already exists: give this one another name` : error.message);
      packageId = (data as { id: string }).id;
    } else if (what === "save") {
      packageId = id(fd, "package");
      const { data, error } = await supabase.from("packages").update({ ...basic, updated_at: new Date().toISOString() }).eq("id", packageId).select("id");
      if (error) throw new Error(error.message);
      if (!data?.length) throw new Error("That package no longer exists");
    } else {
      throw new Error("Unknown button");
    }

    await series.savePackageExtras(packageId, { seriesId: what === "save" && UUID.test(text(fd, "package_series", 40)) ? text(fd, "package_series", 40) : seriesId, validTill });
    await series.setPackageSections(packageId, sections);
    if (what === "create" && basic.is_published) {
      const { error } = await supabase.from("packages").update({ is_published: true }).eq("id", packageId);
      if (error) throw new Error(error.message);
    }
    packagesChanged();
    refresh(fd);
    revalidatePath("/admin/packages");
    revalidatePath("/packages");
    revalidatePath("/");
    await logAction(what === "create" ? "Package created" : "Package saved", `${basic.name} ₹${basic.price_inr} · opens ${sections.length} ${sections.length === 1 ? "section" : "sections"}${basic.is_published ? "" : " · not on sale"}`);
    const opens = sections.length === 0 ? "it opens nothing yet: tick its sections" : `opens ${sections.length} ${sections.length === 1 ? "section" : "sections"}`;
    return `${what === "create" ? "created" : "saved"}, ${basic.is_published ? "on sale" : "not on sale"} · ${opens}`;
  });
}

import { revalidateTag } from "next/cache";
import { CBT_TAG } from "./rules";

/**
 * Every cached CBT read (the list of tests, each published paper, its key,
 * the count of students) carries one tag. The panel calls this after any
 * change, so students see a newly published test at once and not when the
 * cache next runs out.
 */
export function cbtChanged(): void {
  revalidateTag(CBT_TAG);
}

import { Tabs } from "@/components/admin/series/ui";

/**
 * The two tabs above Test papers: one exam on each.
 *
 * ALP's tab is the page as it always was. Station Master has its own
 * list, since its five tests and their upload forms are not ALP's. The
 * count on a tab is how many papers that exam has.
 */
export function ExamTabs({ current, alp, asm }: { current: "alp" | "asm"; alp: number; asm: number }) {
  return (
    // The tabs bring their own space above, which the top of a page does not need.
    <div className="-mt-4 mb-5">
      <Tabs
        label="Which exam"
        tabs={[
          { href: "/admin/papers", label: "RRB ALP", count: alp, active: current === "alp" },
          { href: "/admin/papers?exam=asm", label: "Station Master", count: asm, active: current === "asm" },
        ]}
      />
    </div>
  );
}

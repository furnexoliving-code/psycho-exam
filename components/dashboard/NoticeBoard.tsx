import type { Notice } from "@/lib/notices";

/**
 * The institute's notices, at the top of the dashboard: a quiet cream
 * note with a saffron edge, so a notice is seen without out-shouting the
 * welcome block under it. Nothing moves on it. Nothing when the board is
 * empty.
 */
export function NoticeBoard({ notices }: { notices: Notice[] }) {
  if (notices.length === 0) return null;
  return (
    <section className="relative mb-4 overflow-hidden rounded-2xl border border-amber-200 bg-[#fffbf2] shadow-soft" aria-label="Notice board">
      <div className="absolute inset-y-0 left-0 w-1 bg-brand-saffron" aria-hidden="true" />
      <div className="flex flex-col gap-2 px-4 py-3 pl-5 sm:flex-row sm:items-start sm:gap-4 sm:px-5 sm:pl-6">
        <div className="flex shrink-0 items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[16px] ring-1 ring-amber-200" aria-hidden="true">
            📢
          </span>
          <div className="leading-tight">
            <div className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-amber-900">Notice board</div>
            <div className="text-[11px] font-semibold text-amber-800" lang="hi">सूचना पट्ट</div>
          </div>
        </div>
        <ul className="min-w-0 flex-1 divide-y divide-amber-200/70 sm:pt-0.5">
          {notices.map((n) => (
            <li key={n.id} className="py-1.5 first:pt-0 last:pb-0">
              {n.en && <p className="break-words text-[13.5px] font-semibold leading-snug text-brand-ink">{n.en}</p>}
              {n.hi && <p className="break-words text-[13px] leading-snug text-gray-700" lang="hi">{n.hi}</p>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

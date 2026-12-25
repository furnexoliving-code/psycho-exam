/** What an action answered, as the form shows it: one green line, or a red box with what must be put right. */
export function Said({ outcome, className = "" }: { outcome: { ok: boolean; message: string; list?: string[] } | null; className?: string }) {
  if (!outcome) return null;
  if (outcome.ok) {
    return (
      <p role="status" className={`text-[13px] font-semibold text-green-700 ${className}`}>
        ✓ {outcome.message}
      </p>
    );
  }
  const list = outcome.list ?? [];
  return (
    <div role="alert" className={`rounded border border-red-300 bg-red-50 px-3 py-2 text-[13px] text-red-800 ${className}`}>
      <p className="font-semibold">✕ {outcome.message}</p>
      {list.length > 0 && (
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          {list.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

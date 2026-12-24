"use client";

import { useState } from "react";
import type { PrepChoice } from "@/lib/series/student";

/**
 * "Which exam are you preparing for?", as the sign-up form and the profile
 * page ask it: one chip per test series, more than one may be chosen, and
 * the trade is asked once a CBT series is among them.
 *
 * The answer is held here and sent by hidden fields named "prep", not by
 * the chips themselves: a form is cleared when its action returns (and the
 * sign-up form is sent twice, once for the code), and a cleared checkbox
 * would look ticked while sending nothing.
 */
export function PrepFields({ choices, picked: first = [], trade: firstTrade = "", required = false }: { choices: PrepChoice[]; picked?: string[]; trade?: string; required?: boolean }) {
  const [picked, setPicked] = useState<string[]>(() => first.filter((slug) => choices.some((c) => c.slug === slug)));
  const [trade, setTrade] = useState(firstTrade);
  const toggle = (slug: string) => setPicked((old) => (old.includes(slug) ? old.filter((s) => s !== slug) : [...old, slug]));
  const askTrade = choices.some((c) => c.cbt && picked.includes(c.slug));

  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 block text-[13.5px] font-bold text-slate-800">
        Which exam are you preparing for? {required && <span className="text-red-600">*</span>}
        <span className="mt-0.5 block text-[12px] font-medium text-slate-500" lang="hi">
          किस परीक्षा की तैयारी कर रहे हैं? एक से ज़्यादा भी चुन सकते हैं।
        </span>
      </legend>
      {/* Tells the server the question was on the form it received. */}
      <input type="hidden" name="prep_asked" value="1" />
      {picked.map((slug) => (
        <input key={slug} type="hidden" name="prep" value={slug} />
      ))}
      <div className="flex flex-wrap gap-2">
        {choices.map((c) => {
          const on = picked.includes(c.slug);
          return (
            <button
              key={c.slug}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(c.slug)}
              className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-left text-[14px] font-semibold leading-snug transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-royal/40 ${
                on ? "border-brand-navy bg-brand-navy text-white shadow-soft" : "border-slate-300 bg-white text-slate-800 hover:border-brand-royal hover:bg-brand-mist"
              }`}
            >
              <span aria-hidden="true" className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-[12px] font-black ${on ? "border-white/70 bg-white text-brand-navy" : "border-slate-400 bg-white text-transparent"}`}>
                ✓
              </span>
              <span className="min-w-0 break-words">{c.name}</span>
              {c.soon && <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide ${on ? "bg-white/20 text-white" : "bg-amber-100 text-amber-900"}`}>Soon</span>}
            </button>
          );
        })}
      </div>
      {askTrade && (
        <label className="mt-3 block">
          <span className="mb-1.5 block text-[13.5px] font-bold text-slate-800">
            Your trade <span className="font-medium text-slate-500">(optional)</span>
          </span>
          {/* 16px text: a smaller field makes an iPhone zoom the whole page when it is tapped. */}
          <input
            name="trade"
            value={trade}
            onChange={(e) => setTrade(e.target.value)}
            type="text"
            maxLength={40}
            autoComplete="off"
            placeholder="e.g. Fitter, Electrician"
            className="min-h-[48px] w-full max-w-md rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-[16px] text-slate-900 placeholder:text-slate-400 focus:border-brand-royal focus:outline-none focus:ring-2 focus:ring-brand-royal/25"
          />
          <span className="mt-1.5 block text-[12px] text-slate-500" lang="hi">
            ट्रेड वाले पेपर (Part B) के लिए। जैसे: फिटर, इलेक्ट्रीशियन।
          </span>
        </label>
      )}
    </fieldset>
  );
}

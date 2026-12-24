"use client";

import { SaveForm } from "@/components/admin/SaveForm";
import { updateMyPrep } from "@/app/dashboard/actions";
import { BTN_NAVY } from "@/components/student/ui";
import { PrepFields } from "@/components/PrepFields";
import { SAVED_NOTE } from "@/components/NameForm";
import type { PrepChoice } from "@/lib/series/student";

/** The profile page's "Preparing for" card: the same question the sign-up form asks, theirs to change at any time. */
export function PrepForm({ choices, picked, trade }: { choices: PrepChoice[]; picked: string[]; trade: string }) {
  return (
    <SaveForm action={updateMyPrep} submitLabel="Save" className={SAVED_NOTE} buttonClassName={`${BTN_NAVY} disabled:opacity-60`}>
      <PrepFields choices={choices} picked={picked} trade={trade} />
      <p className="mt-2 text-[12.5px] leading-relaxed text-gray-600">
        We show you the tests of these exams first.
        <span className="block" lang="hi">
          जो परीक्षा आप चुनेंगे, उसके टेस्ट आपको पहले दिखेंगे।
        </span>
      </p>
    </SaveForm>
  );
}

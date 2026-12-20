import Link from "@/components/Link";
import { BlockTitle, BTN_NAVY, CARD } from "@/components/student/ui";

/**
 * The door to the CBT-2 practice section, on the dashboard under the
 * welcome block. It only says what the section is and links to it: it
 * shows no figure, so it reads nothing and costs no query. The dashboard
 * decides whether to draw it (the section's launch switch).
 */
export function CbtCard() {
  return (
    <section className={`${CARD} mt-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5`}>
      <div className="min-w-0 flex-1">
        <BlockTitle emoji="📘" title="ALP CBT-2 Practice" hindi="ALP CBT-2 अभ्यास" />
        <p className="mt-2 text-[13.5px] leading-relaxed text-gray-700">Part A and Part B practice sets in English and Hindi, on a screen like the real exam.</p>
        <p className="mt-0.5 text-[12.5px] leading-relaxed text-gray-600" lang="hi">
          भाग A और भाग B के अभ्यास सेट, हिंदी और अंग्रेज़ी में, असली परीक्षा जैसी स्क्रीन पर।
        </p>
      </div>
      <Link href="/cbt" className={`${BTN_NAVY} w-full shrink-0 sm:w-auto`}>
        Open CBT-2 practice <span aria-hidden="true">→</span>
      </Link>
    </section>
  );
}

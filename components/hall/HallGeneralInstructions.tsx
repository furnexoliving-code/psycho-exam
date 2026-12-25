import type { GeneralInstructions, PaletteStatus } from "@/lib/hall/instructions";
import { PaletteLegend } from "./HallPalette";

/** The numbers the hall draws inside its small pictures of the palette. They are samples, not counts of any paper. */
const SAMPLE_COUNT: Record<PaletteStatus, number> = { Answered: 4, "Not Answered": 6, "Not Visited": 20 };

/** The three names the text holds in square brackets where the hall's page shows a small picture of a button. */
const TOKEN = /(\[\(i\) Group Instructions\]|\[\(i\) Instructions\]|\[\(i\)\])/;

/** The hall prints the English half in a serif face. */
const SERIF = { fontFamily: "'Times New Roman', Times, serif" };

/**
 * The general instructions of an exam, as the hall's page prints them: the
 * whole of the Hindi first, then the whole of the English, each with its
 * title and its numbered lists. Only the body: the screen that shows it
 * puts its own bar and its own way out round it.
 */
export function HallGeneralInstructions({ text }: { text: GeneralInstructions }) {
  return (
    <div className="mx-auto max-w-[760px] px-5 pb-8 pt-5 text-black">
      {(["hi", "en"] as const).map((lang) => (
        <section key={lang} lang={lang} className={lang === "en" ? "mt-10 border-t border-[#dddddd] pt-8" : ""} style={lang === "en" ? SERIF : undefined}>
          <h2 className={`text-center font-bold ${lang === "en" ? "text-[18px] uppercase" : "text-[20px]"}`}>{text.title[lang]}</h2>
          {text.parts.map((part) => (
            <div key={part.heading.en} className="mt-5">
              <h3 className={`font-bold ${lang === "en" ? "text-[17px]" : "text-[18px]"}`}>{part.heading[lang]}</h3>
              <ol className="mt-3 space-y-1.5 pl-[54px]">
                {part.points.map((point, i) => (
                  <li key={i} className={`relative text-[17px] leading-[30px] sm:text-justify ${lang === "hi" ? "sm:text-[18px]" : ""}`}>
                    <span className="absolute -left-[30px] top-0">{i + 1}.</span>
                    <Sentence text={point[lang]} />
                    {point.legend && (
                      <span className="mt-3 block pb-2 text-left">
                        <PaletteLegend rows={point.legend.map((status) => ({ status, count: SAMPLE_COUNT[status] }))} />
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

/** A sentence with its bracketed button names drawn as the small pictures the hall shows in their place. */
function Sentence({ text }: { text: string }) {
  return (
    <>
      {text.split(TOKEN).map((piece, i) => {
        if (piece === "[(i)]") return <TabIcon key={i} />;
        if (piece === "[(i) Group Instructions]") return <ButtonPicture key={i} label="Group Instructions" />;
        if (piece === "[(i) Instructions]") return <ButtonPicture key={i} label="Instructions" />;
        return <span key={i}>{piece}</span>;
      })}
    </>
  );
}

/** A picture of one of the two buttons at the right end of the dark strip. It only shows what to look for; it is no button. */
function ButtonPicture({ label }: { label: string }) {
  return (
    <span className="mx-1 inline-flex items-center gap-1.5 whitespace-nowrap bg-[#343434] px-2 py-[3px] align-middle font-exam text-[12px] font-bold leading-none text-white">
      <span className="flex h-[15px] w-[15px] items-center justify-center rounded-full bg-[#62abe2] text-[10px] italic text-white" aria-hidden="true">
        i
      </span>
      {label}
    </span>
  );
}

/** A picture of the icon beside the test's name on its blue tab. */
function TabIcon() {
  return (
    <span className="mx-1 inline-flex h-[22px] w-[24px] items-center justify-center bg-[#1380b4] align-middle" role="img" aria-label="the i icon">
      <span className="flex h-[15px] w-[15px] items-center justify-center rounded-full bg-[#8fc7ee] font-exam text-[10px] font-bold italic leading-none text-white" aria-hidden="true">
        i
      </span>
    </span>
  );
}

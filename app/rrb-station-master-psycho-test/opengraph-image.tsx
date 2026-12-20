import { examPage, type ExamPage } from "@/lib/seo/exams";
import { OG_SIZE, examOgImage } from "@/lib/seo/og";

const PAGE = examPage("rrb-station-master-psycho-test") as ExamPage;

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = PAGE.h1;

export default function Image() {
  return examOgImage(PAGE);
}

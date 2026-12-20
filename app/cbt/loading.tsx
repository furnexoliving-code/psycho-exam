import { PageSkeleton } from "@/components/student/PageSkeleton";

/** Shown the instant a CBT practice page is asked for, until its tests arrive. */
export default function Loading() {
  return <PageSkeleton cards={6} />;
}

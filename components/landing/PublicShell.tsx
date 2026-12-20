import type { ReactNode } from "react";
import { PublicFooter, PublicHeader } from "@/components/landing/LandingPage";
import { brand } from "@/lib/fonts/brand";

/**
 * The frame of every public page: the public typeface over the whole
 * page, the header with its menu, and the footer. The page puts its own
 * dark band (<PageHero>) and its <main> between them.
 */
export function PublicShell({ children, tone = "white" }: { children: ReactNode; tone?: "white" | "mist" }) {
  return (
    <div className={`${brand.variable} flex min-h-screen flex-col font-brand text-slate-900 ${tone === "mist" ? "bg-brand-mist" : "bg-white"}`}>
      <PublicHeader />
      {children}
      <PublicFooter />
    </div>
  );
}

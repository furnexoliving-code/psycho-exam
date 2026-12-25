"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * A menu that drops from a button in the panel's top bar. It is a plain
 * <details>, so it opens even before the page's script has loaded; the
 * script adds what a menu is expected to do: it closes when a link in it
 * is followed, when the page changes, on a press outside it and on Escape.
 */
export function DropMenu({
  summary,
  summaryClass,
  panelClass,
  className = "",
  children,
}: {
  /** What the button shows. */
  summary: React.ReactNode;
  summaryClass: string;
  panelClass: string;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname]);

  useEffect(() => {
    const outside = (e: PointerEvent) => {
      const menu = ref.current;
      if (menu?.open && e.target instanceof Node && !menu.contains(e.target)) menu.open = false;
    };
    const escape = (e: KeyboardEvent) => {
      const menu = ref.current;
      if (e.key !== "Escape" || !menu?.open) return;
      menu.open = false;
      menu.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);

  return (
    <details
      ref={ref}
      className={`relative ${className}`}
      onClick={(e) => {
        // A link followed inside the menu: the page under it changes, so the menu steps aside.
        if (e.target instanceof Element && e.target.closest("a[href]") && ref.current) ref.current.open = false;
      }}
    >
      <summary className={summaryClass}>{summary}</summary>
      <div className={panelClass}>{children}</div>
    </details>
  );
}

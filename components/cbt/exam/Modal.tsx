"use client";

import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";

/**
 * Keeps the Tab key inside a box that is open over the page, and lets
 * Escape close it when it may be closed. Without this a keyboard walks
 * out of the dialog into the test behind it, which nobody can see.
 */
export function holdFocus(event: KeyboardEvent<HTMLElement>, onEscape?: () => void): void {
  if (event.key === "Escape" && onEscape) {
    event.preventDefault();
    onEscape();
    return;
  }
  if (event.key !== "Tab") return;
  const stops = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button:not([disabled]), select:not([disabled]), input:not([disabled]), a[href]"));
  if (stops.length === 0) {
    event.preventDefault();
    return;
  }
  const first = stops[0];
  const last = stops[stops.length - 1];
  const at = document.activeElement;
  if (event.shiftKey && (at === first || at === event.currentTarget)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && at === last) {
    event.preventDefault();
    first.focus();
  }
}

/**
 * The exam screen's dialog: a white box over the dimmed test. Its own
 * part scrolls when a small phone cannot show all of it, so its buttons
 * are never pushed off the screen.
 */
export function Modal({ titleId, alert = false, onEscape, children }: { titleId: string; alert?: boolean; onEscape?: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // A dialog with no button to land on yet still takes the focus, so a screen reader announces it.
    if (box.current && !box.current.contains(document.activeElement)) box.current.focus();
  }, []);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-3 font-exam">
      <div
        ref={box}
        role={alert ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={(event) => holdFocus(event, onEscape)}
        className="flex max-h-full w-full max-w-[620px] flex-col overflow-hidden rounded-[6px] bg-white text-[#111827] shadow-xl outline-none"
      >
        {children}
      </div>
    </div>
  );
}

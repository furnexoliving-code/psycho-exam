"use client";

import { startTransition, useEffect, useState } from "react";

/**
 * A second look for React once the server has answered.
 *
 * A form here is sent as a server action, and the answer brings the page
 * with it, in pieces. React draws the new page as the pieces come in. With
 * the React this Next.js carries, a piece that lands at the wrong moment
 * of that drawing goes unnoticed: React is left waiting for it though it
 * has come, and looks again only when something else on the page changes.
 * Until then the form stays grey on "Saving…", although the save itself
 * went through at once.
 *
 * Measured on a production build, on pages of 50 KB and more: most saves
 * hung, and stayed so for as long as the page was left alone; one state
 * change anywhere on the page freed each of them within 30 ms. An answer
 * that arrives in one piece never hangs, and neither does a development
 * build, which is how this went unseen.
 *
 * So this is that "something else": a state change that draws nothing,
 * made when an answer has arrived in full and a few more times shortly
 * after (a slow phone may still be drawing the page then). Where React
 * was not waiting, it changes nothing.
 *
 * The change is marked as one that can wait (a transition), and has to
 * be. When the answer is a redirect, React draws once more with every
 * update that is waiting, and an urgent one among them makes Next.js
 * keep the old page for that drawing. Measured on sign-up with an urgent
 * change here: the form stayed on screen and the student never reached
 * the dashboard.
 *
 * It costs a few empty renders of this one component per answer, and
 * nothing while the page is idle: no timer runs between answers.
 */
export function SecondLook() {
  const [, look] = useState(0);

  useEffect(() => {
    const timers = new Set<number>();
    let last = -1000;
    /** A look now and again at each of these delays; calls that come in a burst count as one. */
    const lookAfter = (delays: number[]) => {
      const now = performance.now();
      if (now - last < 30) return;
      last = now;
      for (const ms of delays) {
        const id = window.setTimeout(() => {
          timers.delete(id);
          startTransition(() => look((n) => n + 1));
        }, ms);
        timers.add(id);
      }
    };

    // The answer of a server action, or a page fetched by the router, has arrived to its last byte.
    let observer: PerformanceObserver | null = null;
    try {
      observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as PerformanceResourceTiming[]) {
          if (entry.initiatorType !== "fetch") continue;
          let url: URL;
          try {
            url = new URL(entry.name);
          } catch {
            continue;
          }
          // This site's own pages only: not the files of the build, and not the API routes, which bring no page.
          if (url.origin !== window.location.origin || url.pathname.startsWith("/_next/") || url.pathname.startsWith("/api/")) continue;
          lookAfter([0, 100, 400, 1500, 4000]);
          break;
        }
      });
      observer.observe({ type: "resource" });
    } catch {
      // A browser that does not report this: the watch on forms below still works.
    }

    // And without that report: a form was sent, so an answer is on its way.
    const sent = () => {
      last = -1000;
      lookAfter([600, 1500, 3500, 7000, 12000]);
    };
    document.addEventListener("submit", sent, true);

    return () => {
      observer?.disconnect();
      document.removeEventListener("submit", sent, true);
      for (const id of timers) window.clearTimeout(id);
      timers.clear();
    };
  }, []);

  return null;
}

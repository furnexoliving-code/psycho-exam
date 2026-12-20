"use client";

import { useEffect, useState } from "react";

/** The moment the countdown was started, read off both of the browser's clocks. */
export interface Clock {
  mono: number;
  wall: number;
}

export function startClock(): Clock {
  return { mono: performance.now(), wall: Date.now() };
}

/**
 * Whole seconds gone since the clock was started.
 *
 * The countdown is run by the monotonic clock, which the student cannot
 * set, so putting the device's clock back gains no time. But on a phone
 * that clock stops while the phone sleeps: a screen that locked for five
 * minutes over a sum worked on paper would leave the countdown showing
 * five minutes the server no longer gives, and the attempt would come in
 * late and unranked. The wall clock does not stop, so the larger of the
 * two readings is the time gone. The price is that a device clock put
 * FORWARD in the middle of a test ends it sooner; it can never add time.
 */
export function secondsGone(clock: Clock): number {
  const mono = performance.now() - clock.mono;
  const wall = Date.now() - clock.wall;
  return Math.floor(Math.max(mono, wall, 0) / 1000);
}

/** 5400 -> "1:30:00", 299 -> "04:59": hours only while there are any, as the console shows it. */
export function countdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** The countdown turns red from here down. */
const LAST_MINUTES_SEC = 300;

/**
 * The time left. A component of its own, so that the second going by
 * redraws these few digits and not a palette of two hundred buttons.
 *
 * It counts down from what the server said was left when it made the
 * page. Until the browser has started its clock (the page as the server
 * sent it, before its script runs) it shows that figure standing still.
 */
export function ExamTimer({ clock, secondsLeft, onTimeUp }: { clock: Clock | null; secondsLeft: number; onTimeUp: () => void }) {
  const [left, setLeft] = useState(secondsLeft);

  useEffect(() => {
    if (!clock) return;
    let timer = 0;
    const tick = () => {
      const now = Math.max(0, secondsLeft - secondsGone(clock));
      setLeft(now);
      if (now > 0) return;
      window.clearInterval(timer);
      onTimeUp();
    };
    // Four looks a second: a timer that fires a little late then never skips a digit.
    timer = window.setInterval(tick, 250);
    tick();
    return () => window.clearInterval(timer);
  }, [clock, secondsLeft, onTimeUp]);

  const urgent = left <= LAST_MINUTES_SEC;
  return (
    <div
      role="timer"
      aria-label={`Time left ${countdown(left)}`}
      className={`flex shrink-0 flex-col items-center rounded-[4px] px-2.5 py-1 leading-none lg:flex-row lg:gap-2 lg:px-3.5 lg:py-2 ${urgent ? "bg-[#c62828] text-white" : "bg-white text-[#0d2a6b]"}`}
    >
      <span className="text-[10px] font-semibold uppercase tracking-wide lg:text-[12px]">Time Left</span>
      <span className="mt-1 min-w-[66px] text-center text-[17px] font-bold tabular-nums lg:mt-0 lg:min-w-[80px] lg:text-[20px]">{countdown(left)}</span>
    </div>
  );
}

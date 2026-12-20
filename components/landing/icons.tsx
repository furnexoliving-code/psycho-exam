/**
 * The public pages' line icons: drawn here as SVG paths, so they cost no
 * request, take the colour of the text around them and stay sharp at any
 * size. One stroke weight throughout.
 */
const PATHS = {
  // The exams
  train: ["M7 3h10a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z", "M4 11h16", "M12 3v8", "M8.5 14.5h.01", "M15.5 14.5h.01", "M8 18l-2 3", "M16 18l2 3"],
  signal: ["M12 13v8", "M8 21h8", "M12 13a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z", "M8.5 8a5 5 0 0 0 0 7", "M15.5 8a5 5 0 0 1 0 7", "M5.6 5.2a9 9 0 0 0 0 12.6", "M18.4 5.2a9 9 0 0 1 0 12.6"],
  route: ["M6 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"],
  metro: ["M9 4l3-2 3 2", "M8 4h8a4 4 0 0 1 4 4v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V8a4 4 0 0 1 4-4z", "M4 12h16", "M8.5 15h.01", "M15.5 15h.01", "M9 18l-2 4", "M15 18l2 4"],
  book: ["M2 4h7a3 3 0 0 1 3 3v13a2.5 2.5 0 0 0-2.5-2.5H2z", "M22 4h-7a3 3 0 0 0-3 3v13a2.5 2.5 0 0 1 2.5-2.5H22z"],
  // The five tests
  memory: ["M4 4h6v6H4z", "M14 4h6v6h-6z", "M4 14h6v6H4z", "M14 14h6v6h-6z"],
  compass: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M15.5 8.5l-2 5-5 2 2-5z"],
  cube: ["M12 2l9 5v10l-9 5-9-5V7z", "M12 22V12", "M21 7l-9 5-9-5"],
  eye: ["M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"],
  bolt: ["M13 2L4 14h7l-1 8 9-12h-7z"],
  // What the portal gives
  check: ["M5 12.5l4.5 4.5L19 7.5"],
  x: ["M6 6l12 12", "M18 6L6 18"],
  arrow: ["M5 12h14", "M13 6l6 6-6 6"],
  shield: ["M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5z", "M8.5 12l2.5 2.5 4.5-5"],
  clock: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M12 6v6l4 2"],
  chart: ["M4 20V10", "M10 20V4", "M16 20v-7", "M22 20H2"],
  languages: ["M4 5h9", "M8.5 3v2", "M11 5c0 4-3 7-7 8", "M6 9c1 2.5 3.5 4 6 4", "M13 21l4-10 4 10", "M14.5 17.5h5"],
  devices: ["M3 5h13v9H3z", "M1 17h17", "M18 9h4a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1z"],
  gift: ["M4 11h16v10H4z", "M2 7h20v4H2z", "M12 7v14", "M12 7c-1.5-4-6-4-6-1.5S9 7 12 7z", "M12 7c1.5-4 6-4 6-1.5S15 7 12 7z"],
  menu: ["M4 7h16", "M4 12h16", "M4 17h16"],
  chevron: ["M9 6l6 6-6 6"],
  phone: ["M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"],
  pin: ["M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z", "M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"],
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "h-5 w-5", strokeWidth = 1.9 }: { name: IconName; className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

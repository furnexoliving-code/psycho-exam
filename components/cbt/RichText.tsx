import type { ReactNode } from "react";

/**
 * A question's text on screen. Plain text, with the two things a maths or
 * science question cannot do without: a raised and a lowered part.
 *
 *   x^2      x^{10}      H_2O      a_{n+1}
 *
 * A line break in the text is a line break on screen. Nothing typed in the
 * panel is ever treated as HTML, so a question cannot carry a script.
 */
export function RichText({ text, className }: { text: string; className?: string }) {
  const lines = text.split(/\r?\n/);
  return (
    <span className={className}>
      {lines.map((line, i) => (
        <span key={i}>
          {i > 0 && <br />}
          {inline(line)}
        </span>
      ))}
    </span>
  );
}

/** A caret or an underscore, then one letter or digit, or a group in braces. */
const MARK = /([\^_])(?:\{([^{}]*)\}|([A-Za-z0-9+\-−]))/g;

function inline(line: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  for (const m of line.matchAll(MARK)) {
    const at = m.index ?? 0;
    // An underscore between two words is a blank to fill ("the ___ of"), not a lowered part.
    if (m[1] === "_" && (at === 0 || /[\s_]/.test(line[at - 1]))) continue;
    if (at > last) out.push(line.slice(last, at));
    const body = m[2] ?? m[3] ?? "";
    out.push(m[1] === "^" ? <sup key={n++}>{body}</sup> : <sub key={n++}>{body}</sub>);
    last = at + m[0].length;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

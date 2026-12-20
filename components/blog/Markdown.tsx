import Link from "@/components/Link";
import type { ReactNode } from "react";

/**
 * A small Markdown renderer for the articles: headings, paragraphs,
 * bullet and numbered lists, quotes, pictures, links, bold, italic and
 * inline code. It builds React elements, never raw HTML, so nothing an
 * author types can become a script. Anything it does not know is shown
 * as plain text.
 */
export function Markdown({ text }: { text: string }) {
  return <>{blocks(text).map((b, i) => render(b, i))}</>;
}

type Block =
  | { kind: "h"; level: number; text: string }
  | { kind: "p"; text: string }
  | { kind: "ul"; items: string[] }
  | { kind: "ol"; items: string[] }
  | { kind: "quote"; text: string }
  | { kind: "img"; alt: string; src: string }
  | { kind: "hr" }
  | { kind: "box"; title: string; lines: string[]; buttons: { label: string; href: string }[] };

function blocks(text: string): Block[] {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const out: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const t = line.trim();
    if (!t) {
      i++;
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(t);
    if (h) {
      out.push({ kind: "h", level: h[1].length, text: h[2] });
      i++;
      continue;
    }
    if (/^(---|\*\*\*)$/.test(t)) {
      out.push({ kind: "hr" });
      i++;
      continue;
    }
    // A highlighted box with a button: ":::box", then a "# title" line, text lines and
    // link lines "[label](address)" that become buttons, closed by ":::".
    if (/^:::\s*box\s*$/i.test(t)) {
      i++;
      const title: string[] = [];
      const body: string[] = [];
      const buttons: { label: string; href: string }[] = [];
      while (i < lines.length && !/^:::\s*$/.test(lines[i].trim())) {
        const l = lines[i].trim();
        i++;
        if (!l) continue;
        const h = /^#{1,4}\s+(.*)$/.exec(l);
        if (h) {
          title.push(h[1]);
          continue;
        }
        const btn = /^\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)$/.exec(l);
        if (btn) {
          buttons.push({ label: btn[1], href: btn[2] });
          continue;
        }
        body.push(l);
      }
      i++;
      out.push({ kind: "box", title: title.join(" "), lines: body, buttons });
      continue;
    }
    const img = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(t);
    if (img) {
      out.push({ kind: "img", alt: img[1], src: img[2] });
      i++;
      continue;
    }
    if (/^[-*]\s+/.test(t)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i++;
      }
      out.push({ kind: "ul", items });
      continue;
    }
    if (/^\d+[.)]\s+/.test(t)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ""));
        i++;
      }
      out.push({ kind: "ol", items });
      continue;
    }
    if (/^>\s?/.test(t)) {
      const parts: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
        parts.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      out.push({ kind: "quote", text: parts.join(" ") });
      continue;
    }
    // A paragraph runs to the next blank line or block.
    const parts: string[] = [];
    while (i < lines.length) {
      const s = lines[i].trim();
      if (!s || /^(#{1,4})\s+/.test(s) || /^[-*]\s+/.test(s) || /^\d+[.)]\s+/.test(s) || /^>\s?/.test(s) || /^!\[/.test(s) || /^(---|\*\*\*)$/.test(s) || /^:::/.test(s)) break;
      parts.push(s);
      i++;
    }
    out.push({ kind: "p", text: parts.join(" ") });
  }
  return out;
}

function render(b: Block, key: number): ReactNode {
  switch (b.kind) {
    case "h": {
      const cls =
        b.level <= 2
          ? "mt-12 scroll-mt-24 text-[24px] font-extrabold leading-tight tracking-tight text-slate-900 sm:text-[27px]"
          : b.level === 3
            ? "mt-8 scroll-mt-24 text-[19.5px] font-bold leading-snug text-slate-900"
            : "mt-6 scroll-mt-24 text-[17px] font-bold text-slate-900";
      const id = slugOf(b.text);
      if (b.level <= 2) return <h2 key={key} id={id} className={cls}>{inline(b.text)}</h2>;
      if (b.level === 3) return <h3 key={key} id={id} className={cls}>{inline(b.text)}</h3>;
      return <h4 key={key} id={id} className={cls}>{inline(b.text)}</h4>;
    }
    case "p":
      return <p key={key} className="mt-4 text-[16.5px] leading-[1.8] text-slate-700 sm:text-[17px]">{inline(b.text)}</p>;
    case "ul":
      return (
        <ul key={key} className="mt-4 list-disc space-y-2 pl-6 text-[16.5px] leading-[1.75] text-slate-700 marker:text-brand-saffron sm:text-[17px]">
          {b.items.map((it, j) => <li key={j}>{inline(it)}</li>)}
        </ul>
      );
    case "ol":
      return (
        <ol key={key} className="mt-4 list-decimal space-y-2 pl-6 text-[16.5px] leading-[1.75] text-slate-700 marker:font-bold marker:text-brand-navy sm:text-[17px]">
          {b.items.map((it, j) => <li key={j}>{inline(it)}</li>)}
        </ol>
      );
    case "quote":
      return <blockquote key={key} className="mt-6 rounded-r-2xl border-l-4 border-brand-saffron bg-[#fff6e8] px-5 py-4 text-[16.5px] font-medium leading-relaxed text-slate-800">{inline(b.text)}</blockquote>;
    case "img":
      // eslint-disable-next-line @next/next/no-img-element
      return <img key={key} src={safeUrl(b.src) ?? ""} alt={b.alt} loading="lazy" className="mt-6 w-full rounded-2xl ring-1 ring-brand-line" />;
    case "hr":
      return <hr key={key} className="my-10 border-brand-line" />;
    case "box":
      return (
        <aside key={key} className="mt-8 rounded-3xl bg-brand-mist p-5 shadow-soft ring-2 ring-brand-navy/80 sm:p-7">
          {b.title && <p className="text-[21px] font-extrabold leading-tight tracking-tight text-brand-navy">{inline(b.title)}</p>}
          {b.lines.map((l, j) => (
            <p key={j} className="mt-2 text-[15.5px] leading-relaxed text-slate-700">{inline(l)}</p>
          ))}
          {b.buttons.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-3">
              {b.buttons.map((bt, j) => {
                const href = safeUrl(bt.href);
                if (!href) return null;
                const cls = j === 0 ? "rounded-xl bg-brand-navy px-5 py-3 text-[15px] font-bold text-white shadow-soft transition hover:bg-brand-deep" : "rounded-xl border border-brand-line bg-white px-5 py-3 text-[15px] font-bold text-brand-navy transition hover:border-brand-navy/40";
                // Files and other sites open in a new tab; pages of this site stay in it.
                return !href.startsWith("/") || /\.(pdf|png|jpe?g)$/i.test(href) ? (
                  <a key={j} href={href} target="_blank" rel="noopener" className={cls}>{bt.label}</a>
                ) : (
                  <Link key={j} href={href} className={cls}>{bt.label}</Link>
                );
              })}
            </div>
          )}
        </aside>
      );
  }
}

/** Bold, italic, code, links and pictures inside a line. */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  // A link's address may hold one level of brackets, as the railway's notice addresses do.
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\((?:[^()\s]|\([^()\s]*\))+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith("**")) out.push(<b key={k++} className="font-bold text-slate-900">{tok.slice(2, -2)}</b>);
    else if (tok.startsWith("`")) out.push(<code key={k++} className="rounded-md bg-brand-mist px-1.5 py-0.5 text-[15px] ring-1 ring-brand-line">{tok.slice(1, -1)}</code>);
    else if (tok.startsWith("*")) out.push(<i key={k++}>{tok.slice(1, -1)}</i>);
    else {
      const link = /^\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)$/.exec(tok);
      if (link) {
        const href = safeUrl(link[2]);
        if (!href) out.push(link[1]);
        else if (href.startsWith("/")) out.push(<Link key={k++} href={href} className="font-semibold text-brand-navy underline underline-offset-2">{link[1]}</Link>);
        else out.push(<a key={k++} href={href} className="font-semibold text-brand-navy underline underline-offset-2" rel="noopener">{link[1]}</a>);
      } else out.push(tok);
    }
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Only web addresses and paths on this site; anything else is dropped. */
function safeUrl(raw: string): string | null {
  if (raw.startsWith("/")) return raw.startsWith("//") ? null : raw;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

function slugOf(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

/** The headings of an article, for a table of contents. */
export function headingsOf(text: string): { id: string; text: string }[] {
  return blocks(text)
    .filter((b): b is Extract<Block, { kind: "h" }> => b.kind === "h" && b.level <= 2)
    .map((b) => ({ id: slugOf(b.text), text: b.text }));
}

import type { ReactNode } from "react";

/** **bold** only; everything else stays plain text. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={i} className="font-semibold text-white">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    ),
  );
}

/** Small Markdown subset (headings, lists, quotes, paragraphs) built as React nodes: never HTML. */
export function Markdown({ children }: { children: string }) {
  const blocks = children.replace(/\r/g, "").split(/\n(?=#{1,6} |[-*] |\d+\. )|\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="space-y-3 text-sm leading-relaxed text-ink-300">
      {blocks.map((b, i) => {
        const heading = b.match(/^#{1,6} (.*)/);
        if (heading) return <h3 key={i} className="pt-2 font-display text-base font-bold text-white">{inline(heading[1])}</h3>;
        const item = b.match(/^([-*]|\d+\.) ([\s\S]*)/);
        if (item)
          return (
            <p key={i} className="flex gap-2 pl-1">
              <span aria-hidden>{/\d/.test(item[1]) ? item[1] : "•"}</span>
              <span>{inline(item[2].replace(/\n\s*/g, " "))}</span>
            </p>
          );
        if (b.startsWith(">"))
          return (
            <blockquote key={i} className="border-l-2 border-amber-400/50 pl-3 text-amber-200">
              {inline(b.replace(/^> ?/gm, "").replace(/\n/g, " "))}
            </blockquote>
          );
        return <p key={i}>{inline(b.replace(/\n/g, " "))}</p>;
      })}
    </div>
  );
}

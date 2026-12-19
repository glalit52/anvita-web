"use client";
import { Fragment } from "react";
import { cn } from "@/lib/utils";

/** Renders the small markdown subset our generated documents use: #/## headings, "- " bullets, paragraphs. */
export function DocPreview({ text, className }: { text: string; className?: string }) {
  const blocks = text.split(/\n{2,}/);
  return (
    <div className={cn("flex flex-col gap-2 text-[13px] leading-relaxed break-words", className)}>
      {blocks.map((b, i) => {
        if (b.startsWith("# ")) return <h3 key={i} className="text-[16px] font-semibold tracking-tight">{b.slice(2)}</h3>;
        if (b.startsWith("## ")) return <h4 key={i} className="mt-1 text-[13.5px] font-semibold">{b.slice(3)}</h4>;
        if (b.trim() === "---") return <hr key={i} className="border-border" />;
        const lines = b.split("\n");
        if (lines.every((l) => l.startsWith("- ")))
          return (
            <ul key={i} className="list-disc pl-5">
              {lines.map((l, j) => (
                <li key={j}>{l.slice(2)}</li>
              ))}
            </ul>
          );
        return (
          <p key={i} className="text-muted-foreground">
            {lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {l}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

/** A small titled block used inside tabs. */
export function SubHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-3 mt-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h3 className="text-[15px] font-semibold">{title}</h3>
        {description && <p className="mt-0.5 text-[12.5px] text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export const counselNote = "Timers follow the CERT-In Directions (2022) and our reading of the DPDP Rules 2025. They are configurable — confirm them with your counsel.";

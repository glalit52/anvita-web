"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { PageContainer } from "@/components/shell/app-shell";
import { PageHeader } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useSetting } from "@/lib/store";
import { CHANGELOG, LATEST_CHANGE, type ChangelogEntry } from "@/lib/changelog";

const tone: Record<ChangelogEntry["tag"], "success" | "info" | "danger" | "outline"> = { New: "success", Improved: "info", Security: "danger", Fixed: "outline" };

export default function WhatsNewPage() {
  const [seen, setSeen] = useSetting("whatsNew.seen", "");
  // Remember what was unseen when the page opened, then mark everything read.
  const [unseenFrom] = useState(seen);
  useEffect(() => {
    if (seen !== LATEST_CHANGE) setSeen(LATEST_CHANGE);
  }, [seen, setSeen]);
  const firstSeenIdx = unseenFrom ? CHANGELOG.findIndex((c) => c.id === unseenFrom) : -1;
  const byDate = CHANGELOG.reduce<Record<string, ChangelogEntry[]>>((acc, c) => ((acc[c.date] ??= []).push(c), acc), {});

  return (
    <PageContainer className="max-w-3xl">
      <PageHeader title="What's new" description="Everything we've shipped in Anvita, newest first." />
      <div className="mt-6 flex flex-col gap-8">
        {Object.entries(byDate).map(([date, items]) => (
          <section key={date}>
            <h2 className="text-[12px] font-medium uppercase tracking-wide text-muted-foreground">{new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</h2>
            <div className="mt-2 flex flex-col gap-3">
              {items.map((c) => {
                const fresh = firstSeenIdx === -1 ? !unseenFrom : CHANGELOG.indexOf(c) < firstSeenIdx;
                return (
                  <Card key={c.id} className="p-4" data-testid="changelog-entry">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={tone[c.tag]}>{c.tag}</Badge>
                      {fresh && <span className="text-[11px] font-medium text-primary">Unread</span>}
                    </div>
                    <h3 className="mt-2 text-[15px] font-semibold">{c.title}</h3>
                    <p className="mt-1 text-[13px] text-muted-foreground">{c.body}</p>
                    {c.href && (
                      <Link href={c.href} className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline">
                        {c.cta ?? "Open"} <ArrowRight className="size-3.5" />
                      </Link>
                    )}
                  </Card>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </PageContainer>
  );
}

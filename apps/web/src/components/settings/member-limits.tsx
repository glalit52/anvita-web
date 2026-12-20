"use client";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { SettingRow } from "@/components/settings-section";
import { isLive } from "@/lib/api";
import { useApp, useSetting } from "@/lib/store";
import { demoUsage, limitFor, readLimits, type LimitAction, type MemberLimits } from "@/lib/limits";
import { formatCredits } from "@/lib/utils";

/** Per-person monthly credit limits — Viktor only offers these on Enterprise; Anvita has them on every plan. */
export function MemberLimitsCard() {
  const members = useApp((s) => s.members);
  const role = useApp((s) => s.workspaceInfo.role);
  const [raw, setRaw] = useSetting("billing.memberLimits", "");
  const saved = useMemo(() => readLimits(raw), [raw]);
  const [draft, setDraft] = useState<MemberLimits | null>(null);
  const l = draft ?? saved;
  const canEdit = !isLive() || role === "owner" || role === "admin";
  const active = members.map((m, i) => ({ m, i })).filter(({ m }) => m.status === "active");

  if (isLive()) {
    return (
      <Card className="p-5 text-[13px] text-muted-foreground" data-testid="member-limits">
        <p className="font-medium text-foreground">Limits per person</p>
        <p className="mt-1">Monthly credit limits for each member need the backend — coming soon. The workspace limit above already applies.</p>
      </Card>
    );
  }

  const set = (patch: Partial<MemberLimits>) => setDraft({ ...l, ...patch });
  const setOverride = (id: string, v: string) => {
    const overrides = { ...l.overrides };
    if (v === "") delete overrides[id];
    else overrides[id] = Number(v);
    set({ overrides });
  };
  const save = () => {
    setRaw(JSON.stringify(l));
    setDraft(null);
    useApp.getState().log("billing.member_limits_updated", `default ${l.defaultLimit || "none"} · ${Object.keys(l.overrides).length} overrides · ${l.action}`);
    toast.success("Limits per person saved");
  };

  return (
    <Card data-testid="member-limits">
      <SettingRow title="Default limit per person (credits / month)" description="Applies to everyone without their own limit below. 0 = no limit.">
        <Input inputMode="numeric" className="w-36" aria-label="Default limit per person" disabled={!canEdit} value={String(l.defaultLimit)} onChange={(e) => set({ defaultLimit: Number(e.target.value.replace(/\D/g, "") || 0) })} />
      </SettingRow>
      <SettingRow title="When someone reaches their limit" description="Scheduled Workers keep running; this applies to tasks people start.">
        <Select aria-label="When someone reaches their limit" disabled={!canEdit} value={l.action} onChange={(e) => set({ action: e.target.value as LimitAction })} className="w-60">
          <option value="ask">Ask an admin for more</option>
          <option value="stop">Stop until next month</option>
        </Select>
      </SettingRow>
      <div className="border-b border-border px-5 py-3">
        <p className="flex items-center gap-2 text-[13px] font-medium">
          <Users className="size-4 text-muted-foreground" /> This month by person
        </p>
        <div className="mt-2 flex flex-col divide-y divide-border">
          {active.map(({ m, i }) => {
            const used = demoUsage(m, i);
            const limit = limitFor(l, m.id);
            const pct = limit ? Math.min(100, (used / limit) * 100) : 0;
            return (
              <div key={m.id} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 py-2 sm:grid-cols-[minmax(0,1fr)_9rem_8rem]">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium">{m.name}</p>
                  <p className="truncate text-[11.5px] text-muted-foreground">{m.role} · {formatCredits(used)} used{limit ? ` of ${formatCredits(limit)}` : ""}</p>
                </div>
                <div className="order-last col-span-2 sm:order-none sm:col-span-1">
                  {limit ? <Progress value={pct} tone={pct >= 100 ? "danger" : pct >= 80 ? "warning" : "primary"} /> : <Badge variant="outline">No limit</Badge>}
                </div>
                <Input
                  inputMode="numeric"
                  className="h-8 w-32 justify-self-end"
                  aria-label={`Limit for ${m.name}`}
                  placeholder={l.defaultLimit ? `Default ${formatCredits(l.defaultLimit)}` : "No limit"}
                  disabled={!canEdit}
                  value={m.id in l.overrides ? String(l.overrides[m.id]) : ""}
                  onChange={(e) => setOverride(m.id, e.target.value.replace(/\D/g, ""))}
                />
              </div>
            );
          })}
        </div>
      </div>
      {canEdit && (
        <div className="flex justify-end gap-2 px-5 py-3">
          <Button variant="ghost" size="sm" disabled={!draft} onClick={() => setDraft(null)}>
            Discard
          </Button>
          <Button size="sm" disabled={!draft} onClick={save}>
            Save limits
          </Button>
        </div>
      )}
    </Card>
  );
}

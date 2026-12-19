"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Download, RefreshCw, Upload } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/tabs";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { downloadCSV } from "@/lib/download";
import { useApp } from "@/lib/store";
import { evidenceCoverage, evidenceDue, evidenceState, fmtDate, useCompliance, useNow } from "@/lib/compliance";
import { SubHeader } from "./shared";

type Filter = "all" | "attention" | "auto" | "upload";

export function EvidenceLibrary() {
  const controls = useCompliance((s) => s.controls);
  const collect = useCompliance((s) => s.collect);
  const log = useApp((s) => s.log);
  const now = useNow(60000);
  const [filter, setFilter] = useState<Filter>("all");
  const cov = evidenceCoverage(controls, now);

  const rows = controls.flatMap((c) => c.evidence.map((e) => ({ c, e, state: evidenceState(e, now) })));
  const list = rows.filter((r) => (filter === "all" ? true : filter === "attention" ? r.state !== "fresh" : r.e.source === filter));
  const attention = rows.filter((r) => r.state !== "fresh").length;

  return (
    <div>
      <SubHeader
        title="SOC 2 / ISO 27001 evidence"
        description={`${controls.length} controls mapped to SOC 2 trust services criteria and ISO/IEC 27001:2022 Annex A. Items marked “auto” are collected by Anvita from your workspace. ${cov.fresh} of ${cov.total} items are fresh.`}
        actions={
          <Button
            variant="outline"
            onClick={() => {
              downloadCSV(
                `kesar-foods-evidence-index-${new Date().toISOString().slice(0, 10)}.csv`,
                rows.map(({ c, e, state }) => ({ soc2: c.soc2, iso27001: c.iso, control: c.title, evidence: e.name, source: e.source, owner: e.owner, collected: e.collectedAt?.slice(0, 10) ?? "", freshnessDays: e.freshnessDays, refreshBy: evidenceDue(e)?.slice(0, 10) ?? "", status: state })),
                ["soc2", "iso27001", "control", "evidence", "source", "owner", "collected", "freshnessDays", "refreshBy", "status"],
              );
              log("compliance.evidence.exported", `${rows.length} evidence items`);
            }}
          >
            <Download /> Export evidence index
          </Button>
        }
      />
      <div className="mb-3">
        <Segmented<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: `All (${rows.length})` },
            { value: "attention", label: `Needs attention (${attention})` },
            { value: "auto", label: "Auto" },
            { value: "upload", label: "Upload" },
          ]}
        />
      </div>
      <Card>
        <Table>
          <THead>
            <tr>
              <TH>Control</TH>
              <TH>Evidence</TH>
              <TH>Owner</TH>
              <TH>Freshness</TH>
              <TH className="relative">
                <span className="sr-only">Actions</span>
              </TH>
            </tr>
          </THead>
          <tbody>
            {list.map(({ c, e, state }) => {
              const due = evidenceDue(e);
              return (
                <TR key={e.id} data-testid={`evidence-${e.id}`} data-state={state}>
                  <TD className="min-w-48">
                    <p className="font-medium">{c.title}</p>
                    <p className="text-[12px] text-muted-foreground">
                      SOC 2 {c.soc2} · ISO {c.iso}
                    </p>
                  </TD>
                  <TD className="min-w-48">
                    <p>{e.name}</p>
                    <Badge variant={e.source === "auto" ? "primary" : "outline"} className="mt-0.5">
                      {e.source === "auto" ? "Auto" : "Upload"}
                    </Badge>
                  </TD>
                  <TD className="whitespace-nowrap">{e.owner}</TD>
                  <TD className="whitespace-nowrap">
                    <Badge variant={state === "fresh" ? "success" : state === "stale" ? "warning" : "danger"}>{state === "fresh" ? "Fresh" : state === "stale" ? "Stale" : "Missing"}</Badge>
                    <p className="mt-0.5 text-[12px] text-muted-foreground">
                      {e.collectedAt ? `Collected ${fmtDate(e.collectedAt)}` : "Never collected"}
                      {due && ` · refresh by ${fmtDate(due)}`}
                    </p>
                  </TD>
                  <TD className="text-right">
                    <Button
                      size="sm"
                      variant={state === "fresh" ? "ghost" : "outline"}
                      aria-label={`${e.source === "auto" ? "Collect now" : "Mark collected"}: ${e.name}`}
                      onClick={() => {
                        collect(c.id, e.id);
                        toast.success(`${e.name} ${e.source === "auto" ? "collected" : "marked collected"}`);
                      }}
                    >
                      {e.source === "auto" ? <RefreshCw /> : <Upload />} {e.source === "auto" ? "Collect now" : "Mark collected"}
                    </Button>
                  </TD>
                </TR>
              );
            })}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}

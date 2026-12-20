"use client";
import { useEffect, useState } from "react";
import { FileText, Gauge, ShieldAlert, ShieldCheck, Users } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/misc";
import { SectionHeader } from "@/components/settings-section";
import { ComplianceOverview } from "@/components/compliance/overview";
import { ConsentNotices } from "@/components/compliance/notices";
import { PrincipalRequests } from "@/components/compliance/requests";
import { BreachRegister } from "@/components/compliance/breaches";
import { EvidenceLibrary } from "@/components/compliance/evidence";
import { useComplianceHydration } from "@/lib/compliance";
import { isLive } from "@/lib/api";

const tabs = [
  { value: "overview", label: "Overview", icon: Gauge },
  { value: "notices", label: "Consent notices", icon: FileText },
  { value: "requests", label: "Requests", icon: Users },
  { value: "breaches", label: "Breaches", icon: ShieldAlert },
  { value: "evidence", label: "Evidence", icon: ShieldCheck },
];

export default function CompliancePage() {
  useComplianceHydration();
  const [mounted, setMounted] = useState(false);
  const [tab, setTab] = useState("overview");
  useEffect(() => {
    const h = window.location.hash.slice(1);
    if (tabs.some((t) => t.value === h)) setTab(h);
    setMounted(true);
  }, []);
  const go = (t: string) => {
    setTab(t);
    window.history.replaceState(null, "", `#${t}`);
  };

  return (
    <>
      <SectionHeader title="Compliance" description="DPDP Act consent, data-principal rights and breaches, CERT-In reporting, and SOC 2 / ISO 27001 evidence." />
      {isLive() ? (
        <EmptyState
          icon={<ShieldCheck />}
          title="Compliance records need the backend"
          description="Consent notices, data-principal requests, the breach register and evidence aren't stored by this server yet. They work in demo mode; the endpoints the backend needs are listed in docs/backend-requests.md (section 6)."
        />
      ) : !mounted ? (
        <div className="h-64 animate-pulse rounded-xl bg-muted" aria-hidden />
      ) : (
        <Tabs value={tab} onValueChange={go}>
          <TabsList className="overflow-x-auto scrollbar-thin" aria-label="Compliance sections">
            {tabs.map((t) => (
              <TabsTrigger key={t.value} value={t.value} className="shrink-0">
                <t.icon /> {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="overview">
            <ComplianceOverview onTab={go} />
          </TabsContent>
          <TabsContent value="notices">
            <ConsentNotices />
          </TabsContent>
          <TabsContent value="requests">
            <PrincipalRequests />
          </TabsContent>
          <TabsContent value="breaches">
            <BreachRegister />
          </TabsContent>
          <TabsContent value="evidence">
            <EvidenceLibrary />
          </TabsContent>
        </Tabs>
      )}
    </>
  );
}

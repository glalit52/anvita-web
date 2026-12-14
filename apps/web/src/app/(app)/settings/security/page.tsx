"use client";
import { toast } from "sonner";
import { Check, Download, Globe2, Laptop, Smartphone } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { confirm } from "@/components/ui/confirm";
import { SectionHeader, SettingRow } from "@/components/settings-section";
import { useApp, useSetting } from "@/lib/store";
import { downloadFile } from "@/lib/download";
import { isLive } from "@/lib/api";
import { LiveSecurity } from "@/components/settings/security-policies";
import { SupportAccess } from "@/components/settings/support-access";
import { ComplianceMode } from "@/components/settings/compliance-mode";

const sessions = [
  { id: "s1", device: "Chrome on macOS", where: "Mumbai, IN · 49.36.••.12", when: "Active now", current: true, icon: Laptop },
  { id: "s2", device: "Anvita for iOS", where: "Mumbai, IN · 106.51.••.3", when: "2 hours ago", icon: Smartphone },
  { id: "s3", device: "Edge on Windows", where: "Pune, IN · 117.99.••.40", when: "3 days ago", icon: Laptop },
];

const docs: Record<string, { file: string; body: string }> = {
  "SOC 2 Type II": {
    file: "Anvita-SOC2-Type-II-summary.md",
    body: "# Anvita AI — SOC 2 Type II (summary)\n\nPeriod: 1 Apr 2026 – 30 Sep 2026\nAuditor: Independent CPA firm\nOpinion: Unqualified\n\nTrust services criteria: Security, Availability, Confidentiality.\n\nThe full report is available under NDA from security@anvita.ai.\n",
  },
  "ISO 27001": {
    file: "Anvita-ISO-27001-certificate.md",
    body: "# Anvita AI — ISO/IEC 27001:2022\n\nScope: Design, development and operation of the Anvita AI platform.\nCertificate valid until: 2029-06-30.\n",
  },
  "DPDP Act 2023": {
    file: "Anvita-Data-Processing-Agreement-IN.md",
    body: "# Data Processing Agreement — India (DPDP Act 2023)\n\nData fiduciary: Kesar Foods Pvt Ltd\nData processor: Anvita AI\n\n1. Processing only on documented instructions.\n2. Data stored and processed in India (Mumbai).\n3. Consent records retained for audit.\n4. Breach notification within 72 hours.\n5. Deletion on request within 30 days.\n",
  },
  GDPR: {
    file: "Anvita-GDPR-DPA.md",
    body: "# Data Processing Addendum — GDPR\n\nStandard Contractual Clauses (2021/914) incorporated.\nEU region (Frankfurt) available for EU personal data.\nSub-processor list: https://anvita.ai/subprocessors\n",
  },
};

export default function SecurityPage() {
  const [scim, setScim] = useSetting<boolean>("security.scim", true);
  const [domain, setDomain] = useSetting<boolean>("security.domainCapture", true);
  const [session, setSession] = useSetting<string>("security.sessionHours", "12");
  const [mfa, setMfa] = useSetting<boolean>("security.mfa", true);
  const [pii, setPii] = useSetting<boolean>("security.piiRedaction", true);
  const [retention, setRetention] = useSetting<string>("security.retentionDays", "180");
  const [ipAllow, setIpAllow] = useSetting<boolean>("security.ipAllowlist", false);
  const [revoked, setRevoked] = useSetting<string>("security.revokedSessions", "");
  const log = useApp((s) => s.log);
  const revokedIds = revoked.split(",").filter(Boolean);

  const saved = (label: string) => toast.success(`${label} updated`);

  return (
    <>
      <SectionHeader title="Security & SSO" description="Identity, data residency and compliance controls." />
      {((
        <>
          <LiveSecurity />
          <ComplianceMode />
          <SupportAccess />
        </>
      ))}
      <h3 className="mb-3 mt-8 text-[15px] font-semibold">Compliance</h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["SOC 2 Type II", "Report available"],
          ["ISO 27001", "Certified"],
          ["DPDP Act 2023", "DPA + consent logs"],
          ["GDPR", "EU region available"],
        ].map(([t, d]) => (
          <div key={t} className="rounded-xl border border-border bg-card p-4">
            <p className="text-[13.5px] font-medium">{t}</p>
            <p className="text-[12px] text-muted-foreground">{d}</p>
            <Button
              variant="link"
              size="sm"
              className="mt-2 h-auto text-[12px]"
              onClick={() => {
                downloadFile(docs[t].file, docs[t].body, "text/markdown;charset=utf-8");
                log("compliance.document.downloaded", t);
              }}
            >
              <Download className="size-3.5" /> Download
            </Button>
          </div>
        ))}
      </div>
    </>
  );
}

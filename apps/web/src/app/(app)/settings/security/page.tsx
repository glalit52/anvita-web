import { SectionHeader } from "@/components/settings-section";
import { LiveSecurity } from "@/components/settings/security-policies";
import { SupportAccess } from "@/components/settings/support-access";
import { ComplianceMode } from "@/components/settings/compliance-mode";

export default function SecurityPage() {
  return (
    <>
      <SectionHeader title="Security & SSO" description="Manage workspace identity, data controls and support access." />
      <LiveSecurity />
      <ComplianceMode />
      <SupportAccess />
    </>
  );
}

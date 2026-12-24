import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Operator, SupportLink } from "@/components/marketing/legal-page";
import { brand, legal, siteOrigin } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: `Privacy Policy | ${brand.fullName}` },
  description: `How ${brand.publisher} collects, uses, shares and protects personal data in ${brand.name}, and the rights you have.`,
  alternates: siteOrigin ? { canonical: siteOrigin + "/privacy" } : undefined,
};

const processors: [string, string][] = [
  ["Cloud hosting (Railway)", "Runs the application, database and background jobs."],
  ["AI model providers (Anthropic by default)", "Generate chat replies and Worker steps from the content of each request. A workspace can choose to use its own model keys instead."],
  ["Search indexing (Voyage AI or OpenAI, when enabled)", "Turns knowledge-base documents into search vectors."],
  ["Email delivery (Resend)", "Sends sign-in, invite, approval and billing emails."],
  ["Payments (Razorpay, Stripe)", "Process payments. We never see or store full card numbers."],
  ["Sign-in providers (Google, Microsoft, your SAML identity provider)", "Verify your identity when you choose single sign-on."],
  ["Apps your workspace connects", "Receive and return the data your Workers read and write, under the permissions you grant."],
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={<>
        <p>This policy explains how <Operator /> (&ldquo;we&rdquo;) handles personal data in {brand.name}. It applies to our website and to the {brand.name} application.</p>
        <p className="mt-3">For data that customers put into their workspaces (for example emails, documents and records from connected apps), the customer decides why and how it is processed and we process it on their instructions. Questions about that data are best directed to the organisation that runs your workspace.</p>
      </>}
      sections={[
        { id: "collect", title: "Data we collect", body: <>
          <ul>
            <li><strong>Account data:</strong> name, email address, job title, language, time zone, phone number if you add one for approvals, and a hashed password or single sign-on identity.</li>
            <li><strong>Workspace content:</strong> chats, files, knowledge documents, Worker definitions, memories, approvals and the data your Workers read from or write to connected apps.</li>
            <li><strong>Connection credentials:</strong> access tokens and API keys for apps you connect, stored encrypted.</li>
            <li><strong>Billing data:</strong> plan, invoices, GSTIN and billing address you enter, and payment status from our payment providers.</li>
            <li><strong>Usage and security data:</strong> sign-in sessions, IP address, device and browser details, audit logs, run traces and credit usage.</li>
          </ul>
        </> },
        { id: "use", title: "How we use it", body: <>
          <ul>
            <li>to provide the service: run chats and Workers, deliver approvals and notifications, and keep your workspace in sync;</li>
            <li>to secure the service: authenticate you, detect abuse, enforce your workspace&rsquo;s policies and keep audit logs;</li>
            <li>to bill for the service and meet tax and accounting obligations;</li>
            <li>to support you when you contact us; and</li>
            <li>to improve reliability and features using aggregated, de-identified usage measurements.</li>
          </ul>
          <p>We do not sell personal data, use it for third-party advertising, or use workspace content to train AI models.</p>
        </> },
        { id: "basis", title: "Legal basis and consent", body: <>
          <p>We process account data to perform our contract with you, and to comply with law. Where we rely on consent (for example optional notifications), you can withdraw it at any time in Settings. Under India&rsquo;s Digital Personal Data Protection Act, 2023, customers are the data fiduciaries for their workspace content and we act as their data processor.</p>
        </> },
        { id: "sharing", title: "Who we share it with", body: <>
          <p>We use the following service providers to run {brand.name}. They may only use data to provide their service to us.</p>
          <ul>{processors.map(([who, why]) => <li key={who}><strong>{who}:</strong> {why}</li>)}</ul>
          <p>We may also disclose data where the law requires it, to protect people from harm, or as part of a merger or acquisition with the same protections as this policy.</p>
        </> },
        { id: "transfers", title: "Where data is processed", body: <>
          <p>Some of our providers process data outside India. Where they do, we rely on their contractual commitments to protect it, and we comply with any transfer restrictions notified under Indian law.</p>
        </> },
        { id: "retention", title: "How long we keep it", body: <>
          <ul>
            <li>Workspace content is kept until it is deleted by a user, removed by the workspace&rsquo;s retention setting (Settings → Security), or the workspace is deleted.</li>
            <li>When a workspace is deleted, it can be restored for 7 days and is then permanently erased.</li>
            <li>When you delete your account, your profile and sign-in data are erased; content you created in a workspace stays with that workspace.</li>
            <li>Invoices and payment records are kept for as long as tax law requires.</li>
          </ul>
        </> },
        { id: "security", title: "Security", body: <>
          <p>We use encryption in transit, encryption of stored credentials, database-level tenant isolation, role-based access, rate limiting, audit logs, and optional two-step verification, single sign-on, SCIM and IP allowlists. No system is perfectly secure; if a breach affects your personal data we will notify you and the authorities as the law requires.</p>
        </> },
        { id: "rights", title: "Your rights", body: <>
          <p>You can:</p>
          <ul>
            <li>see and correct your profile in Settings → Profile;</li>
            <li>delete your account in Settings → Profile, and (as an admin) export or delete a workspace in Settings;</li>
            <li>ask for a summary of the personal data we hold about you, or its correction or erasure;</li>
            <li>withdraw consent and manage notifications; and</li>
            <li>nominate another person to exercise these rights on your behalf, and raise a grievance with us or, under the DPDP Act, with the Data Protection Board of India.</li>
          </ul>
          <p>Write to <SupportLink /> to make a request. We may need to verify your identity first.</p>
        </> },
        { id: "grievance", title: "Grievance Officer", body: <>
          <p>
            {legal.grievanceOfficer ? <>Our Grievance Officer is {legal.grievanceOfficer}. </> : null}
            Contact: <a href={`mailto:${legal.grievanceEmail}`}>{legal.grievanceEmail}</a>{legal.address ? <>, {legal.address}</> : null}. We acknowledge complaints within 24 hours and aim to resolve them within 15 days.
          </p>
        </> },
        { id: "cookies", title: "Cookies and local storage", body: <>
          <p>We use only what the service needs: your sign-in session is kept in your browser&rsquo;s local storage, and a small cookie tells our website whether you are signed in so it can show the right page. We do not use advertising or cross-site tracking cookies.</p>
        </> },
        { id: "children", title: "Children", body: <p>{brand.name} is a business service and is not meant for anyone under 18. We do not knowingly collect children&rsquo;s data.</p> },
        { id: "changes", title: "Changes", body: <p>We will post any changes here and update the date above. For significant changes we will also tell workspace owners by email or in the product.</p> },
        { id: "contact", title: "Contact", body: <p>Privacy questions: <SupportLink />. See also our <Link href="/terms">Terms of Service</Link>.</p> },
      ]}
    />
  );
}

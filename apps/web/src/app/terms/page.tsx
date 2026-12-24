import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Operator, SupportLink } from "@/components/marketing/legal-page";
import { brand, legal, siteOrigin } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: `Terms of Service | ${brand.fullName}` },
  description: `The terms that govern use of ${brand.name}, ${brand.publisher}'s platform for AI workers.`,
  alternates: siteOrigin ? { canonical: siteOrigin + "/terms" } : undefined,
};

const courts = legal.jurisdiction ? `the courts at ${legal.jurisdiction}` : "the competent courts in India";

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      intro={<p>These Terms of Service (&ldquo;Terms&rdquo;) govern your use of {brand.name}, a service operated by <Operator /> (&ldquo;we&rdquo;, &ldquo;us&rdquo;). By creating an account or using {brand.name} you agree to these Terms on behalf of yourself and, if you use it for an organisation, that organisation (&ldquo;Customer&rdquo;). If you have a signed agreement with us, that agreement prevails where it differs from these Terms.</p>}
      sections={[
        { id: "service", title: "The service", body: <>
          <p>{brand.name} lets your team chat with an AI assistant, build AI Workers that run multi-step workflows, connect business applications, and review sensitive actions before they happen. We may improve, change or retire features over time; we will give reasonable notice before removing a feature that a paid plan depends on.</p>
        </> },
        { id: "accounts", title: "Accounts and workspaces", body: <>
          <ul>
            <li>You must give accurate sign-up information and keep your password and second factor secure. You are responsible for activity under your account.</li>
            <li>A workspace belongs to the Customer. Workspace owners and admins control membership, roles, connected apps, policies and billing.</li>
            <li>You must be at least 18 years old and able to enter into a binding contract.</li>
          </ul>
        </> },
        { id: "acceptable-use", title: "Acceptable use", body: <>
          <p>You will not use {brand.name} to:</p>
          <ul>
            <li>break any law, or infringe anyone&rsquo;s rights, including privacy and intellectual property rights;</li>
            <li>send spam or unsolicited messages, or contact people who have not agreed to hear from you;</li>
            <li>process data you have no right to process, including special categories of personal data without a lawful basis;</li>
            <li>attempt to access other customers&rsquo; data, probe or disrupt the service, or bypass usage limits or security controls;</li>
            <li>create malware, or content that is abusive, deceptive or harmful; or</li>
            <li>make fully automated decisions with legal or similarly significant effects on people without human review.</li>
          </ul>
          <p>We may suspend use that breaks this section, and will tell you why unless the law or an urgent security risk prevents it.</p>
        </> },
        { id: "customer-data", title: "Your data", body: <>
          <p>The content you and your connected apps put into {brand.name} (&ldquo;Customer Data&rdquo;) belongs to the Customer. You give us permission to host, process and transmit Customer Data only to provide, secure and support the service, as described in our <Link href="/privacy">Privacy Policy</Link>. We do not sell Customer Data.</p>
          <p>Admins can export workspace data and delete the workspace from Settings at any time. You are responsible for having the rights and consents needed for the data you bring and for the actions your AI Workers take in connected apps.</p>
        </> },
        { id: "ai-output", title: "AI output", body: <>
          <p>AI models can be wrong, incomplete or out of date. Output is generated for you and you are responsible for reviewing it before relying on it or letting a Worker act on it. Use approval steps for actions that send messages, move money, change records or otherwise need human judgement. Output is not legal, financial, medical or other professional advice.</p>
        </> },
        { id: "third-party", title: "Connected apps and third-party services", body: <>
          <p>When you connect an app (for example Gmail, Slack or HubSpot), you authorise {brand.name} to access it with the permissions you grant, and that app&rsquo;s own terms apply to your use of it. We are not responsible for third-party services, their availability or how they handle data. You can disconnect an app at any time in Integrations.</p>
        </> },
        { id: "fees", title: "Plans, fees and taxes", body: <>
          <ul>
            <li>Paid plans and credit top-ups are charged in advance at the prices shown on our <Link href="/pricing">pricing page</Link> or in your order. Prices exclude GST and other applicable taxes, which are added at checkout.</li>
            <li>Subscriptions renew automatically each month or year until cancelled. Cancelling takes effect at the end of the paid period.</li>
            <li>Credits are used as the service does AI work. Plan credits are added at the start of each billing period (yearly plans receive twelve months of credits up front) and top-up credits are added when payment completes.</li>
            <li>Refunds are covered by our <Link href="/refunds">Cancellation and Refund Policy</Link>.</li>
            <li>If a payment fails or is reversed, we may move the workspace to the free plan or pause paid features until it is resolved.</li>
          </ul>
        </> },
        { id: "ip", title: "Intellectual property", body: <>
          <p>We own {brand.name}, its software, templates and documentation. Subject to these Terms, we grant the Customer a non-exclusive, non-transferable right to use the service during the subscription. Feedback you give us may be used to improve the service without obligation to you. Workers, prompts and documents you create remain Customer Data.</p>
        </> },
        { id: "confidentiality", title: "Confidentiality and security", body: <>
          <p>Each party will protect the other&rsquo;s confidential information with reasonable care and use it only for the purposes of these Terms. We maintain technical and organisational security measures appropriate to the service, including encryption of stored credentials, tenant isolation, role-based access, audit logs and optional single sign-on and two-step verification.</p>
        </> },
        { id: "termination", title: "Suspension and termination", body: <>
          <p>You may stop using {brand.name} at any time and delete your account or workspace from Settings. We may suspend or terminate access for material breach of these Terms that is not fixed within 15 days of notice, or immediately where required by law or to prevent serious harm. After a workspace is deleted, its data is permanently removed after a short grace period, except where we must keep records by law (for example tax invoices).</p>
        </> },
        { id: "warranties", title: "Disclaimers", body: <>
          <p>We provide {brand.name} &ldquo;as is&rdquo; and &ldquo;as available&rdquo;. To the extent the law allows, we disclaim implied warranties of merchantability, fitness for a particular purpose and non-infringement, and we do not promise that the service or AI output will be error-free or uninterrupted.</p>
        </> },
        { id: "liability", title: "Limitation of liability", body: <>
          <p>To the extent the law allows, neither party is liable for indirect, incidental, special or consequential losses, or for lost profits, revenue or data, and each party&rsquo;s total liability arising from these Terms is limited to the fees the Customer paid us in the 12 months before the claim. These limits do not apply to the Customer&rsquo;s payment obligations, a party&rsquo;s fraud, or liability that cannot be limited by law.</p>
        </> },
        { id: "law", title: "Governing law", body: <>
          <p>These Terms are governed by the laws of India. Disputes will be subject to the exclusive jurisdiction of {courts}.</p>
        </> },
        { id: "changes", title: "Changes to these Terms", body: <>
          <p>We may update these Terms. For material changes we will notify workspace owners by email or in the product at least 30 days in advance; continued use after that date means you accept the updated Terms.</p>
        </> },
        { id: "contact", title: "Contact", body: <>
          <p>Questions about these Terms: <SupportLink />. See also our <Link href="/contact">contact page</Link>.</p>
        </> },
      ]}
    />
  );
}

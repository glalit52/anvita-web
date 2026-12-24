import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Operator, SupportLink } from "@/components/marketing/legal-page";
import { brand, siteOrigin } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: `Cancellation & Refund Policy | ${brand.fullName}` },
  description: `How to cancel a ${brand.name} subscription, when refunds apply and how long they take.`,
  alternates: siteOrigin ? { canonical: siteOrigin + "/refunds" } : undefined,
};

export default function RefundsPage() {
  return (
    <LegalPage
      title="Cancellation & Refund Policy"
      intro={<p>This policy applies to {brand.name} subscriptions and credit top-ups bought from <Operator />. It forms part of our <Link href="/terms">Terms of Service</Link>.</p>}
      sections={[
        { id: "cancel", title: "Cancelling a subscription", body: <>
          <p>A workspace owner or billing admin can cancel at any time in Settings → Billing. Cancelling stops the next renewal: the workspace keeps its plan and credits until the end of the period already paid for, then moves to the free Starter plan. Your data is not deleted when you cancel. You can resume a cancelled subscription before the period ends.</p>
        </> },
        { id: "refunds", title: "When we refund", body: <>
          <p>Subscription fees are charged in advance and are not refunded for partly used periods. We refund in full:</p>
          <ul>
            <li>duplicate charges for the same order;</li>
            <li>a renewal charged after you had cancelled;</li>
            <li>a charge for a plan or top-up that was not delivered to your workspace because of an error on our side; and</li>
            <li>anything else where the law requires a refund.</li>
          </ul>
          <p>Credit top-ups are not refundable once bought, except in the cases above. Where we refund a top-up, the matching credits are removed from the workspace.</p>
        </> },
        { id: "downgrades", title: "Plan changes", body: <p>Upgrades take effect when payment completes. Downgrades and cancellations take effect at the end of the current billing period, so you keep what you paid for until then.</p> },
        { id: "how", title: "How to request a refund", body: <>
          <p>Email <SupportLink /> from the workspace owner&rsquo;s address within 30 days of the charge, with the workspace name and the invoice number or payment reference (shown in Settings → Billing). We reply within 2 working days.</p>
        </> },
        { id: "timing", title: "Refund timing", body: <p>Approved refunds are issued to the original payment method within 5–7 working days. Your bank or card issuer may take a few more days to show it.</p> },
        { id: "delivery", title: "Delivery", body: <p>{brand.name} is an online service with no physical goods. Plans and credits are delivered to your workspace as soon as payment completes, and an invoice is available in Settings → Billing.</p> },
      ]}
    />
  );
}

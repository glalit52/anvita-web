const keywordApps: [RegExp, string][] = [
  [/whatsapp/i, "whatsapp"],
  [/slack|#\w+/i, "slack"],
  [/teams/i, "teams"],
  [/e-?mail|gmail|inbox/i, "gmail"],
  [/drive|docs?\b|sheet/i, "gdrive"],
  [/hubspot|lead|deal|crm|pipeline/i, "hubspot"],
  [/salesforce/i, "salesforce"],
  [/zendesk|ticket/i, "zendesk"],
  [/shopify|order|return|sku|product/i, "shopify"],
  [/refund|payment|upi|razorpay|payout/i, "razorpay"],
  [/tally|gst|voucher|invoice|ledger/i, "tally"],
  [/meta|facebook|instagram|ads?\b|roas/i, "metaads"],
  [/google ads/i, "googleads"],
  [/calendar|meeting|interview|schedule/i, "gcal"],
  [/okta|password|access/i, "okta"],
  [/jira|issue|bug/i, "jira"],
  [/research|web|competitor|news/i, "web"],
  [/delivery|tracking|courier|rto|delhivery/i, "delhivery"],
];

export function guessApps(text: string) {
  const found = keywordApps.filter(([re]) => re.test(text)).map(([, a]) => a);
  return Array.from(new Set(found)).slice(0, 5);
}

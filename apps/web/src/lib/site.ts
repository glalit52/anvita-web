// Configure the actual public frontend origin before building a production release.
export const siteOrigin = process.env.SAKHA_SITE_URL ? new URL(process.env.SAKHA_SITE_URL).origin : undefined;

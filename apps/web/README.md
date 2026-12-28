# Medha web workspace

Use Node 22 or later. Start PostgreSQL, apply migrations and run the API and job worker following docs/SETUP.md in the anvita-ai-workers backend checkout.

From this directory run npm ci and npm run dev. Open http://localhost:3000/login?mode=signup and create your workspace. Development uses http://localhost:4000 for the API. For separate hosts, put NEXT_PUBLIC_API_URL in .env.local before running npm run build. For a same-origin production build, route /v1/\* (including SSE) to Fastify. Provider credentials belong on the backend or in the authenticated integrations form.

Verify with npm run typecheck and npm run build.

For the browser smoke suite, start a disposable API and PostgreSQL database on port 4000 (API), build the web app with NEXT_PUBLIC_API_URL=http://localhost:4000 and run it on port 3100. Set WEB_URL and CORS_ORIGINS on the backend to http://localhost:3100. Run npx playwright install chromium, then npm run test:e2e. CI checks out the matching backend repository. For a private backend, supply a read-only BACKEND_READ_TOKEN repository secret.

## Medha public site and connector setup

Set `MEDHA_SITE_URL` to the public HTTPS origin of the Medha frontend in the frontend build environment, then run `npm run build`. This sets the homepage canonical URL, social preview image URL and sitemap entry. The older `MEDHA_SITE_URL` name is still accepted as a fallback. The homepage is indexable. Workspace and account pages request no indexing.

Choose a featured connector on the homepage, sign in, and open its setup guide. The Integrations directory can filter apps by configured OAuth or credential-based setup. OAuth availability depends on the provider configuration on your backend. Each app’s guide lists the keys, callback URL and required permissions where applicable. After connecting, use **Test connection** in the account drawer before running a worker.

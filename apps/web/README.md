# Anvita web workspace

Use Node 22 or later. Start PostgreSQL, apply migrations and run the API and job worker following docs/SETUP.md in the anvita-ai-workers backend checkout.

From this directory run npm ci and npm run dev. Open http://localhost:3000/login?mode=signup and create your workspace. Development uses http://localhost:4000 for the API. For separate hosts, put NEXT_PUBLIC_API_URL in .env.local before running npm run build. For a same-origin production build, route /v1/* (including SSE) to Fastify. Provider credentials belong on the backend or in the authenticated integrations form.

Verify with npm run typecheck and npm run build.

For the browser smoke suite, start a disposable API and PostgreSQL database on port 4000 (API), build the web app with NEXT_PUBLIC_API_URL=http://localhost:4000 and run it on port 3100. Set WEB_URL and CORS_ORIGINS on the backend to http://localhost:3100. Run npx playwright install chromium, then npm run test:e2e. CI checks out the matching backend repository. For a private backend, supply a read-only BACKEND_READ_TOKEN repository secret.

CETEP Cloudflare Preview — repair package

DEPLOYMENT MODEL
- Deploy this repository branch with Wrangler using the root wrangler.toml.
- The Worker is cloudflare-public/_worker.js.
- The [assets] binding serves cloudflare-public (homepage, CSS, logo and promotion images).
- API calls (/api/*), login, administration, student, teacher, secretary, direction,
  local and information routes are proxied to the existing Render app:
  https://cetep-platefome-1.onrender.com
- No database, Neon, Render environment variables, accounts or student records are migrated or modified.

IMPORTANT
1. Keep this work on cloudflare-preview. Do not merge into main until preview tests pass.
2. Cloudflare Git build settings must deploy from cloudflare-preview with:
   Build command: (empty / None)
   Deploy command: npx wrangler deploy
   Root directory: /
3. The root wrangler.toml must be used. Its Worker name is cetep-platefome to match the existing Cloudflare project.
4. Do not create a static-only Worker configuration in the Cloudflare dashboard.
   The Wrangler [assets] binding is required so the Worker can route API requests.
5. ORIGIN_URL is a non-secret URL in wrangler.toml. Never place JWT_SECRET, ADMIN_PASSWORD,
   DATABASE_URL, SMTP passwords or payment credentials in this repository.
6. First test only the workers.dev preview URL. Do not change DNS or attach a custom domain.

WHAT THIS REPAIR ADDRESSES
- Fixes the previous static-only deployment mismatch by declaring the Assets binding.
- Serves the public homepage, CSS and images from Cloudflare.
- Sends API and private application routes to Render, preserving the existing backend and database.
- Keeps unknown routes compatible by falling back to Render.
- Sets the public footer version label to 15.8.4, matching the source archive's server.js APP_VERSION.

VALIDATION LIMIT
This package can be syntax-checked locally, but the live Render APIs, login, payment providers,
and Cloudflare production deployment must still be verified on the deployed preview.
No test enrollment or payment should be submitted with real personal data.

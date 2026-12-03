CETEP public homepage + Render API proxy

This folder is prepared from the supplied CETEP v15.8.4 archive.
- / and static files are served by Cloudflare Pages.
- /api/*, /login, /admin, /teacher, /student, /secretariat, /direction,
  /local, /informations, /health, and other non-static routes are proxied to
  the existing Render service at https://cetep-platefome-1.onrender.com.
- No database, Neon, Render environment variables, or application data are changed.

IMPORTANT:
Deploy as a Cloudflare Pages Direct Upload project with the root-level
_worker.js in Advanced Mode. Do not upload this folder as a plain static-only
Worker project, because the proxy is required for CETEP forms and APIs.
Do not attach a custom domain or change DNS during the first test.

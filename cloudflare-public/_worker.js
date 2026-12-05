/**
 * CETEP Cloudflare edge Worker.
 * - Public homepage and public static images are served from Cloudflare Assets.
 * - API, authentication, protected pages, uploads, and all writes stay on Render.
 * - This file does not access or modify the CETEP database.
 */
const RENDER_ONLY_PREFIXES = [
  "/api",
  "/login",
  "/admin",
  "/administration",
  "/teacher",
  "/professeur",
  "/student",
  "/etudiant",
  "/secretary",
  "/secretariat",
  "/direction",
  "/informations",
  "/local",
  "/health",
  "/certificat",
  "/certificats",
  "/certificat-modele-2026.png",
  "/download",
  "/uploads",
  "/documents",
  "/files",
  "/media",
  "/storage",
];

function matchesPrefix(pathname, prefix) {
  return pathname === prefix || pathname.startsWith(prefix + "/");
}

function mustUseRender(request, pathname) {
  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD") return true;
  return RENDER_ONLY_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));
}

function getRenderOrigin(value) {
  const origin = new URL(String(value || ""));
  if (origin.protocol !== "https:") throw new Error("ORIGIN_URL must use HTTPS");
  if (origin.username || origin.password) throw new Error("Credentials are not allowed in ORIGIN_URL");
  return origin;
}

function unavailable(status, message) {
  return new Response(message, {
    status,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

async function proxyToRender(request, env) {
  let origin;
  try {
    origin = getRenderOrigin(env.ORIGIN_URL);
  } catch {
    return unavailable(503, "CETEP preview configuration error: ORIGIN_URL is missing or invalid.");
  }

  const incoming = new URL(request.url);
  const target = new URL(incoming.pathname + incoming.search, origin);
  const headers = new Headers(request.headers);
  headers.delete("host");
  headers.set("x-forwarded-host", incoming.host);
  headers.set("x-forwarded-proto", "https");
  headers.set("x-cetep-cloudflare-preview", "1");

  try {
    const upstreamRequest = new Request(target.toString(), {
      method: request.method,
      headers,
      body: ["GET", "HEAD"].includes(request.method.toUpperCase()) ? undefined : request.body,
      redirect: "manual",
    });
    const upstream = await fetch(upstreamRequest);
    const responseHeaders = new Headers(upstream.headers);
    responseHeaders.set("cache-control", "no-store");
    responseHeaders.set("x-cetep-preview", "cloudflare-edge-proxy");

    // Keep same-origin redirects on the preview host instead of exposing Render's URL.
    const location = responseHeaders.get("location");
    if (location) {
      try {
        const redirectUrl = new URL(location, origin);
        if (redirectUrl.origin === origin.origin) {
          responseHeaders.set(
            "location",
            new URL(redirectUrl.pathname + redirectUrl.search + redirectUrl.hash, incoming.origin).toString()
          );
        }
      } catch {
        // Preserve non-URL Location headers exactly as returned by Render.
      }
    }

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  } catch {
    return unavailable(502, "CETEP origin is temporarily unavailable. Please try again shortly.");
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // APIs, login, private/application routes, and every non-read request go to Render.
    if (mustUseRender(request, url.pathname)) return proxyToRender(request, env);

    // Only the explicitly packaged public assets are served from Cloudflare.
    if (env.ASSETS && (request.method === "GET" || request.method === "HEAD")) {
      try {
        const asset = await env.ASSETS.fetch(request);
        if (asset.status !== 404) {
          const headers = new Headers(asset.headers);
          if (url.pathname === "/" || url.pathname === "/index.html") {
            headers.set("cache-control", "no-store");
          }
          headers.set("x-cetep-preview", "cloudflare-static-asset");
          return new Response(asset.body, {
            status: asset.status,
            statusText: asset.statusText,
            headers,
          });
        }
      } catch {
        // Fall back to Render if the static-asset binding is temporarily unavailable.
      }
    }

    // Pages not packaged as public assets continue through the existing Express app.
    return proxyToRender(request, env);
  },
};

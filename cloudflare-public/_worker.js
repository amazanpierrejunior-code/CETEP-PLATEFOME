/**
 * CETEP Cloudflare edge preview.
 * Static public files are served from Cloudflare Assets.
 * APIs and private/application routes remain on the existing Render app.
 * No database migration or data mutation is performed here.
 */
const DYNAMIC_PREFIXES = [
  "/api/",
  "/login",
  "/admin",
  "/teacher",
  "/student",
  "/secretary",
  "/secretariat",
  "/direction",
  "/informations",
  "/local",
  "/health",
  "/certificat/",
  "/download",
];

function isDynamicPath(pathname) {
  return DYNAMIC_PREFIXES.some((prefix) =>
    prefix.endsWith("/") ? pathname.startsWith(prefix) : pathname === prefix || pathname.startsWith(prefix + "/")
  );
}

function safeOrigin(value) {
  const url = new URL(String(value || ""));
  if (url.protocol !== "https:") throw new Error("ORIGIN_URL must use HTTPS");
  return url;
}

async function proxyToRender(request, env) {
  let origin;
  try {
    origin = safeOrigin(env.ORIGIN_URL);
  } catch {
    return new Response("CETEP preview configuration error: ORIGIN_URL is missing or invalid.", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }

  const incoming = new URL(request.url);
  const target = new URL(incoming.pathname + incoming.search, origin);
  const headers = new Headers(request.headers);
  headers.set("x-forwarded-host", incoming.host);
  headers.set("x-forwarded-proto", "https");
  headers.set("x-cetep-cloudflare-preview", "1");

  try {
    const upstreamRequest = new Request(target.toString(), {
      method: request.method,
      headers,
      body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
      redirect: "manual",
    });
    const upstream = await fetch(upstreamRequest);
    const responseHeaders = new Headers(upstream.headers);
    responseHeaders.set("x-cetep-preview", "cloudflare-edge-proxy");
    responseHeaders.set("cache-control", responseHeaders.get("cache-control") || "no-store");
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  } catch {
    return new Response("CETEP origin is temporarily unavailable. Please try again shortly.", {
      status: 502,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();

    // Never cache or serve app mutations from static assets.
    if (method !== "GET" && method !== "HEAD") return proxyToRender(request, env);

    // Authentication, administration, application pages and APIs must use Render.
    if (isDynamicPath(url.pathname)) return proxyToRender(request, env);

    // Serve homepage, CSS, logo, local images and promotion assets from Cloudflare.
    if (env.ASSETS) {
      const assetResponse = await env.ASSETS.fetch(request);
      if (assetResponse.status !== 404) return assetResponse;
    }

    // Unknown paths retain the existing Express routing behavior.
    return proxyToRender(request, env);
  },
};

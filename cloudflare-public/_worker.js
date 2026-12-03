/**
 * CETEP Cloudflare Preview — safe reverse proxy.
 * Keeps the existing CETEP Node/Express application and its database on Render.
 * This Worker adds a Cloudflare edge entry point; it does NOT migrate the app/database.
 */
export default {
  async fetch(request, env) {
    const configuredOrigin = String(env.ORIGIN_URL || "").trim();
    if (!configuredOrigin) {
      return new Response("CETEP preview is not configured: ORIGIN_URL is missing.", {
        status: 503,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }

    let origin;
    try {
      origin = new URL(configuredOrigin);
    } catch {
      return new Response("CETEP preview configuration error: ORIGIN_URL is invalid.", {
        status: 503,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }

    if (origin.protocol !== "https:") {
      return new Response("CETEP preview requires an HTTPS origin.", {
        status: 503,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }

    const incoming = new URL(request.url);
    const target = new URL(incoming.pathname + incoming.search, origin);
    const headers = new Headers(request.headers);
    headers.set("x-forwarded-host", incoming.host);
    headers.set("x-forwarded-proto", incoming.protocol.replace(":", ""));
    headers.set("x-cetep-cloudflare-preview", "1");

    const upstreamRequest = new Request(target.toString(), {
      method: request.method,
      headers,
      body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
      redirect: "manual",
    });

    try {
      const upstream = await fetch(upstreamRequest);
      const responseHeaders = new Headers(upstream.headers);
      responseHeaders.set("x-cetep-preview", "cloudflare-edge-proxy");
      return new Response(upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers: responseHeaders,
      });
    } catch {
      return new Response("CETEP origin is temporarily unavailable. Please try again shortly.", {
        status: 502,
        headers: {
          "content-type": "text/plain; charset=utf-8",
          "cache-control": "no-store",
        },
      });
    }
  },
};

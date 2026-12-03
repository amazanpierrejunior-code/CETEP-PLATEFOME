// CETEP public-site edge router.
// Static homepage assets are served by Cloudflare; application/API routes stay on Render.
const ORIGIN = "https://cetep-platefome-1.onrender.com";
const STATIC_EXT = /\.(?:html|css|js|mjs|json|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|pdf)$/i;

export default {
  async fetch(request, env) {
    const incoming = new URL(request.url);
    const path = incoming.pathname;

    // The homepage and known static assets are served at Cloudflare's edge.
    // Dynamic application routes, uploads and APIs are proxied to the existing Render app.
    const isStatic = path === "/" || STATIC_EXT.test(path);
    if (isStatic) {
      const asset = await env.ASSETS.fetch(request);
      if (asset.status !== 404) return asset;
    }

    const target = new URL(path + incoming.search, ORIGIN);
    const headers = new Headers(request.headers);
    headers.set("x-forwarded-host", incoming.host);
    headers.set("x-forwarded-proto", incoming.protocol.slice(0, -1));
    headers.delete("host");

    const init = {
      method: request.method,
      headers,
      redirect: "manual",
    };
    if (request.method !== "GET" && request.method !== "HEAD") {
      init.body = request.body;
    }
    return fetch(new Request(target.toString(), new Request(request, init)));
  },
};

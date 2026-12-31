const SECURITY_HEADERS = {
  "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://*.workers.dev https://*.openstreetmap.org; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; worker-src 'self' blob:; manifest-src 'self'",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "geolocation=(self), camera=(self), microphone=(), payment=(), usb=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
};

// The construction part that used to be here is an application of its own, with its own database.
const MOVED = /^\/(auth|builders|buildtrack|dashboard|invite|managers|project|statements|storage)(\/|$)/;

function withSecurityHeaders(response) {
  const securedResponse = new Response(response.body, response);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    securedResponse.headers.set(name, value);
  }
  return securedResponse;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      // Each Pages project binds its own API: field-hours-api in production, field-hours-api-staging in staging.
      return env.API
        ? env.API.fetch(request)
        : Response.json({ error: "API_NOT_BOUND", message: "The service is not available right now." }, { status: 503 });
    }

    if (MOVED.test(url.pathname)) return withSecurityHeaders(Response.redirect("https://jobsite-jedi.pages.dev/", 302));

    const response = await env.ASSETS.fetch(request);
    return withSecurityHeaders(response);
  },
};

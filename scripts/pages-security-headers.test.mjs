import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import pagesWorker from "../public/_worker.js";

const vercelConfig = JSON.parse(
  await readFile(new URL("../vercel.json", import.meta.url), "utf8"),
);
const expectedHeaders = new Map(
  vercelConfig.headers
    .find(({ source }) => source === "/(.*)")
    .headers.map(({ key, value }) => [key.toLowerCase(), value]),
);
expectedHeaders.set(
  "strict-transport-security",
  "max-age=63072000; includeSubDomains; preload",
);

test("Pages static responses preserve asset metadata and match Vercel security headers", async () => {
  const assetResponse = new Response("app", {
    status: 200,
    headers: {
      "Cache-Control": "public, max-age=60",
      "Content-Type": "text/html; charset=utf-8",
    },
  });
  const env = {
    ASSETS: {
      fetch: async () => assetResponse,
    },
  };

  const response = await pagesWorker.fetch(
    new Request("https://field-hours-staging.pages.dev/"),
    env,
  );

  assert.equal(await response.text(), "app");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "public, max-age=60");
  assert.equal(response.headers.get("content-type"), "text/html; charset=utf-8");
  for (const [name, value] of expectedHeaders) {
    assert.equal(response.headers.get(name), value, `${name} must match vercel.json`);
  }
});

test("Pages hands API requests to the bound Worker and keeps its response as it is", async () => {
  let forwarded;
  const response = await pagesWorker.fetch(
    new Request("https://field-hours.pages.dev/api/health", { headers: { Origin: "https://field-hours.pages.dev" } }),
    {
      API: {
        fetch: async (request) => {
          forwarded = request;
          return Response.json({ ok: true });
        },
      },
      ASSETS: { fetch: async () => assert.fail("API route reached static assets") },
    },
  );

  // The Worker checks the origin and names the cookies by host, so both must arrive untouched.
  assert.equal(forwarded.url, "https://field-hours.pages.dev/api/health");
  assert.equal(forwarded.headers.get("origin"), "https://field-hours.pages.dev");
  assert.equal(response.headers.get("content-security-policy"), null);
  assert.deepEqual(await response.json(), { ok: true });
});

test("Pages without its API binding says so instead of reaching another environment", async () => {
  const response = await pagesWorker.fetch(
    new Request("https://field-hours.pages.dev/api/health"),
    { ASSETS: { fetch: async () => assert.fail("API route reached static assets") } },
  );
  assert.equal(response.status, 503);
});

test("the addresses of the construction part open Jobsite Jedi, and the rest stay here", async () => {
  const env = { ASSETS: { fetch: async () => new Response("app") } };
  const open = (path) => pagesWorker.fetch(new Request(`https://field-hours.pages.dev${path}`), env);
  for (const path of ["/buildtrack", "/auth", "/dashboard", "/builders", "/managers", "/project/any", "/statements", "/storage/", "/invite?code=OLD"]) {
    const response = await open(path);
    assert.equal(response.status, 302, path);
    assert.equal(response.headers.get("location"), "https://jobsite-jedi.pages.dev/", path);
    assert.equal(response.headers.get("x-frame-options"), "DENY", path);
  }
  for (const path of ["/", "/join?token=x", "/clock", "/assets/auth.js", "/projects"]) {
    assert.equal((await open(path)).status, 200, path);
  }
});

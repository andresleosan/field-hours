import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { build } from "esbuild";

const bundle = await build({ entryPoints: [fileURLToPath(new URL("../src/googleAuth.ts", import.meta.url))], bundle: true, format: "esm", platform: "browser", target: "es2022", write: false });
const { startGoogleAuth } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`);

const migrations = new URL("../migrations/", import.meta.url);
function api(change = {}) {
  const db = new DatabaseSync(":memory:");
  for (const file of readdirSync(migrations).sort()) db.exec(readFileSync(new URL(file, migrations), "utf8"));
  const statement = (sql, values = []) => ({
    bind: (...next) => statement(sql, next),
    first: async (column) => { const row = db.prepare(sql).get(...values); return row ? (column ? row[column] : row) : null; },
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...values).changes) } }),
  });
  return { GOOGLE_CLIENT_ID: "client", GOOGLE_CLIENT_SECRET: "secret", GOOGLE_REDIRECT_URI: "https://app.example/api/auth/google/callback", APP_ORIGIN: "https://app.example", DB: { prepare: (sql) => statement(sql) }, ...change };
}
const start = (env, mode = "signin") => startGoogleAuth(env, new Request(`https://app.example/api/auth/google/start?mode=${mode}`, { headers: { "CF-Connecting-IP": "203.0.113.7" } }), mode);

test("the button opens Google and leaves the state in a cookie", async () => {
  const { location, cookies } = await start(api());
  assert.match(location, /^https:\/\/accounts\.google\.com\//);
  assert.equal(cookies.length, 1);
});

test("whoever cannot start goes back to the page with a notice, never to a page of code", async () => {
  const env = api();
  for (let attempt = 0; attempt < 10; attempt += 1) await start(env);
  assert.deepEqual(await start(env), { location: "https://app.example/?google=error&code=rate_limited", cookies: [] });
  assert.equal((await start(api(), "link")).location, "https://app.example/?google=error&code=unauthenticated");
  assert.equal((await start(api({ DB: { prepare() { throw new Error("database away"); } } }))).location, "https://app.example/?google=error&code=google_unavailable");
});

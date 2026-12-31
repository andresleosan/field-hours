import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const esbuild = await import(pathToFileURL(require.resolve("esbuild", { paths: [dirname(require.resolve("lovable-tagger"))] })).href);
const out = await esbuild.build({ entryPoints: [fileURLToPath(new URL("./safeClient.ts", import.meta.url))], bundle: true, format: "esm", platform: "neutral", write: false });
const { backend } = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString("base64")}`);

function answer(body, init) {
  globalThis.fetch = async () => new Response(body, init);
  return backend.get("/api/test");
}
const json = { headers: { "Content-Type": "application/json; charset=utf-8" } };

test("a JSON answer of null is a valid answer: the business is not set up yet", async () => {
  assert.equal(await answer("null", json), null);
  assert.deepEqual(await answer('{"ok":true}', json), { ok: true });
});

test("an answer without a JSON body is still an error", async () => {
  const invalid = { name: "ApiClientError", status: 502, code: "INVALID_RESPONSE" };
  await assert.rejects(answer(null, { status: 200 }), invalid);
  await assert.rejects(answer("<!doctype html>", { headers: { "Content-Type": "text/html" } }), invalid);
  await assert.rejects(answer("", json));
});

test("a refused request keeps the text and the code of the server, also without a body", async () => {
  await assert.rejects(answer('{"error":"Sign in to continue.","code":"AUTH_REQUIRED"}', { status: 401, ...json }), {
    name: "ApiClientError", message: "Sign in to continue.", status: 401, code: "AUTH_REQUIRED",
  });
  const unknown = { name: "ApiClientError", message: "The service could not complete this request.", code: "REQUEST_FAILED" };
  await assert.rejects(answer("null", { status: 500, ...json }), unknown);
  await assert.rejects(answer("Bad gateway", { status: 502 }), unknown);
});

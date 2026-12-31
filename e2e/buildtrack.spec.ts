import { expect, test } from "@playwright/test";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { build, preview, type PreviewServer } from "vite";

// The other specs run on the dev server, so none of them opens what is really published. This one builds the web and
// opens it. The construction part (BuildTrack) left on 31 December 2026: its pages let whoever signed up write their own
// role in its old database, so nothing of it may come back into what is published.
let outDir: string;
let server: PreviewServer;
let origin: string;

test.beforeAll(async () => {
  test.setTimeout(120_000);
  outDir = await mkdtemp(path.join(tmpdir(), "field-hours-build-"));
  await build({ build: { outDir, emptyOutDir: true }, logLevel: "error" });
  server = await preview({ build: { outDir }, preview: { host: "127.0.0.1", port: 4188, strictPort: true }, logLevel: "error" });
  origin = server.resolvedUrls!.local[0].replace(/\/$/, "");
});

test.afterAll(async () => {
  await server?.close();
  if (outDir) await rm(outDir, { recursive: true, force: true });
});

test("the published build opens the sign-in and asks nobody else for anything", async ({ page }) => {
  const failures: string[] = [];
  const outside: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  page.on("request", (request) => {
    if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== origin) outside.push(request.url());
  });
  await page.route("**/api/**", (route) => route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ error: "UNAUTHENTICATED", message: "Sign in" }) }));

  await page.goto(origin);

  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  expect(failures).toEqual([]);
  expect(outside).toEqual([]);
});

test("nothing of the construction part is published", async () => {
  const files = (await readdir(outDir, { recursive: true })).filter((file) => /\.(js|css|html)$/.test(file));
  expect(files.length).toBeGreaterThan(3);
  for (const file of files) {
    expect(await readFile(path.join(outDir, file), "utf8"), file).not.toMatch(/supabase|BuildTrack Pro/i);
  }
});

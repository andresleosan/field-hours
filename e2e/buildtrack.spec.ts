import { expect, test, type Page } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { build, preview, type PreviewServer } from "vite";

// The other specs run on the dev server with test values, so none of them opens what is really published. From 29 October
// to 30 December 2026 every BuildTrack page was blank in production with all the checks green: Vercel defines both
// variables, but empty. This spec builds the web in those same conditions and opens it. Nothing reaches the real
// database: every request to it is answered here.
const variables = ["VITE_SUPABASE_URL", "VITE_SUPABASE_PUBLISHABLE_KEY"] as const;
const user = { id: "11111111-1111-4111-8111-111111111111", aud: "authenticated", role: "authenticated", email: "synthetic@example.test" };
const invitation = { valid: true, role: "builder", invitation_id: "22222222-2222-4222-8222-222222222222", error_message: null };

let outDir: string;
let server: PreviewServer;
let origin: string;

test.beforeAll(async () => {
  test.setTimeout(120_000);
  const previous = variables.map((name) => process.env[name]);
  outDir = await mkdtemp(path.join(tmpdir(), "field-hours-build-"));
  try {
    for (const name of variables) process.env[name] = "";
    await build({ build: { outDir, emptyOutDir: true }, logLevel: "error" });
  } finally {
    variables.forEach((name, index) => {
      if (previous[index] === undefined) delete process.env[name];
      else process.env[name] = previous[index];
    });
  }
  server = await preview({ build: { outDir }, preview: { host: "127.0.0.1", port: 4188, strictPort: true }, logLevel: "error" });
  origin = server.resolvedUrls!.local[0].replace(/\/$/, "");
});

test.afterAll(async () => {
  await server?.close();
  if (outDir) await rm(outDir, { recursive: true, force: true });
});

type Answer = { status?: number; body: unknown };

/** Answers the database by "METHOD /path"; anything not listed is an empty list. Returns what the page asked for. */
async function fakeDatabase(page: Page, answers: Record<string, Answer | (() => Answer)> = {}) {
  const calls: { request: string; body: unknown }[] = [];
  await page.routeWebSocket(/supabase\.co/, () => {});
  await page.route(/supabase\.co/, async (route) => {
    const request = route.request();
    const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    const name = `${request.method()} ${new URL(request.url()).pathname}`;
    calls.push({ request: name, body: request.postDataJSON() });
    const answer = answers[name] ?? { body: [] };
    const { status = 200, body } = typeof answer === "function" ? answer() : answer;
    return route.fulfill({ status, headers, contentType: "application/json", body: JSON.stringify(body) });
  });
  return calls;
}

function session() {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: user.id, exp: 4102444800, role: "authenticated" })}.signature`;
  return { access_token: token, refresh_token: "synthetic", token_type: "bearer", expires_in: 3600, expires_at: 4102444800, user };
}

/** Starts the page already signed in, as the client library stores it. Only the first load: signing out has to last. */
async function signedIn(page: Page) {
  await page.addInitScript(([key, value]) => {
    if (sessionStorage.getItem("signed-in-once")) return;
    sessionStorage.setItem("signed-in-once", "yes");
    localStorage.setItem(key, value);
  }, ["sb-lukmmizugpnecispdzsn-auth-token", JSON.stringify(session())]);
}

for (const pathname of ["/auth", "/dashboard", "/managers", "/builders", "/project/any", "/statements", "/storage", "/invite"]) {
  test(`published build opens ${pathname} instead of a blank page`, async ({ page }) => {
    const failures: string[] = [];
    page.on("pageerror", (error) => failures.push(error.message));
    await fakeDatabase(page);

    await page.goto(origin + pathname);

    await expect(page.getByRole("button", { name: "Sign In", exact: true })).toBeVisible();
    expect(failures).toEqual([]);
  });
}

async function fillSignUp(page: Page, code = "ABCDEF123456") {
  await page.getByRole("tab", { name: "Sign Up" }).click();
  await page.getByLabel("Invitation Code").fill(code);
  await page.getByLabel("Full Name *").fill("Synthetic Builder");
  await page.getByLabel("Email *").fill(user.email);
  await page.getByLabel("Password *").fill("Synthetic-2026");
}

test("signing up needs an invitation: nobody chooses their own role", async ({ page }) => {
  const calls = await fakeDatabase(page);
  await page.goto(`${origin}/auth`);
  await page.getByRole("tab", { name: "Sign Up" }).click();

  await expect(page.getByLabel("Invitation Code")).toBeVisible();
  await expect(page.getByText("Direct Sign Up")).toHaveCount(0);
  await expect(page.getByRole("combobox")).toHaveCount(0);

  await page.getByLabel("Full Name *").fill("Synthetic Builder");
  await page.getByLabel("Email *").fill(user.email);
  await page.getByLabel("Password *").fill("Synthetic-2026");
  await page.getByRole("button", { name: "Create Account" }).click();

  await expect(page).toHaveURL(`${origin}/auth`);
  expect(calls.filter(({ request }) => request.includes("/signup"))).toEqual([]);
});

test("an invitation is spent before the account takes its role", async ({ page }) => {
  const calls = await fakeDatabase(page, {
    "POST /rest/v1/rpc/validate_invitation_code": { body: [invitation] },
    "POST /auth/v1/signup": { body: session() },
    "POST /rest/v1/rpc/use_invitation": { body: true },
    "POST /rest/v1/user_roles": { status: 201, body: null },
    "GET /rest/v1/user_roles": { body: [{ role: "builder" }] },
  });
  await page.goto(`${origin}/auth`);
  await fillSignUp(page);
  await page.getByRole("button", { name: "Create Account" }).click();

  await expect(page).toHaveURL(`${origin}/builders`);
  const writes = calls.filter(({ request }) => /signup|use_invitation|POST \/rest\/v1\/user_roles/.test(request));
  expect(writes.map(({ request }) => request)).toEqual([
    "POST /auth/v1/signup",
    "POST /rest/v1/rpc/use_invitation",
    "POST /rest/v1/user_roles",
  ]);
  expect(writes[1].body).toEqual({ invitation_id: invitation.invitation_id, user_id: user.id });
  expect(writes[2].body).toEqual({ user_id: user.id, role: "builder" });
});

test("an invitation that expired while filling the form creates no account", async ({ page }) => {
  let stillValid = true;
  const calls = await fakeDatabase(page, {
    "POST /rest/v1/rpc/validate_invitation_code": () => ({
      body: [stillValid ? invitation : { valid: false, role: null, invitation_id: null, error_message: "This invitation has expired" }],
    }),
  });
  await page.goto(`${origin}/auth`);
  await fillSignUp(page);
  await expect(page.getByText("Valid invitation for builder")).toBeVisible();
  stillValid = false;
  await page.getByRole("button", { name: "Create Account" }).click();

  await expect(page.getByText("This invitation has expired").first()).toBeVisible();
  expect(calls.filter(({ request }) => request.includes("/signup"))).toEqual([]);
});

test("an account left without a role is finished with a new invitation", async ({ page }) => {
  const calls = await fakeDatabase(page, {
    "POST /rest/v1/rpc/validate_invitation_code": { body: [invitation] },
    "POST /auth/v1/signup": { status: 422, body: { code: 422, error_code: "user_already_exists", msg: "User already registered" } },
    "POST /auth/v1/token": { body: session() },
    "POST /rest/v1/rpc/use_invitation": { body: true },
    "POST /rest/v1/user_roles": { status: 201, body: null },
    "GET /rest/v1/user_roles": { body: [{ role: "builder" }] },
  });
  await page.goto(`${origin}/auth?access=none`);
  await expect(page.getByRole("alert")).toContainText("This account has no access yet");
  await fillSignUp(page);
  await page.getByRole("button", { name: "Create Account" }).click();

  await expect(page).toHaveURL(`${origin}/builders`);
  expect(calls.find(({ request }) => request === "POST /rest/v1/user_roles")?.body).toEqual({ user_id: user.id, role: "builder" });
});

test("an account without a role is told so instead of going round in circles", async ({ page }) => {
  await signedIn(page);
  const calls = await fakeDatabase(page);
  await page.goto(`${origin}/dashboard`);

  await expect(page.getByText("This account has no access yet").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign In", exact: true })).toBeVisible();
  await page.waitForTimeout(500);
  expect(calls.filter(({ request }) => request === "GET /rest/v1/user_roles")).toHaveLength(1);
});

test("a failed check of the role is retried and does not close the session", async ({ page }) => {
  await signedIn(page);
  let online = false;
  const calls = await fakeDatabase(page, {
    "GET /rest/v1/user_roles": () => (online ? { body: [{ role: "builder" }] } : { status: 400, body: { message: "unavailable" } }),
  });
  await page.goto(`${origin}/dashboard`);
  await page.waitForTimeout(1000);
  await expect(page).toHaveURL(`${origin}/dashboard`);
  expect(calls.filter(({ request }) => request === "GET /rest/v1/user_roles").length).toBeLessThan(3);
  online = true;

  await expect(page).toHaveURL(`${origin}/builders`, { timeout: 15_000 });
});

import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { build } from "esbuild";

const bundle = await build({ entryPoints: [fileURLToPath(new URL("../src/googleAuth.ts", import.meta.url))], bundle: true, format: "esm", platform: "browser", target: "es2022", write: false });
const { admitStandingAdmin, isStandingAdmin } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`);

const migrations = new URL("../migrations/", import.meta.url);
/** The real tables, in memory, behind the few methods of D1 that the code uses. */
function team() {
  const db = new DatabaseSync(":memory:");
  for (const file of readdirSync(migrations).sort()) db.exec(readFileSync(new URL(file, migrations), "utf8"));
  db.exec("INSERT INTO workforce_organizations (id, name) VALUES ('team', 'The team')");
  const statement = (sql, values = []) => ({
    bind: (...next) => statement(sql, next),
    first: async () => db.prepare(sql).get(...values) ?? null,
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...values).changes) } }),
  });
  const env = {
    ADMIN_EMAILS: "Owner@Example.com, second@example.com", PASSWORD_PEPPER_CURRENT: "p".repeat(64),
    DB: { prepare: (sql) => statement(sql), batch: async (all) => { for (const one of all) await one.run(); } },
  };
  const person = (id, email, role, { google, disabled } = {}) => {
    db.prepare("INSERT INTO workforce_users (id, email, password_salt, password_hash, password_iterations, disabled_at) VALUES (?, ?, ?, ?, 100000, ?)").run(id, email, "s".repeat(32), "h".repeat(64), disabled ? "2026-01-01T00:00:00.000Z" : null);
    db.prepare("INSERT INTO workforce_memberships (organization_id, user_id, role, display_name) VALUES ('team', ?, ?, ?)").run(id, role, id);
    if (google) db.prepare("INSERT INTO workforce_google_identities (user_id, google_subject, google_email) VALUES (?, ?, ?)").run(id, google, email);
  };
  const people = () => db.prepare(`SELECT u.id, u.email, m.role, g.google_subject AS google, u.disabled_at AS disabled FROM workforce_users u
    LEFT JOIN workforce_memberships m ON m.user_id = u.id LEFT JOIN workforce_google_identities g ON g.user_id = u.id ORDER BY u.email`).all().map((row) => ({ ...row }));
  const events = () => db.prepare("SELECT count(*) AS n FROM workforce_audit_events WHERE action = 'account.standing_admin.admitted'").get().n;
  return { db, env, person, people, events };
}
const owner = { email: "owner@example.com", displayName: "The owner", googleSubject: "google-1" };

test("only the addresses of the secret are standing administrators", () => {
  const { env } = team();
  assert.equal(isStandingAdmin(env, "owner@example.com"), true);
  assert.equal(isStandingAdmin(env, "second@example.com"), true);
  assert.equal(isStandingAdmin(env, "someone@example.com"), false);
  assert.equal(isStandingAdmin({ ...env, ADMIN_EMAILS: undefined }, "owner@example.com"), false);
  assert.equal(isStandingAdmin({ ...env, ADMIN_EMAILS: "" }, ""), false);
});

test("the first time, their account is made as administrator; the next ones, nothing changes", async () => {
  const { env, people, events } = team();
  await admitStandingAdmin(env, owner);
  await admitStandingAdmin(env, owner);
  const [{ id, ...one }, ...others] = people();
  assert.deepEqual(one, { email: "owner@example.com", role: "admin", google: "google-1", disabled: null });
  assert.equal(others.length, 0);
  assert.equal(events(), 1);
});

test("a worker of the team keeps their account and becomes administrator", async () => {
  const { env, person, people } = team();
  person("worker-1", "owner@example.com", "worker", { google: "google-1" });
  person("worker-2", "someone@example.com", "worker", { google: "google-2" });
  await admitStandingAdmin(env, owner);
  assert.deepEqual(people().map(({ id, role }) => [id, role]), [["worker-1", "admin"], ["worker-2", "worker"]]);
});

test("an account with a password that was switched off opens again, joined to Google, and what waited for approval no longer waits", async () => {
  const { db, env, person, people } = team();
  person("old", "owner@example.com", "worker", { disabled: true });
  db.exec("INSERT INTO workforce_auth_requests (id, organization_id, request_type, email, display_name, google_subject) VALUES ('request', 'team', 'access', 'owner@example.com', 'The owner', 'google-1')");
  await admitStandingAdmin(env, owner);
  assert.deepEqual(people(), [{ id: "old", email: "owner@example.com", role: "admin", google: "google-1", disabled: null }]);
  assert.equal(db.prepare("SELECT status FROM workforce_auth_requests").get().status, "approved");
});
